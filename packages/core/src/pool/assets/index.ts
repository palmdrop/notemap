import * as assets from "./assets";
import type { AssetRefusal, AssetStoreRefusal } from "./assets";
import type { PoolPorts } from "#types/api/ports";
import type {
  Asset,
  AssetMeta,
  AssetOutcome,
  BlobIntegrity,
} from "#types/domain/asset";
import type { AssetId } from "#types/domain/ids";
import type { Result } from "#types/result";

export type { AssetRefusal, AssetStoreRefusal } from "./assets";

export interface AssetsApi {
  /**
   * The id is the uploader's, so a capture naming an asset can be written
   * before its bytes are sent. Everything else an upload is declined for — a
   * size cap, a digest that disagrees — is interface policy and stays the
   * host's.
   */
  store(
    id: AssetId,
    bytes: AsyncIterable<Uint8Array>,
    meta: AssetMeta,
  ): Promise<Result<AssetOutcome, AssetStoreRefusal>>;
  get(id: AssetId): Promise<Asset | undefined>;
  open(
    id: AssetId,
    signal?: AbortSignal,
  ): Promise<Result<AsyncIterable<Uint8Array>, AssetRefusal>>;
  verify(id: AssetId): Promise<BlobIntegrity>;
}

export function assetsApi(ports: PoolPorts): AssetsApi {
  return {
    store: (id, bytes, meta) => assets.store(ports, id, bytes, meta),
    get: (id) => assets.get(ports, id),
    open: (id, signal) => assets.open(ports, id, signal),
    verify: (id) => assets.verify(ports, id),
  };
}
