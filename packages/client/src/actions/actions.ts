import { answered, type Api } from "#api/http";
import type { Action, ActionId, ActionKind, ItemId } from "#api/types";
import { Refused } from "../errors";
import { watching, type ActionsSince, type Watching } from "./watching";
import type { Observable } from "rxjs";
import type { Order } from "../types";

/** Where a read of the log continues from: the sort key of the last row it handed out. */
export type ActionPosition = {
  readonly at: string;
  /** Absent bounds the read on the instant alone, and may skip rows sharing it. */
  readonly id?: ActionId;
};

export type ActionsRequest = {
  readonly order: Order;
  /** Narrows the read to one subject. Never validated: the log outlives the material. */
  readonly item?: ItemId;
  /** Narrows the read to the entries one batch wrote, read in pages as large as the pool answers. */
  readonly batch?: string;
  /** Narrows the read to entries of any of these kinds. */
  readonly kinds?: readonly ActionKind[];
  readonly after?: ActionPosition;
};

export type ActionsPage = {
  readonly values: readonly Action[];
  /** Where the next read continues from; absent on the last page. */
  readonly after?: ActionPosition;
};

/**
 * Everything the pool has done. Not a surface with a held page and not in the
 * store: the log is read for diagnosis rather than drained, so what has been
 * walked belongs to whoever is looking and nothing about it survives them.
 */
export interface ActionsApi {
  read(request: ActionsRequest): Promise<ActionsPage>;
  /**
   * What the pool has done since this client started looking, in the order it
   * happened. Asked for on its own tempo while the client is watched and the
   * pool answers; the first read is the mark it counts from and says nothing.
   */
  watch(): Observable<ActionsSince>;
  /**
   * Has the watcher read now rather than on its tempo, for a shell that knows
   * when something is due — a fired template's window closing. Nothing where
   * nobody is watching.
   */
  ask(): void;
}

export type ActionsDeps = {
  readonly api: Api;
  /** What the pool did, for the client to answer with before a shell hears it. */
  /** `more` where the read did not reach the mark, so these are only the newest of what happened. */
  readonly applied?: (
    actions: readonly Action[],
    more: boolean,
  ) => readonly ItemId[];
  /** Where a failure of `applied` goes, the watcher having moved past what it was given. */
  readonly report?: (error: unknown) => void;
};

const PAGE = 25;
/** A batch is read whole, so in as few pages as a pool serves; one that serves fewer is read at the usual size. */
const BATCH_PAGE = 500;

/** Split on the first comma only: an id may hold one, an ISO 8601 instant may not. */
function positionOf(after: string): ActionPosition {
  const comma = after.indexOf(",");
  return comma === -1
    ? { at: after }
    : { at: after.slice(0, comma), id: after.slice(comma + 1) };
}

/** The slice answers a ready-made URL; a caller here is handed the position in it. */
function positionIn(next: string): ActionPosition | undefined {
  const after = new URL(next, "http://pool").searchParams.get("after");
  return after === null ? undefined : positionOf(after);
}

function formatted(position: ActionPosition): string {
  return position.id === undefined
    ? position.at
    : `${position.at},${position.id}`;
}

/** The controls the client owns, which are nobody else's business to call. */
export type Actions = ActionsApi & {
  watched(yes: boolean): void;
  answering(yes: boolean): void;
  stop(): void;
};

/**
 * A read holds no page: what has been walked so far belongs to whoever is
 * looking at it, so nothing about it survives the surface that asked. The
 * watcher is the one thing here that keeps something — a mark, and only for
 * as long as the client lives.
 */
export function createActions(deps: ActionsDeps): Actions {
  let watcher: Watching | undefined;
  // Held against the day the watcher is built: a client nobody asks to watch
  // never asks the pool anything on its own.
  const gates = { watched: true, answering: true };

  function held(): Watching {
    watcher ??= watching(
      () => read({ order: "newest-first" }),
      gates,
      deps.applied,
      deps.report,
    );
    return watcher;
  }

  async function read(request: ActionsRequest): Promise<ActionsPage> {
    if (request.batch === undefined) return page(request, PAGE);
    try {
      return await page(request, BATCH_PAGE);
    } catch (error) {
      if (error instanceof Refused && error.code === "limit-too-large") {
        return page(request, PAGE);
      }
      throw error;
    }
  }

  async function page(
    request: ActionsRequest,
    limit: number,
  ): Promise<ActionsPage> {
    const { after, item, batch, kinds, order } = request;
    const query = {
      order,
      limit: String(limit),
      ...(after === undefined ? {} : { after: formatted(after) }),
      ...(item === undefined ? {} : { item }),
      ...(batch === undefined ? {} : { batch }),
      ...(kinds === undefined || kinds.length === 0
        ? {}
        : { kind: kinds.join(",") }),
    };

    const slice = await answered(
      deps.api.GET("/v1/actions", { params: { query } }),
    );
    const next = slice.next === undefined ? undefined : positionIn(slice.next);

    return {
      values: slice.values,
      ...(next === undefined ? {} : { after: next }),
    };
  }

  return {
    read,
    watch: () => held().changes,

    watched: (yes) => {
      gates.watched = yes;
      watcher?.watched(yes);
    },
    answering: (yes) => {
      gates.answering = yes;
      watcher?.answering(yes);
    },
    ask: () => watcher?.ask(),
    stop: () => watcher?.stop(),
  };
}
