import type {
  Artifact,
  ArtifactId,
  Asset,
  AssetId,
  AssetRef,
  CapabilityName,
  DeliveredAsset,
  Delivery,
  Destination,
  DestinationId,
  EnrichmentName,
  ItemId,
  JsonObject,
  PayloadTypeName,
  SourceId,
  TagName,
  Timestamp,
} from "@notemap/core";

import type { CredentialResolver } from "../credentials";
import { KARAKEEP } from "../settings";
import type { KarakeepServer } from "./karakeep-server";

export const NOTE = "note" as PayloadTypeName;
export const SCRATCHPAD = "scratchpad" as SourceId;
export const KEEP = "keep" as DestinationId;
export const ACCOUNT = "karakeep";

export function at(value: string): Timestamp {
  return value as Timestamp;
}

export function destinationRow(
  settings: { account?: string } = {},
): Destination {
  return {
    id: KEEP,
    name: "Keep",
    kind: KARAKEEP,
    settings: { account: settings.account ?? ACCOUNT },
    createdAt: at("2026-12-09T09:00:00.000Z"),
    modifiedAt: at("2026-12-09T09:00:00.000Z"),
  };
}

/** The host half, as `ports.ts` supplies it, over a server standing in for Karakeep. */
export function resolverFor(server: KarakeepServer): CredentialResolver {
  return (account) =>
    account === ACCOUNT
      ? Promise.resolve({ key: server.key, baseUrl: server.url })
      : Promise.reject(new Error(`no karakeep account named ${account}`));
}

/** An asset whose bytes are held in memory. */
export function deliveredAsset(
  slot: string,
  filename: string,
  mime: string,
  content = `bytes of ${filename}`,
): DeliveredAsset {
  const bytes = new TextEncoder().encode(content);
  const asset: Asset = {
    id: `asset-${filename}` as AssetId,
    filename,
    mime,
    blob: "0".repeat(64) as Asset["blob"],
    bytes: bytes.byteLength,
  };

  return {
    slot,
    asset,
    open: () =>
      Promise.resolve(
        (async function* () {
          yield bytes;
        })(),
      ),
  };
}

type DeliveryOverrides = {
  readonly capability?: string;
  readonly arguments?: JsonObject;
  readonly text?: string;
  readonly tags?: readonly string[];
  readonly assets?: readonly DeliveredAsset[];
  readonly artifacts?: number;
};

export function delivery(overrides: DeliveryOverrides = {}): Delivery {
  const createdAt = at("2026-12-09T14:23:05.000Z");
  const attached = overrides.assets ?? [];

  return {
    item: "item-1" as ItemId,
    destination: KEEP,
    capability: (overrides.capability ?? "create") as CapabilityName,
    arguments: overrides.arguments ?? {},
    source: SCRATCHPAD,
    payload: {
      type: NOTE,
      content: { text: overrides.text ?? "a thought" },
      metadata: {},
      assets: attached.map((each): AssetRef => ({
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
    artifacts: Array.from(
      { length: overrides.artifacts ?? 0 },
      (_, index): Artifact => ({
        id: `artifact-${String(index)}` as ArtifactId,
        item: "item-1" as ItemId,
        enrichment: "summary" as EnrichmentName,
        by: { kind: "notemap" },
        createdAt,
        content: {},
        assets: [],
      }),
    ),
    assets: attached,
    attempt: 1,
  };
}
