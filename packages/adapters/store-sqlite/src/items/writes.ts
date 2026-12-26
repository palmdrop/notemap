import type {
  ArchiveState,
  ItemId,
  ItemRecord,
  Payload,
  Timestamp,
} from "@notemap/core";

import { WORDS } from "#schema/migrations";
import type { Statements } from "#sql/statements";
import { readBack, type PoolWrites, type Writing } from "../writing";
import { toMillis } from "#sql/values";

import { insertTag } from "../tags/writes";
import { ITEM_COLUMNS } from "./clauses";
import { itemParams, sourceWordColumn } from "./mapping";
import { reprocess, touch } from "./upkeep";

function reference(db: Statements, item: string, slot: string, asset: string) {
  db.query(
    `INSERT INTO item_assets (item_id, slot, asset_id) VALUES (?, ?, ?)`,
  ).run(item, slot, asset);
}

/** After the content and its attachments are written, since the words are read from both. */
function refold(db: Statements, item: string): void {
  db.query<never, [string]>(
    `UPDATE items SET words = ${WORDS} WHERE id = ?`,
  ).run(item);
}

export function itemWrites(
  writing: Writing,
): Pick<PoolWrites, "insertItem" | "setArchiveState" | "amendItem"> {
  const { db } = writing;

  return {
    insertItem: async (record: ItemRecord) => {
      db.query(
        `INSERT INTO items (${ITEM_COLUMNS})
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(...itemParams(record, writing.modified()));
      reprocess(db, record.id);

      if (record.revisionOf !== undefined) {
        // Being revised takes the item it came from out of the queue, which a
        // delta read that missed it would leave a client still showing.
        touch(writing, record.revisionOf);
        reprocess(db, record.revisionOf);
      }

      for (const tag of record.tags) insertTag(db, record.id, tag);
      for (const ref of record.payload.assets) {
        reference(db, record.id, ref.slot, ref.asset);
      }
      refold(db, record.id);

      return readBack(
        writing.reads.item(record.id),
        "the item just written could not be read back",
      );
    },

    setArchiveState: async (item: ItemId, state?: ArchiveState) => {
      db.query<never, [number | null, string | null, number, string]>(
        `UPDATE items SET archived_at = ?, archive_reason = ?, modified_at = ?
         WHERE id = ?`,
      ).run(
        state === undefined ? null : toMillis(state.archivedAt),
        state?.reason ?? null,
        writing.modified(),
        item,
      );
      reprocess(db, item);
      return readBack(
        writing.reads.item(item),
        `no item ${item} to set the archive state of`,
      );
    },

    amendItem: async (
      item: ItemId,
      payload: Payload,
      at: Timestamp,
      sourceWord: Payload | undefined,
    ) => {
      db.query<
        never,
        [string, string, string, number, number, string | null, string]
      >(
        `UPDATE items
         SET payload_type = ?, payload_content = ?, payload_metadata = ?,
             content_updated_at = ?, modified_at = ?, source_word = ?
         WHERE id = ?`,
      ).run(
        payload.type,
        JSON.stringify(payload.content),
        JSON.stringify(payload.metadata),
        toMillis(at),
        writing.modified(),
        sourceWordColumn(sourceWord),
        item,
      );

      // An amendment may drop a slot as readily as add one.
      db.query<never, [string]>(
        `DELETE FROM item_assets WHERE item_id = ?`,
      ).run(item);
      for (const ref of payload.assets)
        reference(db, item, ref.slot, ref.asset);
      refold(db, item);

      return readBack(writing.reads.item(item), `no item ${item} to amend`);
    },
  };
}
