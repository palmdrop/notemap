import type { ItemId } from "#api/types";
import type { PendingOperation } from "./operations";
import { revises, targetsOf } from "./registry";

export function waiting(
  outbox: readonly PendingOperation[],
): readonly PendingOperation[] {
  return outbox.filter((held) => held.state !== "refused");
}

export function undrained(
  outbox: readonly PendingOperation[],
): ReadonlySet<ItemId> {
  return new Set(waiting(outbox).flatMap((held) => targetsOf(held.operation)));
}

/** The items an operation still to send may revise, whose revision is that landing. */
export function revising(
  outbox: readonly PendingOperation[],
): ReadonlySet<ItemId> {
  return new Set(
    waiting(outbox).flatMap(({ operation }) => revises(operation)),
  );
}

/** A set is rebuilt on every state change, so identity alone never matches. */
export function sameIds(
  one: ReadonlySet<ItemId>,
  other: ReadonlySet<ItemId>,
): boolean {
  return one.size === other.size && [...one].every((id) => other.has(id));
}
