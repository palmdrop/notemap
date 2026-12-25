import type { Item } from "@notemap/core";
import { placeholders, type Bindable } from "@notemap/sqlite";

import type {
  ItemAssetJoinRow,
  ItemRoutingRow,
  ItemRow,
  ItemTagRow,
} from "#schema/rows";
import type { Statements } from "#sql/context";

import { STANDS } from "../routing/sql";
import { toItem, toRoutingSummary } from "./mapping";

function grouped<T>(rows: readonly T[], key: (row: T) => string) {
  const byKey = new Map<string, T[]>();
  for (const row of rows) {
    const existing = byKey.get(key(row));
    if (existing) existing.push(row);
    else byKey.set(key(row), [row]);
  }
  return byKey;
}

/** Each item whole, in four reads however many items there are. */
export function hydrate(db: Statements, rows: readonly ItemRow[]): Item[] {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const slots = placeholders(ids.length);

  const tagRows = db
    .query<ItemTagRow, Bindable[]>(
      `SELECT item_id, name, by_kind, by_ref, added_at FROM item_tags
       WHERE item_id IN (${slots}) ORDER BY name`,
    )
    .all(...ids);
  const assetRows = db
    .query<ItemAssetJoinRow, Bindable[]>(
      `SELECT reference.item_id, reference.slot, reference.asset_id,
              asset.filename, asset.mime, asset.blob, asset.bytes,
              asset.width, asset.height
       FROM item_assets AS reference
       JOIN assets AS asset ON asset.id = reference.asset_id
       WHERE reference.item_id IN (${slots}) ORDER BY reference.slot`,
    )
    .all(...ids);
  const revisionRows = db
    .query<{ id: string; revision_of: string }, Bindable[]>(
      `SELECT id, revision_of FROM items WHERE revision_of IN (${slots})
       ORDER BY created_at, id`,
    )
    .all(...ids);
  const routingRows = db
    .query<ItemRoutingRow, Bindable[]>(
      `SELECT item_id, target_kind, destination, state, template_id FROM routing_records
       WHERE item_id IN (${slots}) AND ${STANDS} ORDER BY at, id`,
    )
    .all(...ids);

  const byItem = (row: { item_id: string }) => row.item_id;
  const tags = grouped(tagRows, byItem);
  const assets = grouped(assetRows, byItem);
  const routing = grouped(routingRows, byItem);
  const revisedInto = grouped(revisionRows, (row) => row.revision_of);

  return rows.map((row) =>
    toItem(
      row,
      tags.get(row.id) ?? [],
      assets.get(row.id) ?? [],
      (revisedInto.get(row.id) ?? []).map((revision) => revision.id),
      toRoutingSummary(routing.get(row.id) ?? []),
    ),
  );
}
