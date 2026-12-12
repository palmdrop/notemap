import type { ItemId } from "#api/types";
import type { Applied } from "#state/applied";
import type { ClientState } from "#state/state";
import type { OperationId } from "./operations";
import { redrawOperation, targetsOf } from "./registry";
import { waiting } from "./undrained";

/**
 * The pool's answer about `items`, with every operation about them still to
 * send drawn over it again, in the order they were made, and what each now
 * draws: its undo takes the answer as its base. A capture is passed over: one
 * still to send has no answer about its own item to be drawn over.
 */
export function redrawn(
  state: ClientState,
  items: readonly ItemId[],
  drawn: (id: OperationId) => Applied | undefined = () => undefined,
): {
  readonly state: ClientState;
  readonly drawn: ReadonlyMap<OperationId, Applied>;
} {
  let current = state;
  const now = new Map<OperationId, Applied>();
  for (const entry of waiting(state.outbox)) {
    if (entry.operation.kind === "capture") continue;
    if (!targetsOf(entry.operation).some((target) => items.includes(target)))
      continue;
    const applied = redrawOperation(
      current,
      entry.operation,
      entry.at,
      items,
      drawn(entry.id),
    );
    current = applied.state;
    now.set(entry.id, applied);
  }
  return { state: current, drawn: now };
}
