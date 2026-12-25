import type { JsonObject } from "../json";
import type { Agent } from "./agent";
import type { AssetRef } from "./asset";
import type { ArtifactId, EnrichmentName, ItemId, Timestamp } from "./ids";

export type FailureDetail = {
  readonly code: string;
  readonly detail: string;
};

export type Artifact = {
  readonly id: ArtifactId;
  readonly item: ItemId;
  readonly enrichment: EnrichmentName;
  readonly by: Agent;
  readonly createdAt: Timestamp;
  readonly content: JsonObject;
  readonly assets: readonly AssetRef[];
  readonly correctionOf?: ArtifactId;
};
