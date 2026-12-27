import type { AssetRefusal, AssetStoreRefusal } from "@notemap/core";

/** Reading an asset. Both are `404`, distinguished by code: a read never rehashes, so drift cannot arise. */
export const ASSET_STATUS = {
  "no-such-asset": 404,
  "blob-missing": 404,
} as const satisfies Record<AssetRefusal["kind"], number>;

/**
 * `409` by the rule: the id is a conflict with something the pool already
 * holds. `503` because the pool did not say no: a client reads a `5xx` as
 * unanswered, and sends the bytes again.
 */
export const ASSET_STORE_STATUS = {
  "asset-id-conflict": 409,
  "blob-reclaimed": 503,
} as const satisfies Record<AssetStoreRefusal["kind"], number>;
