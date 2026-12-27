import type {
  Asset,
  AssetId,
  AssetRef,
  DestinationId,
  Item,
  ItemId,
  ItemRecord,
  Payload,
  PayloadTypeName,
  RoutedTo,
  RoutingSummary,
  RoutingTemplateId,
  SourceId,
  TagName,
} from "@notemap/core";

import type {
  ItemAssetJoinRow,
  ItemRoutingRow,
  ItemRow,
  ItemTagRow,
} from "#schema/rows";
import { parseJson, toMillis, toTagAgent, toTimestamp } from "#sql/values";

import { toAsset } from "../assets/mapping";

export function toRoutingSummary(
  rows: readonly ItemRoutingRow[],
): RoutingSummary | undefined {
  if (rows.length === 0) return undefined;

  const to = new Map<string, RoutedTo>();
  for (const row of rows) {
    const went: RoutedTo =
      row.target_kind === "destination"
        ? { kind: "destination", destination: row.destination as DestinationId }
        : row.place_destination === null
          ? { kind: "user" }
          : {
              kind: "user",
              destination: row.place_destination as DestinationId,
            };
    const key =
      went.kind === "destination"
        ? went.destination
        : `user:${went.destination ?? ""}`;
    if (!to.has(key)) to.set(key, went);
  }

  const templates = new Set<RoutingTemplateId>();
  for (const row of rows) {
    if (row.template_id !== null) {
      templates.add(row.template_id as RoutingTemplateId);
    }
  }

  return {
    records: rows.length,
    pending: rows.filter((row) => row.state === "pending").length,
    to: [...to.values()],
    templates: [...templates],
  };
}

export function toItem(
  row: ItemRow,
  tagRows: readonly ItemTagRow[],
  assetRows: readonly ItemAssetJoinRow[],
  revisedInto: readonly string[],
  routing: RoutingSummary | undefined,
): Item {
  const assets: AssetRef[] = assetRows.map((asset) => ({
    slot: asset.slot,
    asset: asset.asset_id as AssetId,
  }));
  const resolved: Asset[] = assetRows.map((asset) =>
    toAsset({ ...asset, id: asset.asset_id }),
  );

  return {
    id: row.id as ItemId,
    source: row.source_id as SourceId,
    sourceItemId: row.source_item_id,
    payload: {
      type: row.payload_type as PayloadTypeName,
      content: parseJson(row.payload_content),
      metadata: parseJson(row.payload_metadata),
      assets,
    },
    tags: tagRows.map((tag) => ({
      name: tag.name as TagName,
      by: toTagAgent(tag),
      addedAt: toTimestamp(tag.added_at),
    })),
    createdAt: toTimestamp(row.created_at),
    ...(row.utc_offset === null ? {} : { utcOffset: row.utc_offset }),
    ...(row.content_updated_at === null
      ? {}
      : { contentUpdatedAt: toTimestamp(row.content_updated_at) }),
    ...(row.revision_of === null
      ? {}
      : { revisionOf: row.revision_of as ItemId }),
    ...(row.continues === null ? {} : { continues: row.continues as ItemId }),
    ...(row.source_word === null
      ? {}
      : { sourceWord: toSourceWord(row.source_word) }),
    ...(row.archived_at === null
      ? {}
      : {
          archived: {
            archivedAt: toTimestamp(row.archived_at),
            ...(row.archive_reason === null
              ? {}
              : { reason: row.archive_reason }),
          },
        }),
    modifiedAt: toTimestamp(row.modified_at),
    processedAt: toTimestamp(row.processed_at),
    revisedInto: revisedInto as readonly ItemId[],
    ...(routing === undefined ? {} : { routing }),
    ...(resolved.length === 0 ? {} : { assets: resolved }),
  };
}

/** The bound parameters for inserting an item, in the order the statement declares. */
export function itemParams(
  record: ItemRecord,
  modifiedAt: number,
): [
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  number | null,
  number | null,
  number,
  string | null,
  number | null,
  string | null,
  string | null,
  string | null,
  number,
] {
  return [
    record.id,
    record.source,
    record.sourceItemId,
    record.payload.type,
    JSON.stringify(record.payload.content),
    JSON.stringify(record.payload.metadata),
    toMillis(record.createdAt),
    record.utcOffset ?? null,
    record.contentUpdatedAt === undefined
      ? null
      : toMillis(record.contentUpdatedAt),
    modifiedAt,
    record.revisionOf ?? null,
    record.archived === undefined ? null : toMillis(record.archived.archivedAt),
    record.archived?.reason ?? null,
    record.continues ?? null,
    sourceWordColumn(record.sourceWord),
    // Where it stands until the store works it out in the same transaction.
    toMillis(record.createdAt),
  ];
}

export function sourceWordColumn(word: Payload | undefined): string | null {
  return word === undefined ? null : JSON.stringify(word);
}

function toSourceWord(column: string): Payload {
  return JSON.parse(column) as Payload;
}
