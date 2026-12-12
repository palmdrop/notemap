import type { ItemId } from "#api/types";
import type { ClientState } from "#state/state";
import { applyOperation, targetsOf } from "./registry";
import { waiting } from "./undrained";

/**
 * The pool's answer about `items`, with every operation about them still to
 * send drawn over it again, in the order they were made. A capture is passed
 * over: one still to send has no answer about its own item to be drawn over.
 */
export function redrawn(
  state: ClientState,
  items: readonly ItemId[],
): ClientState {
  let current = state;
  for (const entry of waiting(state.outbox)) {
    if (entry.operation.kind === "capture") continue;
    if (!targetsOf(entry.operation).some((target) => items.includes(target)))
      continue;
    current = applyOperation(current, entry.operation, entry.at).state;
  }
  return current;
}
