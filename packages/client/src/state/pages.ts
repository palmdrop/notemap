import type { Item, ItemId } from "#api/types";

import type { ClientState } from "./cache";
import { belongs, isWhole, WHOLE, type Filter, type Surface } from "./filters";
import type { Key, Order, ReadFailure } from "../types";

export type ListPage = {
  readonly order: Order;
  /** What the rows are ranked by, and the position is a time of. */
  readonly by: Key;
  /** Absent on the whole surface. */
  readonly filter?: Filter;
  readonly ids: readonly ItemId[];
  /** The position the next read continues from; absent once exhausted. */
  readonly after?: string;
  readonly exhausted: boolean;
  readonly loading: boolean;
  /**
   * Whether the rows this page holds came from the pool. A turn keeps the claim
   * while it reads, and gives it up if that read fails: the surface is the
   * client's own again the moment it holds nothing the pool gave it.
   */
  readonly answered: boolean;
  readonly failure?: ReadFailure;
};

export function emptyPage(
  order: Order,
  filter: Filter = WHOLE,
  by: Key = "capture",
): ListPage {
  return {
    order,
    by,
    ...(isWhole(filter) ? {} : { filter }),
    ids: [],
    exhausted: false,
    loading: false,
    answered: false,
  };
}

/** The page a surface is being read through: the filtered one where there is one. */
export function reading(state: ClientState, surface: Surface): ListPage {
  return state.filtered[surface] ?? state[surface];
}

/** Written to the whole page or the filtered one, by the filter the page carries. */
export function withReading(
  state: ClientState,
  surface: Surface,
  page: ListPage,
): ClientState {
  return isWhole(page.filter)
    ? { ...state, [surface]: page }
    : { ...state, filtered: { ...state.filtered, [surface]: page } };
}

/** The surface read whole again, its filtered page dropped. */
export function unfiltered(state: ClientState, surface: Surface): ClientState {
  if (state.filtered[surface] === undefined) return state;
  const { [surface]: _dropped, ...rest } = state.filtered;
  return { ...state, filtered: rest };
}

/**
 * Where every surface reads an item: its capture time, with the id only to
 * break a tie, since mint order is not guaranteed to follow it.
 */
export function rank(item: Item, by: Key = "capture"): string {
  return `${keyOf(item, by)}|${item.id}`;
}

function keyOf(item: Item, by: Key): string {
  return by === "processed" ? item.processedAt : item.createdAt;
}

/** Every page the state holds, whole and filtered, rewritten by one function. */
function eachPage(
  state: ClientState,
  change: (surface: Surface, page: ListPage) => ListPage,
): ClientState {
  const filtered: { [surface in Surface]?: ListPage } = {};
  for (const surface of ["feed", "queue"] as const) {
    const page = state.filtered[surface];
    if (page !== undefined) filtered[surface] = change(surface, page);
  }

  return {
    ...state,
    feed: change("feed", state.feed),
    queue: change("queue", state.queue),
    filtered,
  };
}

/** The item off every page of one surface, or of both. */
export function leaving(
  state: ClientState,
  id: ItemId,
  only?: Surface,
): ClientState {
  return eachPage(state, (surface, page) =>
    (only === undefined || surface === only) && page.ids.includes(id)
      ? withIds(page, without(page.ids, id))
      : page,
  );
}

/**
 * The held copy of an item put where it belongs: off every page it no longer
 * belongs on, and onto every one it does where the page reaches. A page that
 * already holds it keeps it where it was drawn.
 */
export function placed(state: ClientState, id: ItemId): ClientState {
  const item = state.items.get(id);
  if (item === undefined) return state;

  return eachPage(state, (surface, page) => {
    const held = page.ids.includes(id);
    if (!belongs(surface, page, item)) {
      return held ? withIds(page, without(page.ids, id)) : page;
    }
    // Read by when it was processed, a row whose key moved goes where it now sorts, or off
    // the page where that is past what the page has read.
    if (held && page.by === "capture") return page;
    const from = held ? withIds(page, without(page.ids, id)) : page;

    const ids = intoPage(from, id, state.items);
    if (held) return withIds(page, ids);
    return ids === page.ids ? page : withIds(page, ids);
  });
}

/** Whether one rank sorts later than another in the order a page is being read. */
function behind(order: Order, one: string, other: string): boolean {
  return order === "oldest-first" ? one > other : one < other;
}

/** No rows, no position, no end: nothing an arrival could be placed into. */
export function unpositioned(page: ListPage): boolean {
  return page.ids.length === 0 && page.after === undefined && !page.exhausted;
}

/** Whether a surface draws itself rather than the page the pool answered for it. */
export function fromCache(page: ListPage): boolean {
  return !page.answered;
}

export function drawnFrom(
  state: ClientState,
  surface: Surface,
): readonly Item[] {
  const page = reading(state, surface);
  const { order } = page;
  const held = [...state.items.values()].filter((item) =>
    belongs(surface, page, item),
  );

  return held.sort((one, other) =>
    behind(order, rank(one, page.by), rank(other, page.by)) ? 1 : -1,
  );
}

/**
 * Whether an item falls inside what a page has actually read. The pool's
 * position is `<at>,<id>` — the last row it handed over — so it answers this
 * exactly, and goes on answering it once every row in the window has left.
 */
function loaded(page: ListPage, item: Item): boolean {
  if (page.exhausted) return true;

  // Nothing read yet, so the window is the order's own start. An arrival is at
  // that boundary reading newest-first and past the far end reading
  // oldest-first, where the pool's first page is what carries it.
  if (page.after === undefined) return page.order === "newest-first";

  const comma = page.after.indexOf(",");
  const at = comma === -1 ? page.after : page.after.slice(0, comma);
  const id = comma === -1 ? undefined : page.after.slice(comma + 1);

  const time = keyOf(item, page.by);
  if (time === at) return id === undefined || !behind(page.order, item.id, id);
  return behind(page.order, at, time);
}

/**
 * Places an item on a surface by its rank, and only where the page actually
 * reaches. Past that the pool's own next page carries it: appending to the end
 * of a window would sort it ahead of the rows still to be read.
 */
export function intoPage(
  page: ListPage,
  id: ItemId,
  items: ReadonlyMap<ItemId, Item>,
): readonly ItemId[] {
  // Nothing to place into a page with no window: either the cache draws the
  // surface and already holds this, or a read is about to replace it wholesale.
  if (unpositioned(page)) return page.ids;

  const inserted = items.get(id);
  if (inserted === undefined || page.ids.includes(id)) return page.ids;
  if (!loaded(page, inserted)) return page.ids;

  const arriving = rank(inserted, page.by);

  const at = page.ids.findIndex((held) => {
    const item = items.get(held);
    return (
      item !== undefined && behind(page.order, rank(item, page.by), arriving)
    );
  });

  return at === -1
    ? [...page.ids, id]
    : [...page.ids.slice(0, at), id, ...page.ids.slice(at)];
}

/**
 * A surface read again from its start, joined to the tail that was already
 * walked. The fresh page answers for its own window and for nothing past it, so
 * a row inside that window the pool no longer names has left, and one below it
 * is the tail's — kept, since a first page says nothing about a fifth.
 *
 * The position is the walked one, not the fresh head's: the surface still
 * reaches as far as it did, and walking it again would spend four reads
 * arriving back where the reader already was.
 */
export function rejoined(
  fresh: ListPage,
  held: ListPage,
  items: ReadonlyMap<ItemId, Item>,
): ListPage {
  const edge = fresh.ids.at(-1);
  const far = edge === undefined ? undefined : items.get(edge);

  const tail =
    far === undefined
      ? []
      : held.ids.filter((id) => {
          if (fresh.ids.includes(id)) return false;
          const item = items.get(id);
          return (
            item !== undefined &&
            behind(fresh.order, rank(item, fresh.by), rank(far, fresh.by))
          );
        });

  // Exhausted, the fresh read saw the whole surface and there is no tail to be
  // right about.
  if (fresh.exhausted || tail.length === 0) return fresh;

  return {
    ...fresh,
    ids: [...fresh.ids, ...tail],
    exhausted: held.exhausted,
    ...(held.after === undefined ? {} : { after: held.after }),
  };
}

export function withIds(page: ListPage, ids: readonly ItemId[]): ListPage {
  return { ...page, ids };
}

function without(ids: readonly ItemId[], id: ItemId): readonly ItemId[] {
  return ids.filter((held) => held !== id);
}

/**
 * The held copy of an item moved on every page read by when it was processed to where it
 * now sorts. Pages read by capture time are left alone: nothing moves there.
 */
export function resorted(state: ClientState, id: ItemId): ClientState {
  const item = state.items.get(id);
  if (item === undefined) return state;

  return eachPage(state, (surface, page) => {
    if (page.by !== "processed" || !belongs(surface, page, item)) return page;
    const from = withIds(page, without(page.ids, id));
    return withIds(page, intoPage(from, id, state.items));
  });
}
