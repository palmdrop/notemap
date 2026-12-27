import type {
  Agent,
  JsonObject,
  ProviderName,
  SourceId,
  TagAgent,
  Timestamp,
} from "@notemap/core";

import type { AgentColumns } from "#schema/rows";

export function toMillis(value: Timestamp): number {
  const millis = Date.parse(value);
  if (Number.isNaN(millis)) {
    throw new TypeError(`not a parseable timestamp: ${value}`);
  }
  return millis;
}

/** The canonical spelling, whatever the source wrote: a timestamp round-trips instant for instant, not byte for byte. */
export function toTimestamp(millis: number): Timestamp {
  return new Date(millis).toISOString() as Timestamp;
}

export function agentColumns(
  agent: Agent,
): [AgentColumns["by_kind"], string | null] {
  switch (agent.kind) {
    case "notemap":
      return ["notemap", null];
    case "person":
      return ["person", null];
    case "provider":
      return ["provider", agent.provider];
    case "source":
      return ["source", agent.source];
  }
}

export function toAgent(row: AgentColumns): Agent {
  const { by_kind, by_ref } = row;
  return by_kind === "notemap"
    ? { kind: "notemap" }
    : toTagAgent({ by_kind, by_ref });
}

export function toTagAgent(row: AgentColumns<TagAgent["kind"]>): TagAgent {
  switch (row.by_kind) {
    case "person":
      return { kind: "person" };
    case "provider":
      return { kind: "provider", provider: row.by_ref as ProviderName };
    case "source":
      return { kind: "source", source: row.by_ref as SourceId };
  }
}

export function parseJson(value: string): JsonObject {
  return JSON.parse(value) as JsonObject;
}
