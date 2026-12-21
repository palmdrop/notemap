import { answered, type Api } from "#api/http";
import type { Item, ItemId, ItemSlice } from "#api/types";
import { undrained } from "#outbox/undrained";
import { MAX_WORDS } from "@notemap/text";

import { readRefusal, saidBy, Unreachable } from "../errors";
import type { Writable } from "../observable/observable";
import { readBack } from "#state/read-back";
import {
  belongs,
  filterFor,
  filterOf,
  isWhole,
  sameFilter,
  WHOLE,
  type FilterNamed,
  type Surface,
} from "#state/filters";
import {
  emptyPage,
  fromCache,
  intoPage,
  reading,
  rejoined,
  unfiltered,
  unpositioned,
  withReading,
  withIds,
  type ListPage,
} from "#state/pages";
import { type ClientState } from "#state/cache";
import type { Key, Order } from "../types";

const SURFACES: readonly Surface[] = ["feed", "queue"];

/** Rows a read asks for, and what a surface draws from the cache before the pool has answered. */
export const PAGE = 25;

/** The slice hands back a ready-made URL; the typed client takes parameters. */
function positionIn(next: string): string | undefined {
  return new URL(next, "http://pool").searchParams.get("after") ?? undefined;
}

function read(api: Api, surface: Surface, page: ListPage): Promise<ItemSlice> {
  const after = page.after;
  const { tags, words, states, destinations, sources } = page.filter ?? WHOLE;
  // Refused here as the pool refuses it, so a surface read from the cache says the same.
  if (words.join(" ").length > MAX_WORDS) {
    return Promise.reject(
      readRefusal({ error: { code: "words-too-long", limit: MAX_WORDS } }),
    );
  }
  const query = {
    order: page.order,
    limit: String(PAGE),
    ...(after === undefined ? {} : { after }),
    ...(tags.length === 0 ? {} : { tag: [...tags] }),
    ...(words.length === 0 ? {} : { words: words.join(" ") }),
    ...(sources.length === 0 ? {} : { source: [...sources] }),
  };

  return answered(
    surface === "feed"
      ? api.GET("/v1/feed", {
          params: {
            query: {
              ...query,
              by: page.by,
              ...(states.length === 0 ? {} : { state: [...states] }),
              ...(destinations.length === 0
                ? {}
                : { destination: [...destinations] }),
            },
          },
        })
      : api.GET("/v1/queue", { params: { query } }),
  );
}

function loading(page: ListPage): ListPage {
  const { failure: _failure, ...rest } = page;
  return { ...rest, loading: true };
}

function extended(page: ListPage, slice: ItemSlice): ListPage {
  const holding = new Set(page.ids);
  const arriving = slice.values
    .map((item) => item.id)
    .filter((id) => !holding.has(id));

  const next = slice.next === undefined ? undefined : positionIn(slice.next);

  return {
    order: page.order,
    by: page.by,
    ...(page.filter === undefined ? {} : { filter: page.filter }),
    ids: [...page.ids, ...arriving],
    exhausted: slice.next === undefined,
    loading: false,
    answered: true,
    ...(next === undefined ? {} : { after: next }),
  };
}

/**
 * What the surface holds while a read is in flight. A read that starts again
 * from nothing goes on drawing what was already there, so one that fails leaves
 * the reader no worse off than before it was made.
 *
 * A turn is the exception, and the only one: the rows drawn and the position
 * they were read at are the other order's, and keeping them would leave a
 * surface that failed to turn claiming an order its cursor is not in.
 */
function whileReading(page: ListPage, held: ListPage): ListPage {
  return loading(
    page.order === held.order && page.by === held.by ? held : page,
  );
}

/**
 * The page a read answered for, less whatever left the surface while it was in
 * flight — a decision the person made, or an action the watcher applied. Those
 * stay gone: a read that started before they left does not carry them back.
 */
function stillHeld(page: ListPage, held: ListPage): ListPage {
  const holding = new Set(held.ids);
  const kept = page.ids.filter((id) => holding.has(id));
  return kept.length === page.ids.length ? page : { ...page, ids: kept };
}

/**
 * The page a read answers for: the whole one for a read through no filter,
 * whether or not a filter is on the surface now, or the filtered one while it
 * is still read through the filter the read was asked with. One asked through a
 * filter since lifted or changed lands nowhere: its rows are cached and its
 * position belongs to nothing drawn.
 */
function answering(
  current: ClientState,
  surface: Surface,
  page: ListPage,
): ListPage | undefined {
  if (isWhole(page.filter)) return current[surface];
  const held = current.filtered[surface];
  return held !== undefined && sameFilter(held.filter, page.filter)
    ? held
    : undefined;
}

/**
 * The page with every item an unsent operation puts on it, placed by rank
 * where the page reaches: the pool cannot name what it has not been sent yet,
 * so a capture or an unarchive on its way is not on the page it answered.
 */
function withUnsent(
  surface: Surface,
  page: ListPage,
  items: ReadonlyMap<ItemId, Item>,
  unsent: ReadonlySet<ItemId>,
): ListPage {
  let ids = page.ids;
  for (const id of unsent) {
    const item = items.get(id);
    if (item !== undefined && belongs(surface, page, item))
      ids = intoPage({ ...page, ids }, id, items);
  }
  return ids === page.ids ? page : withIds(page, ids);
}

/** Reads one page into the surface, from whichever page it was told to start at. */
async function walk(
  state: Writable<ClientState>,
  api: Api,
  surface: Surface,
  page: ListPage,
  /** Whether the answer is a fresh head to join to the tail already walked. */
  rejoining = false,
): Promise<void> {
  state.update((current) =>
    withReading(
      current,
      surface,
      whileReading(page, answering(current, surface, page) ?? page),
    ),
  );

  try {
    const slice = await read(api, surface, page);
    state.update((before) => {
      const unsent = undrained(before.outbox);
      const current = readBack(
        before,
        slice.values.map((item) => item.id),
        slice.values,
        unsent,
      );
      const { items } = current;
      const standing = new Set(
        slice.values.filter((item) => items.get(item.id) === item),
      );
      const held = answering(current, surface, page);
      if (held === undefined) return current;

      // Still where this read went on from, the surface is extended as it
      // stood before this answer, keeping what a fresh head brought in while
      // it was out.
      const was = answering(before, surface, page);
      const from =
        !rejoining &&
        page.after !== undefined &&
        was !== undefined &&
        was.after === page.after
          ? was
          : stillHeld(page, held);
      // The pool says what is on the page, except where a copy is kept over
      // its answer: that is on the page only where the kept copy belongs.
      const landed = extended(from, {
        ...slice,
        values: slice.values.filter((item) => {
          const kept = items.get(item.id);
          return (
            standing.has(item) ||
            (kept !== undefined && belongs(surface, held, kept))
          );
        }),
      });

      return withReading(
        current,
        surface,
        withUnsent(
          surface,
          rejoining ? rejoined(landed, held, items) : landed,
          items,
          unsent,
        ),
      );
    });
  } catch (error) {
    state.update((current) => {
      const held = answering(current, surface, page);
      if (held === undefined) return current;

      return withReading(current, surface, {
        ...held,
        loading: false,
        // No rows came from the pool, so the surface is the client's own again.
        answered: held.ids.length > 0,
        failure: {
          said: saidBy(error),
          // The same reading the probe makes: a refusal is still the pool
          // answering, and only silence is not.
          refused: !(error instanceof Unreachable),
        },
      });
    });
  }
}

/**
 * Walks one surface forward by following the position the last page handed
 * back. Both surfaces arrive already ordered, so a page only ever extends the
 * tail of the list it belongs to.
 */
export async function loadMore(
  state: Writable<ClientState>,
  api: Api,
  surface: Surface,
  order?: Order,
  by?: Key,
): Promise<void> {
  const held = reading(state.get(), surface);
  const key = surface === "feed" ? (by ?? held.by) : "capture";

  // A read in flight is answering for the page as it was; letting a second one
  // start would let the first land its rows and its position in whatever the
  // surface has become. Exhaustion is the held page's alone: turning an
  // exhausted surface around is the case that has to keep working.
  if (held.loading) return;

  // Turning the surface around invalidates the position it was walking, so the
  // page starts again rather than stitching two orders together.
  // The claim that these rows are the pool's is carried across a turn rather
  // than dropped: giving it up here is what made an ordinary reorder flash the
  // whole cache in between.
  const page =
    (order === undefined || order === held.order) && key === held.by
      ? held
      : {
          ...emptyPage(order ?? held.order, held.filter, key),
          answered: held.answered,
        };
  if (page.exhausted) return;

  await walk(state, api, surface, page);
}

/**
 * Reads a surface from the start because somebody has just arrived at it.
 *
 * Only the queue does this. The feed accumulates and nothing ever leaves it, so
 * a fresh first page there answers a question nobody asked; the queue's
 * membership changes under the reader — a trigger tag fires, another device
 * processes something — and being right about what is left is its whole job.
 * A surface nobody has read yet is read for the first time either way.
 *
 * The walked tail is kept, not given up. Opening a capture unmounts the
 * register, so arriving is what coming back from one capture looks like, and a
 * reader four pages into a drain session may not be charged those four pages
 * for having looked at a row.
 *
 * Arriving `fromStart` is coming to the surface rather than back to it: either
 * surface is read from its first page, and what was walked past it is let go of.
 * The first page stays drawn while it is read.
 *
 * Arriving through a filter the surface is not already read through starts a
 * filtered page afresh, the whole one kept beside it; arriving through none
 * drops the filtered page and goes back to the whole one as it stood.
 */
export async function enter(
  state: Writable<ClientState>,
  api: Api,
  surface: Surface,
  order?: Order,
  named: FilterNamed = {},
  by?: Key,
  fromStart = false,
): Promise<void> {
  const filter = filterFor(surface, filterOf(named));
  const before = reading(state.get(), surface);

  if (!sameFilter(before.filter ?? WHOLE, filter)) {
    state.update((current) =>
      isWhole(filter)
        ? unfiltered(current, surface)
        : withReading(
            current,
            surface,
            emptyPage(
              order ?? before.order,
              filter,
              surface === "feed" ? (by ?? before.by) : "capture",
            ),
          ),
    );
  }

  const held = reading(state.get(), surface);
  if (held.loading) return;
  if (unpositioned(held)) return loadMore(state, api, surface, order, by);

  const wanted = order ?? held.order;
  const key = surface === "feed" ? (by ?? held.by) : "capture";
  if (wanted !== held.order || key !== held.by)
    return loadMore(state, api, surface, order, by);

  if (fromStart) {
    state.update((current) =>
      withReading(current, surface, {
        ...held,
        ids: held.ids.slice(0, PAGE),
      }),
    );
    await walk(state, api, surface, {
      ...emptyPage(wanted, held.filter, key),
      answered: held.answered,
    });
    return;
  }

  // Back to the feed as it stood: arriving is not a reason to read past it.
  if (surface === "feed") return;

  await walk(state, api, surface, emptyPage(wanted, held.filter), true);
}

/** A failure the pool never made is over the moment the pool answers again. */
function recovered(page: ListPage): ListPage {
  if (page.failure === undefined || page.failure.refused) return page;

  const { failure: _failure, ...rest } = page;
  return rest;
}

/**
 * Puts the surfaces back in touch with the pool after it has been out of reach.
 *
 * A surface holding nothing the pool gave it is read again from the start,
 * since there is no position to continue from and the first page replaces what
 * was drawn. One that walked real pages keeps them — throwing away a long scroll
 * to answer a reconnect costs more than it is worth — and loses only the
 * failure it was left with. A surface nobody has read stays cold: coming back
 * into reach is not a reason to read something for the first time.
 */
export async function readAfterReturn(
  state: Writable<ClientState>,
  api: Api,
  /** Every surface drawn, the pool's own answers too, as after missing more than one read of the log holds. */
  all = false,
): Promise<void> {
  async function again(surface: Surface, page: ListPage): Promise<void> {
    if (unpositioned(page) && page.failure === undefined) return;

    if (all || fromCache(page)) {
      // A page the pool answered keeps what was walked below its fresh head.
      await walk(
        state,
        api,
        surface,
        emptyPage(page.order, page.filter, page.by),
        all && !fromCache(page),
      );
      return;
    }
    state.update((current) => {
      const held = answering(current, surface, page);
      return held === undefined
        ? current
        : withReading(current, surface, recovered(held));
    });
  }

  await Promise.all(
    SURFACES.flatMap((surface) => {
      const current = state.get();
      const page = reading(current, surface);
      // The whole page kept beside a filtered one is gone back to as it stood.
      const beside =
        all && current.filtered[surface] !== undefined
          ? [again(surface, current[surface])]
          : [];
      return [again(surface, page), ...beside];
    }),
  );
}
