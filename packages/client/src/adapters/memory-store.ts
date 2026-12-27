import type {
  AssetId,
  Destination,
  DestinationKind,
  PoolSetting,
  RoutingTemplate,
  Item,
  ItemId,
  PoolIdentity,
  TagUse,
} from "#api/types";
import {
  attemptable,
  type OperationId,
  type PendingOperation,
} from "#outbox/operations";
import type { ClientStore } from "#ports/store";
import { localUrls } from "./local-urls";

export type MemoryStoreOptions = {
  /** The clock a write time is read off, for a test that drives one. */
  readonly now?: () => string;
};

export function createMemoryStore(
  options: MemoryStoreOptions = {},
): ClientStore {
  const now = options.now ?? (() => new Date().toISOString());
  const operations = new Map<OperationId, PendingOperation>();
  const items = new Map<ItemId, Item>();
  const blobs = new Map<
    AssetId,
    { readonly file: File; readonly at: string }
  >();
  const urls = localUrls();

  let tags: readonly TagUse[] = [];
  let destinations: readonly Destination[] = [];
  let templates: readonly RoutingTemplate[] = [];
  let poolSettings: readonly PoolSetting[] | undefined;
  let destinationKinds: readonly DestinationKind[] | undefined;
  let pool: PoolIdentity | undefined;

  return {
    readOutbox: async () => [...operations.values()],

    async writeOperation(operation) {
      operations.set(operation.id, operation);
    },

    async removeOperation(id) {
      operations.delete(id);
    },

    async leaseOperation(id, now, until) {
      const held = operations.get(id);
      if (held === undefined || !attemptable(held, now)) return undefined;

      const leased: PendingOperation = { ...held, state: "sending", until };
      operations.set(id, leased);
      return leased;
    },

    readItems: async () => [...items.values()],

    async writeItems(written) {
      for (const item of written) items.set(item.id, item);
    },

    async removeItems(ids) {
      for (const id of ids) items.delete(id);
    },

    readTags: async () => tags,

    async writeTags(written) {
      tags = written;
    },

    readDestinations: async () => destinations,
    readTemplates: async () => templates,
    async writeTemplates(written) {
      templates = written;
    },

    async writeDestinations(written) {
      destinations = written;
    },

    readPoolSettings: async () => poolSettings,

    async writePoolSettings(written) {
      poolSettings = written;
    },

    readDestinationKinds: async () => destinationKinds,

    async writeDestinationKinds(written) {
      destinationKinds = written;
    },

    readPoolIdentity: async () => pool,

    async writePoolIdentity(identity) {
      pool = identity;
    },

    readBlob: async (asset) => blobs.get(asset)?.file,

    async writeBlob(asset, blob) {
      urls.release(asset);
      blobs.set(asset, { file: blob, at: now() });
    },

    async removeBlob(asset) {
      urls.release(asset);
      blobs.delete(asset);
    },

    blobs: async () =>
      [...blobs].map(([asset, held]) => ({ asset, at: held.at })),

    blobUrl: async (asset) => urls.of(asset, blobs.get(asset)?.file),
  };
}
