import type {
  AskedArguments,
  CapabilityName,
  DestinationId,
  RoutingTemplate,
  RoutingTemplateId,
  RoutingTemplateRecord,
  TagName,
} from "@notemap/core";

import type { RoutingTemplateRow } from "#schema/rows";
import { parseJson, toMillis, toTimestamp } from "#sql/values";

export function toRoutingTemplate(row: RoutingTemplateRow): RoutingTemplate {
  return {
    id: row.id as RoutingTemplateId,
    name: row.name,
    destination: row.destination_id as DestinationId,
    capability: row.capability as CapabilityName,
    arguments: parseJson(row.arguments),
    ...(row.asked === null
      ? {}
      : { asked: parseJson(row.asked) as AskedArguments }),
    folder: row.folder,
    ...(row.trigger_tag === null
      ? {}
      : { triggerTag: row.trigger_tag as TagName }),
    ...(row.established_at === null
      ? {}
      : { establishedAt: toTimestamp(row.established_at) }),
    createdAt: toTimestamp(row.created_at),
    modifiedAt: toTimestamp(row.modified_at),
    fired: {
      records: row.fired_records,
      ...(row.fired_last_at === null
        ? {}
        : { lastAt: toTimestamp(row.fired_last_at) }),
    },
  };
}

/** The bound parameters for writing a template, in the order the statements declare. */
export function routingTemplateParams(
  record: RoutingTemplateRecord,
  modifiedAt: number,
): [
  string,
  string,
  string,
  string,
  string,
  RoutingTemplateRow["folder"],
  string | null,
  number | null,
  number,
  number,
  string | null,
] {
  return [
    record.id,
    record.name,
    record.destination,
    record.capability,
    JSON.stringify(record.arguments),
    record.folder,
    record.triggerTag ?? null,
    record.establishedAt === undefined ? null : toMillis(record.establishedAt),
    toMillis(record.createdAt),
    modifiedAt,
    record.asked === undefined ? null : JSON.stringify(record.asked),
  ];
}
