import type { Item, ItemId } from "@notemap/core";

import type { Statements, Writing } from "#sql/context";

import { STANDS } from "../routing/sql";
import { ARCHIVED, REVISED, ROUTED } from "./clauses";

/**
 * Worked out from scratch rather than moved, so a decision taken back moves
 * the key back, and the item into the queue, as surely as one made moves
 * them on.
 */
const REPROCESS = `
  UPDATE items AS item SET processed_at = MAX(
    created_at,
    COALESCE(archived_at, created_at),
    COALESCE((SELECT MAX(record.at) FROM routing_records AS record
              WHERE record.item_id = item.id AND record.${STANDS}),
             created_at),
    COALESCE((SELECT MAX(revision.created_at) FROM items AS revision
              WHERE revision.revision_of = item.id), created_at)
  ),
  processed = (${ARCHIVED} OR ${ROUTED} OR ${REVISED})
  WHERE id = ?
`;

export function reprocess(db: Statements, item: string): void {
  db.query<never, [string]>(REPROCESS).run(item);
}

/** A change to the item a delta read has to carry, though no column of its own moved. */
export function touch(writing: Writing, item: string): void {
  writing.db
    .query<never, [number, string]>(
      `UPDATE items SET modified_at = ? WHERE id = ?`,
    )
    .run(writing.modified(), item);
}

/** The row a write left, which has to be there. */
export async function readBack(
  writing: Writing,
  item: ItemId,
  what: string,
): Promise<Item> {
  const stored = await writing.reads.item(item);
  if (stored === undefined) throw new Error(`no item ${item} to ${what}`);
  return stored;
}
