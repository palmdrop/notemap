import type { PoolReads, RoutingRecordId, ItemId } from "@notemap/core";

import type { RoutingRecordRow } from "#schema/rows";
import type { Statements } from "#sql/statements";

import { toRoutingRecord } from "./mapping";
import { ROUTING_COLUMNS } from "./sql";

export function routingReads(
  db: Statements,
): Pick<PoolReads, "routingRecords" | "routingRecord"> {
  return {
    routingRecords: async (item: ItemId) =>
      db
        .query<RoutingRecordRow, [string]>(
          `SELECT ${ROUTING_COLUMNS} FROM routing_records
           WHERE item_id = ? ORDER BY at, id`,
        )
        .all(item)
        .map(toRoutingRecord),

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
