import type { FeedKey, ItemState } from "@notemap/core";

import { STANDS } from "../routing/sql";

export const ITEM_COLUMNS = `
  id, source_id, source_item_id, payload_type, payload_content,
  payload_metadata, created_at, utc_offset, content_updated_at, modified_at,
  revision_of, archived_at, archive_reason, continues, source_word,
  processed_at
`;

/** What every surface orders on: capture time, and the id only to break a tie. */
export const CAPTURE_KEY = `created_at`;

/** What the feed may be read by instead. */
const PROCESSED_KEY = `processed_at`;

export function keyColumn(by: FeedKey): string {
  return by === "processed" ? PROCESSED_KEY : CAPTURE_KEY;
}

export const REVISED = `EXISTS (
  SELECT 1 FROM items AS revision WHERE revision.revision_of = item.id
)`;

export const ROUTED = `EXISTS (
  SELECT 1 FROM routing_records AS routed
  WHERE routed.item_id = item.id AND routed.${STANDS}
)`;

export const ARCHIVED = `item.archived_at IS NOT NULL`;

/** Held by `reprocess`, so the queue reads one column rather than three tables. */
export const QUEUED = `item.processed = 0`;

export const STATE_CLAUSES: Record<ItemState, string> = {
  unprocessed: `(${QUEUED})`,
  routed: ROUTED,
  archived: ARCHIVED,
  revised: REVISED,
};
