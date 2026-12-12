import { answered, type Api } from "#api/http";
import type { Action, ItemId } from "#api/types";
import { Refused } from "../errors";
import type {
  ActionsApi,
  ActionsPage,
  ActionPosition,
  ActionsRequest,
} from "../types";
import { watching, type Watching } from "./watching";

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
