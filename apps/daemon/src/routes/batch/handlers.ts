import type { z } from "zod";

import type {
  BatchAction,
  BatchId,
  BatchOutcome,
  ItemId,
  Pool,
  RoutingRecordId,
  TagName,
} from "@notemap/core";

import { MAX_BATCH } from "../../constants";
import { errorBody } from "../shared/statuses";
import { manualMark } from "../shared/manual-mark";
import { batchRequestSchema, cancelManyRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import type { batchRoute, cancelManyRoute } from "./routes";
import type { Answer } from "../shared/sending";

export function batchHandler(pool: Pool): Answer<typeof batchRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, batchRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const items = body.value.items as ItemId[];
    const distinct = new Set(items).size;
    if (distinct > MAX_BATCH) {
      return refuse({
        kind: "limit-too-large",
        limit: distinct,
        max: MAX_BATCH,
      });
    }

    const batch = body.value.batch as BatchId;
    const outcomes = await pool.items.batch(
      batch,
      items,
      asAction(body.value.action),
    );
    return send(200, { batch, values: outcomes.map(answered) });
  };
}

function asAction(
  action: z.infer<typeof batchRequestSchema>["action"],
): BatchAction {
  switch (action.kind) {
    case "tag":
      return {
        kind: "tag",
        tag: action.tag as TagName,
        ...(action.arguments === undefined
          ? {}
          : { arguments: action.arguments }),
      };
    case "untag":
      return { kind: "untag", tag: action.tag as TagName };
    case "archive":
      return {
        kind: "archive",
        ...(action.reason === undefined ? {} : { reason: action.reason }),
      };
    case "unarchive":
      return { kind: "unarchive" };
    case "mark":
      return { kind: "mark", ...manualMark(action) };
  }
}

function answered(outcome: BatchOutcome) {
  if (outcome.outcome !== "refused") return outcome;
  return {
    id: outcome.id,
    outcome: "refused",
    error: errorBody(outcome.refusal).error,
  } as const;
}

export function cancelManyHandler(pool: Pool): Answer<typeof cancelManyRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, cancelManyRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const records = new Set(body.value.records);
    if (records.size > MAX_BATCH) {
      return refuse({
        kind: "limit-too-large",
        limit: records.size,
        max: MAX_BATCH,
      });
    }

    const values = [];
    for (const record of records) {
      const result = await pool.routing.cancelDelivery(
        record as RoutingRecordId,
      );
      values.push(
        result.kind === "ok"
          ? { record, outcome: "cancelled" as const, item: result.value }
          : {
              record,
              outcome: "refused" as const,
              error: errorBody(result.refusal).error,
            },
      );
    }

    return send(200, { values });
  };
}
