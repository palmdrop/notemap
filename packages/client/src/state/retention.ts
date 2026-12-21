import type { Item, ItemId } from "#api/types";
import { targetsOf } from "#outbox/registry";
import { unprocessed } from "./filters";
import { type ClientState } from "./cache";

export const HISTORY = 500;

/** Touched, not captured: eviction does not go by `rank`. */
function oldestTouchedFirst(items: readonly Item[]): readonly Item[] {
  return [...items].sort((one, other) =>
    one.modifiedAt < other.modifiedAt ? -1 : 1,
  );
}

/**
 * The last answer for each cache, with what it was drawn from: a write that
 * moves no item, no row and nothing in the outbox keeps it.
 */
const answers = new WeakMap<
  ReadonlyMap<ItemId, Item>,
  {
    readonly from: readonly unknown[];
    readonly items: ReadonlyMap<ItemId, Item>;
  }
>();

export function retained(state: ClientState): ClientState {
  if (state.items.size <= HISTORY) return state;

  const from = [
    state.feed.ids,
    state.queue.ids,
    state.filtered.feed?.ids,
    state.filtered.queue?.ids,
    state.outbox,
  ];
  const held = answers.get(state.items);
  const items =
    held !== undefined && held.from.every((each, at) => each === from[at])
      ? held.items
      : evicted(state);
  answers.set(state.items, { from, items });

  return items === state.items ? state : { ...state, items };
}

function evicted(state: ClientState): ReadonlyMap<ItemId, Item> {
  const drawn = new Set<ItemId>([
    ...state.feed.ids,
    ...state.queue.ids,
    ...(state.filtered.feed?.ids ?? []),
    ...(state.filtered.queue?.ids ?? []),
    ...state.outbox.flatMap((held) => targetsOf(held.operation)),
  ]);

  const history = [...state.items.values()].filter(
    (item) => !unprocessed(item) && !drawn.has(item.id),
  );
  if (history.length <= HISTORY) return state.items;

  const items = new Map(state.items);
  for (const old of oldestTouchedFirst(history).slice(
    0,
    history.length - HISTORY,
  )) {
    items.delete(old.id);
  }

  return items;
}
