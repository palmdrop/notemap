import type {
  Asset,
  AssetId,
  CapabilityName,
  Delivery,
  DeliveredAsset,
  DestinationId,
  ItemId,
  JsonObject,
  PayloadTypeName,
  SourceId,
  TagName,
  Timestamp,
} from "@notemap/core";

export const TEXT = "text" as PayloadTypeName;
export const IMAGE = "image" as PayloadTypeName;
export const SCRATCHPAD = "scratchpad" as SourceId;
export const VAULT = "vault" as DestinationId;

export function at(value: string): Timestamp {
  return value as Timestamp;
}

export function bytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

/**
 * An asset whose bytes are held in memory, and which counts its own opens. The
 * blob stands for a digest of the content in the pool, so tests that care what
 * an asset ends up called say which one they mean rather than sharing one.
 */
export function deliveredAsset(
  slot: string,
  filename: string,
  content: Uint8Array,
  blob = "0".repeat(64),
): DeliveredAsset & { opens: () => number } {
  let opens = 0;
  const asset: Asset = {
    id: `asset-${filename}` as AssetId,
    filename,
    mime: "application/octet-stream",
    blob: blob as Asset["blob"],
    bytes: content.byteLength,
  };

  return {
    slot,
    asset,
    open: async () => {
      opens += 1;
      return (async function* () {
        yield content;
      })();
    },
    opens: () => opens,
  };
}

export type DeliveryOverrides = {
  /** From 1; past it, the destination may already hold this delivery's own earlier write. */
  readonly attempt?: number;
  readonly capability?: string;
  readonly arguments?: JsonObject;
  readonly type?: PayloadTypeName;
  readonly content?: JsonObject;
  readonly tags?: readonly string[];
  readonly assets?: readonly DeliveredAsset[];
  /** Assets the payload itself references, as a person's attachments are. */
  readonly attached?: readonly DeliveredAsset[];
  readonly createdAt?: string;
  readonly item?: string;
};

export function delivery(overrides: DeliveryOverrides = {}): Delivery {
  const createdAt = at(overrides.createdAt ?? "2026-08-11T14:23:05.000Z");

  return {
    item: (overrides.item ?? "item-1") as ItemId,
    destination: VAULT,
    capability: (overrides.capability ?? "create") as CapabilityName,
    arguments: overrides.arguments ?? { directory: "inbox" },
    source: SCRATCHPAD,
    payload: {
      type: overrides.type ?? TEXT,
      content: overrides.content ?? { text: "a thought" },
      metadata: {},
      assets: (overrides.attached ?? []).map((each) => ({
        slot: each.slot,
        asset: each.asset.id,
      })),
    },
    tags: (overrides.tags ?? []).map((name) => ({
      name: name as TagName,
      by: { kind: "source", source: SCRATCHPAD },
      addedAt: createdAt,
    })),
    createdAt,
    artifacts: [],
    assets: [...(overrides.attached ?? []), ...(overrides.assets ?? [])],
    attempt: overrides.attempt ?? 1,
  };
}
