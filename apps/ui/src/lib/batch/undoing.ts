import { saidBy, type Batch } from "@notemap/client";

import { client } from "../client/client";
import { notices, type Offer } from "../status/notices.svelte";
import { MANUAL_UNDONE } from "../status/said";
import { itemCount } from "./batching";

/** Taking back a batch's discards, one batch of unarchives for the items it archived. */
export function undoingDiscards(batch: Batch): Offer | undefined {
  if (batch.action.kind !== "archive") return undefined;
  const items = (batch.outcomes ?? []).flatMap((one) =>
    one.outcome === "archived" ? [one.id] : [],
  );
  if (items.length === 0) return undefined;

  return {
    label: "undo",
    take: () => {
      void client
        .batch(items, { kind: "unarchive" })
        .catch((error: unknown) => {
          notices.raise({
            what: `could not undo: ${saidBy(error)}`,
            alarm: true,
          });
        });
    },
  };
}

/** Taking back every Manual mark a batch made, in one request. */
export function undoingMarks(batch: Batch): Offer | undefined {
  const records = (batch.outcomes ?? []).flatMap((one) =>
    one.outcome === "manual" ? [one.record] : [],
  );
  if (records.length === 0) return undefined;

  return {
    label: "undo",
    take: () => {
      void client.routing
        .cancelMany(records)
        .then((answer) => {
          const undone = answer.values.filter(
            (one) => one.outcome === "cancelled",
          ).length;
          const left = answer.values.length - undone;
          notices.raise({
            what: MANUAL_UNDONE,
            subject: itemCount(undone),
            ...(left === 0
              ? {}
              : { why: `${String(left)} refused`, alarm: true }),
          });
        })
        .catch((error: unknown) => {
          notices.raise({
            what: `could not undo: ${saidBy(error)}`,
            alarm: true,
          });
        });
    },
  };
}
