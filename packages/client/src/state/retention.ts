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

export function retained(state: ClientState): ClientState {
  if (state.items.size <= HISTORY) return state;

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
  if (history.length <= HISTORY) return state;

  const items = new Map(state.items);
  for (const evicted of oldestTouchedFirst(history).slice(
    0,
    history.length - HISTORY,
  )) {
    items.delete(evicted.id);
  }

  return { ...state, items };
}
