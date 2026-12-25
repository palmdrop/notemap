import type { Asset, AssetId, Dimensions } from "@notemap/core";

import type { PoolWrites, Writing } from "#sql/context";
import { toMillis } from "#sql/values";

export function assetWrites(
  writing: Writing,
): Pick<PoolWrites, "insertAsset" | "measureAsset" | "deleteAssets"> {
  const { db } = writing;

  return {
    insertAsset: async (asset: Asset) => {
      db.query<
        never,
        [
          string,
          string,
          string,
          string,
          number,
          number | null,
          number | null,
          number,
        ]
      >(
        `INSERT INTO assets (id, filename, mime, blob, bytes, width, height, stored_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        asset.id,
        asset.filename,
        asset.mime,
        asset.blob,
        asset.bytes,
        asset.dimensions?.width ?? null,
        asset.dimensions?.height ?? null,
        toMillis(writing.clock.now()),
      );
    },

    measureAsset: async (id: AssetId, dimensions: Dimensions) => {
      db.query<never, [number, number, string]>(
        `UPDATE assets SET width = ?, height = ? WHERE id = ?`,
      ).run(dimensions.width, dimensions.height, id);
    },

    deleteAssets: async (assets: readonly AssetId[]) => {
      const remove = db.query<never, [string]>(
        `DELETE FROM assets WHERE id = ?`,
      );
      for (const asset of assets) remove.run(asset);
    },
  };
}
