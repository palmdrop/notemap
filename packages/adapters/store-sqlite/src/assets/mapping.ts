import type { Asset, AssetId, BlobHash } from "@notemap/core";

import type { AssetRow } from "#schema/rows";

export function toAsset(row: Omit<AssetRow, "stored_at">): Asset {
  return {
    id: row.id as AssetId,
    filename: row.filename,
    mime: row.mime,
    blob: row.blob as BlobHash,
    bytes: row.bytes,
    ...(row.width === null || row.height === null
      ? {}
      : { dimensions: { width: row.width, height: row.height } }),
  };
}
