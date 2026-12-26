import type {
  BatchId,
  ItemId,
  PoolReads,
  RoutingRecordId,
} from "@notemap/core";

import type { RoutingRecordRow } from "#schema/rows";
import type { Statements } from "#sql/statements";

import { toRoutingRecord } from "./mapping";
import { ROUTING_COLUMNS } from "./sql";

export function routingReads(
  db: Statements,
): Pick<PoolReads, "routingRecords" | "routingRecord" | "markByBatch"> {
  return {
    routingRecords: async (item: ItemId) =>
      db
        .query<RoutingRecordRow, [string]>(
          `SELECT ${ROUTING_COLUMNS} FROM routing_records
           WHERE item_id = ? ORDER BY at, id`,
        )
        .all(item)
        .map(toRoutingRecord),

    markByBatch: async (item: ItemId, batch: BatchId) => {
      const row = db
        .query<RoutingRecordRow, [string, string]>(
          `SELECT ${ROUTING_COLUMNS} FROM routing_records
           WHERE item_id = ? AND target_kind = 'user' AND batch = ?
           ORDER BY at, id LIMIT 1`,
        )
        .get(item, batch);
      return row === undefined ? undefined : toRoutingRecord(row);
    },

    routingRecord: async (id: RoutingRecordId) => {
      const row = db
        .query<RoutingRecordRow, [string]>(
          `SELECT ${ROUTING_COLUMNS} FROM routing_records WHERE id = ?`,
        )
        .get(id);
      return row === undefined ? undefined : toRoutingRecord(row);
    },
  };
}
