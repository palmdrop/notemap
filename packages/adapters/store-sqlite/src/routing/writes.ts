import type {
  BatchId,
  DeliveryLanding,
  RoutingRecord,
  RoutingRecordId,
  Timestamp,
} from "@notemap/core";

import type { PoolWrites, Writing } from "../writing";
import { toMillis } from "#sql/values";

import { reprocess, touch } from "../items/upkeep";
import { placeParams, routingRecordParams } from "./mapping";
import { ROUTING_COLUMNS } from "./sql";

type RoutingWrites = Pick<
  PoolWrites,
  | "insertRoutingRecord"
  | "resolveRoutingRecord"
  | "removeRoutingRecord"
  | "setRoutingRecordWithdrawn"
  | "amendManualMark"
>;

export function routingWrites(writing: Writing): RoutingWrites {
  const { db } = writing;

  /** Read before a removal, so the item can still be touched after the record goes. */
  const itemOf = (record: RoutingRecordId): string | undefined =>
    db
      .query<{ item_id: string }, [string]>(
        `SELECT item_id FROM routing_records WHERE id = ?`,
      )
      .get(record)?.item_id;

  return {
    insertRoutingRecord: async (record: RoutingRecord, batch?: BatchId) => {
      db.query<never, ReturnType<typeof routingRecordParams>>(
        `INSERT INTO routing_records (${ROUTING_COLUMNS})
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(...routingRecordParams(record, batch));
      touch(writing, record.item);
      reprocess(db, record.item);
    },

    resolveRoutingRecord: async (
      record: RoutingRecordId,
      landing: DeliveryLanding,
    ) => {
      const item = itemOf(record);
      if (item === undefined) {
        throw new Error(`no routing record ${record} to resolve`);
      }

      const output = landing.output;
      db.query<
        never,
        [
          string | null,
          string | null,
          string | null,
          string | null,
          string | null,
          string | null,
          string,
        ]
      >(
        `UPDATE routing_records
         SET state = 'delivered', pointer = ?, pointers = ?, url = ?,
             output_blob = ?, output_mime = ?, output_note = ?
         WHERE id = ?`,
      ).run(
        landing.pointer ?? null,
        landing.pointers === undefined
          ? null
          : JSON.stringify(landing.pointers),
        landing.url ?? null,
        output?.content?.blob ?? null,
        output?.content?.mediaType ?? null,
        output?.note ?? null,
        record,
      );
      touch(writing, item);
    },

    removeRoutingRecord: async (record: RoutingRecordId) => {
      const item = itemOf(record);
      if (item === undefined) return;

      db.query<never, [string]>(`DELETE FROM routing_records WHERE id = ?`).run(
        record,
      );
      touch(writing, item);
      reprocess(db, item);
    },

    amendManualMark: async (record, target) => {
      const held = db
        .query<{ item_id: string; target_kind: string }, [string]>(
          `SELECT item_id, target_kind FROM routing_records WHERE id = ?`,
        )
        .get(record);
      if (held === undefined) {
        throw new Error(`no routing record ${record} to amend`);
      }
      if (held.target_kind !== "user") {
        throw new Error(`routing record ${record} is not a Manual mark`);
      }

      db.query<never, [string | null, string | null, string | null, string]>(
        `UPDATE routing_records
         SET place_destination = ?, place_words = ?, note = ?
         WHERE id = ?`,
      ).run(...placeParams(target), target.note ?? null, record);
      touch(writing, held.item_id);
    },

    setRoutingRecordWithdrawn: async (
      record: RoutingRecordId,
      at: Timestamp | undefined,
    ) => {
      const item = itemOf(record);
      if (item === undefined) {
        throw new Error(`no routing record ${record} to withdraw`);
      }

      db.query<never, [number | null, string]>(
        `UPDATE routing_records SET withdrawn_at = ? WHERE id = ?`,
      ).run(at === undefined ? null : toMillis(at), record);
      touch(writing, item);
      reprocess(db, item);
    },
  };
}
