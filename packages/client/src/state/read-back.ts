import type { Item, ItemId } from "#api/types";
import { forget, settle, type ClientState } from "./cache";

/**
 * Whether what a read answered for an item may replace the copy held of it.
 * Not while an operation on it is still to send, whose own answer settles it,
 * nor where the copy held is newer than the answer: either is something the
 * read did not see.
 */
function answerStands(
  state: ClientState,
  answer: Item,
  unsent: ReadonlySet<ItemId>,
): boolean {
  const held = state.items.get(answer.id);
  return (
    held === undefined ||
    (!unsent.has(answer.id) && held.modifiedAt <= answer.modifiedAt)
  );
}

/**
 * What the pool answered to a read of `asked`, folded into the cache: each
 * answer that stands is settled onto the pages it belongs on, and an id the
 * pool holds nothing for is forgotten. An item with an operation still to send
 * is left as drawn, its answer or its absence included.
 */
export function readBack(
  state: ClientState,
  asked: readonly ItemId[],
  answered: readonly Item[],
  unsent: ReadonlySet<ItemId>,
): ClientState {
  const fresh = new Map(answered.map((item) => [item.id, item]));
  const gone: ItemId[] = [];
  const standing: Item[] = [];
  for (const id of asked) {
    const item = fresh.get(id);
    if (item === undefined) {
      if (!unsent.has(id)) gone.push(id);
    } else if (answerStands(state, item, unsent)) {
      standing.push(item);
    }
  }
  return forget(settle(state, standing), gone);
}
