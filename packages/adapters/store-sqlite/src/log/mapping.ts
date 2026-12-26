import type {
  Action,
  ActionId,
  ActionKind,
  BatchId,
  ItemId,
} from "@notemap/core";

import type { ActionRow } from "#schema/rows";
import { parseJson, toAgent, toTimestamp } from "#sql/values";

export function toAction(row: ActionRow): Action {
  return {
    id: row.id as ActionId,
    kind: row.kind as ActionKind,
    ...(row.subject === null ? {} : { subject: row.subject as ItemId }),
    ...(row.batch === null ? {} : { batch: row.batch as BatchId }),
    by: toAgent(row),
    at: toTimestamp(row.at),
    detail: parseJson(row.detail),
  };
}
