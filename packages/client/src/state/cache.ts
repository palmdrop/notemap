import type {
  AssetId,
  Destination,
  DestinationId,
  DestinationKind,
  Item,
  ItemId,
  PoolIdentity,
  PoolSetting,
  RoutingTemplate,
  RoutingTemplateId,
  TagUse,
} from "#api/types";

import type { Batch } from "./batches";
import { WHOLE, type Surface } from "./filters";
import { emptyPage, leaving, placed, type ListPage } from "./pages";
import type { PendingOperation } from "#outbox/operations";

export type ClientState = {
  readonly items: ReadonlyMap<ItemId, Item>;
  readonly feed: ListPage;
  readonly queue: ListPage;
  /**
   * The page a surface is read through while a filter is on it. The whole page
   * is kept beside it rather than replaced, so lifting the filter goes back to
   * where the reader was.
   */
  readonly filtered: { readonly [surface in Surface]?: ListPage };
  readonly outbox: readonly PendingOperation[];
  /** In the order the pool answered, for a screen to read once it is out of reach. */
  readonly destinations: readonly Destination[];
  /** The same, for templates: a saved decision is offered while the pool is away. */
  readonly templates: readonly RoutingTemplate[];
  /** Absent until read from the pool, never filled with a default. */
  readonly poolSettings?: readonly PoolSetting[];
  /** The same: absent until the daemon has said which kinds it has. */
  readonly destinationKinds?: readonly DestinationKind[];
  /** What completion offers, by frecency, as the pool last read it. */
  readonly tags: readonly TagUse[];
  /**
   * What the store still holds, per asset. Remembered rather than asked for, so
   * what an item's pictures are stays a question with an answer rather than a
   * promise — and it is the only thing that knows, for a capture the pool has
   * not answered yet.
   */
  readonly blobs: ReadonlyMap<AssetId, HeldBlob>;
  /** By id, the batches this client made since it started. Never stored. */
  readonly batches: ReadonlyMap<string, Batch>;
  readonly pool?: PoolIdentity;
};

/** A shell that cannot make a URL for its own bytes still knows what they are. */
export type HeldBlob = {
  readonly mime: string;
  readonly filename: string;
  readonly bytes: number;
  readonly url?: string;
};

export function emptyState(): ClientState {
  return {
    items: new Map(),
    feed: emptyPage("newest-first"),
    queue: emptyPage("oldest-first"),
    filtered: {},
    outbox: [],
    destinations: [],
    templates: [],
    tags: [],
    blobs: new Map(),
    batches: new Map(),
  };
}

export function withBlob(
  state: ClientState,
  asset: AssetId,
  blob: HeldBlob | undefined,
): ClientState {
  const blobs = new Map(state.blobs);
  if (blob === undefined) blobs.delete(asset);
  else blobs.set(asset, blob);

  return { ...state, blobs };
}

/** Each filtered page emptied, still read through its filter: the address still names it. */
function startedOver(
  filtered: ClientState["filtered"],
): ClientState["filtered"] {
  const kept: { [surface in Surface]?: ListPage } = {};
  for (const surface of ["feed", "queue"] as const) {
    const page = filtered[surface];
    if (page !== undefined)
      kept[surface] = emptyPage(page.order, page.filter, page.by);
  }
  return kept;
}

/**
 * What was drawn from the old pool dropped, as a sign-out drops it, under the
 * new identity. The batches made here are kept: one may still be in the
 * outbox, which a rebuild keeps.
 */
export function rebuilt(state: ClientState, pool: PoolIdentity): ClientState {
  return { ...forgotten(state), batches: state.batches, pool };
}

/**
 * Everything drawn from the pool, dropped — for signing out, which is the same
 * rule a changed pool identity follows and for the same reason: what is held
 * describes somewhere the holder can no longer speak for.
 *
 * The outbox is not in it. Unsent work is the person's own, not the pool's, and
 * it drains when someone signs in again.
 */
export function forgotten(state: ClientState): ClientState {
  const {
    poolSettings: _poolSettings,
    destinationKinds: _destinationKinds,
    ...rest
  } = state;
  return {
    ...rest,
    items: new Map(),
    feed: emptyPage(state.feed.order, WHOLE, state.feed.by),
    queue: emptyPage(state.queue.order),
    filtered: startedOver(state.filtered),
    destinations: [],
    templates: [],
    tags: [],
    batches: new Map(),
  };
}

/** One destination replaced where it stood, appended where it is new, or dropped. */
export function settledDestination(
  state: ClientState,
  id: DestinationId,
  held: Destination | undefined,
): ClientState {
  if (held === undefined) {
    return {
      ...state,
      destinations: state.destinations.filter((each) => each.id !== id),
    };
  }

  const at = state.destinations.findIndex((each) => each.id === id);
  return {
    ...state,
    destinations:
      at === -1
        ? [...state.destinations, held]
        : state.destinations.with(at, held),
  };
}

/** One template replaced where it stood, appended where it is new, or dropped. */
export function settledTemplate(
  state: ClientState,
  id: RoutingTemplateId,
  held: RoutingTemplate | undefined,
): ClientState {
  if (held === undefined) {
    return {
      ...state,
      templates: state.templates.filter((each) => each.id !== id),
    };
  }

  const at = state.templates.findIndex((each) => each.id === id);
  return {
    ...state,
    templates:
      at === -1 ? [...state.templates, held] : state.templates.with(at, held),
  };
}

export function cached(
  state: ClientState,
  written: readonly Item[],
): ReadonlyMap<ItemId, Item> {
  const items = new Map(state.items);
  for (const item of written) items.set(item.id, item);
  return items;
}

export function forget(
  state: ClientState,
  ids: readonly ItemId[],
): ClientState {
  if (ids.length === 0) return state;
  const items = new Map(state.items);
  for (const id of ids) items.delete(id);

  return leaving({ ...state, items }, ids);
}

/**
 * An item that has just been captured, placed on both surfaces by its rank and
 * only where the page reaches: they read the same key in either direction, so
 * the newest arrival is at the head of one and past the end of the other.
 */
export function arrived(state: ClientState, item: Item): ClientState {
  return placed({ ...state, items: cached(state, [item]) }, [item.id]);
}

/** The item it came from leaves the queue processed, not pointed at. */
export function revised(
  state: ClientState,
  revisionOf: ItemId,
  revision: Item,
): ClientState {
  const from = state.items.get(revisionOf);
  const held =
    from === undefined
      ? state
      : leaving(
          {
            ...state,
            items: cached(state, [
              { ...from, revisedInto: [...from.revisedInto, revision.id] },
            ]),
          },
          [revisionOf],
          "queue",
        );

  return arrived(held, revision);
}

/**
 * Replaces the optimistic copies with what the pool recorded, and puts each
 * item on the right side of every page: the pool decides whether it is still
 * work, and which tags it carries. Nothing re-ranks one — the key is capture
 * time, which no mutation moves — so an item a page still holds keeps the
 * place it was drawn in.
 */
export function settle(
  state: ClientState,
  items: readonly Item[],
): ClientState {
  if (items.length === 0) return state;
  return placed(
    { ...state, items: cached(state, items) },
    items.map((item) => item.id),
  );
}
