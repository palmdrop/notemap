import type {
  AssetId,
  AssetsHeld,
  BlobHash,
  PoolReads,
  Timestamp,
} from "@notemap/core";

import type { AssetRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import { toMillis } from "#sql/values";

import { toAsset } from "./mapping";

const ASSET_COLUMNS = `id, filename, mime, blob, bytes, width, height, stored_at`;

type AssetReads = Pick<
  PoolReads,
  "asset" | "unreferencedAssets" | "blobNamed" | "assetsHeld"
>;

export function assetReads(db: Statements): AssetReads {
  return {
    asset: async (id: AssetId) => {
      const row = db
        .query<AssetRow, [string]>(
          `SELECT ${ASSET_COLUMNS} FROM assets WHERE id = ?`,
        )
        .get(id);
      return row === undefined ? undefined : toAsset(row);
    },

    /**
     * The sweep's subject: stored long enough ago that "just uploaded" is not
     * mistaken for "abandoned", and named by no item at all — not by an item
     * that has gone, which is purge's, but by none that ever arrived.
     */
    unreferencedAssets: async (olderThan: Timestamp, limit: number) =>
      db
        .query<{ id: string }, [number, number]>(
          `SELECT id FROM assets
           WHERE stored_at < ?
             AND NOT EXISTS (SELECT 1 FROM item_assets WHERE asset_id = assets.id)
           ORDER BY stored_at, id
           LIMIT ?`,
        )
        .all(toMillis(olderThan), limit)
        .map((row) => row.id as AssetId),

    blobNamed: async (blob: BlobHash) =>
      db
        .query<{ blob: string }, [string]>(
          `SELECT blob FROM assets WHERE blob = ? LIMIT 1`,
        )
        .get(blob) !== undefined ||
      db
        .query<{ output_blob: string }, [string]>(
          `SELECT output_blob FROM routing_records WHERE output_blob = ? LIMIT 1`,
        )
        .get(blob) !== undefined,

    // `saved` is the registry against itself: the sum over every asset less the
    // sum over the blobs they name, each counted once. It is not the blob
    // store's total — that also holds the outputs routing records name, which
    // no asset ever does.
    assetsHeld: async (): Promise<AssetsHeld> =>
      db
        .query<AssetsHeld, []>(
          `SELECT COUNT(*) AS count,
                  COALESCE(SUM(bytes), 0) AS bytes,
                  COALESCE(SUM(bytes), 0) - COALESCE((
                    SELECT SUM(once) FROM (
                      SELECT MAX(bytes) AS once FROM assets GROUP BY blob
                    )
                  ), 0) AS saved
           FROM assets`,
        )
        .get() ?? { count: 0, bytes: 0, saved: 0 },
  };
}
