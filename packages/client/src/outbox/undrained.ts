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

/** Each undrained item, with when the earliest operation still to send about it was made. */
export function undrainedSince(
  outbox: readonly PendingOperation[],
): ReadonlyMap<ItemId, string> {
  const since = new Map<ItemId, string>();
  for (const held of waiting(outbox)) {
    for (const item of targetsOf(held.operation)) {
      const earlier = since.get(item);
      if (earlier === undefined || held.at < earlier) since.set(item, held.at);
    }
  }
  return since;
}

/** The items an operation still to send may revise, whose revision is that landing. */
export function revising(
  outbox: readonly PendingOperation[],
): ReadonlySet<ItemId> {
  return new Set(
    waiting(outbox).flatMap(({ operation }) => revises(operation)),
  );
}

/** A map is rebuilt on every state change, so identity alone never matches. */
export function sameSince(
  one: ReadonlyMap<ItemId, string>,
  other: ReadonlyMap<ItemId, string>,
): boolean {
  return (
    one.size === other.size &&
    [...one].every(([id, at]) => other.get(id) === at)
  );
}
