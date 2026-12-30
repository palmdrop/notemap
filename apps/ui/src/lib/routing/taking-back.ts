import type { RoutingRecord } from "@notemap/client";

import { client } from "../client/client";
import { readingHeld } from "../destinations/described.svelte";
import { nameFor } from "../destinations/names.svelte";
import { notices } from "../status/notices.svelte";

import { firings } from "./firings.svelte";
import { reinstatedKey, wentTo, withdrawnKey, type Went } from "./routing";

/** What takes a record back: which it is depends on how far it got. */
export type TakingBack = "cancel" | "undo" | "withdraw" | "reinstate";

/** Nothing while a delivery is being attempted, when a cancel would be refused. */
export function takingBack(record: RoutingRecord): TakingBack | undefined {
  if (record.withdrawnAt !== undefined) return "reinstate";
  if (record.target.kind === "user") return "undo";
  if (record.state === "delivered") return "withdraw";
  return firings.offer(record.id);
}

/** Where a record went, in the names held for its destination and its place. */
export function wentHere(
  record: RoutingRecord,
  named: (destination: string) => string,
): Went {
  const { target } = record;
  if (target.kind !== "destination") return wentTo(record, named);
  return wentTo(
    record,
    named,
    (field, value) =>
      nameFor({
        destination: target.destination,
        capability: target.capability,
        field,
        value,
      }),
    readingHeld(target.destination, target.capability),
  );
}

/** Answers when, for a page that says so before the record is read again. */
export async function withdrawRecord(
  record: RoutingRecord,
): Promise<string | undefined> {
  const { withdrawnAt } = await client.routing.withdraw(record.id, record.item);
  notices.mark(withdrawnKey(record.id));
  return withdrawnAt;
}

export async function reinstateRecord(record: RoutingRecord): Promise<void> {
  await client.routing.reinstate(record.id, record.item);
  notices.mark(reinstatedKey(record.id));
}
