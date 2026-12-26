import type {
  Destination,
  DestinationId,
  DestinationKindName,
  DestinationRecord,
} from "@notemap/core";

import type { DestinationRow } from "#schema/rows";
import { parseJson, toMillis, toTimestamp } from "#sql/values";

export function toDestination(row: DestinationRow): Destination {
  return {
    id: row.id as DestinationId,
    name: row.name,
    kind: row.kind as DestinationKindName,
    settings: parseJson(row.settings),
    ...(row.retired_at === null
      ? {}
      : { retiredAt: toTimestamp(row.retired_at) }),
    createdAt: toTimestamp(row.created_at),
    modifiedAt: toTimestamp(row.modified_at),
  };
}

/** The bound parameters for writing a destination, in the order the statements declare. */
export function destinationParams(
  record: DestinationRecord,
  modifiedAt: number,
): [string, string, string, string, number | null, number, number] {
  return [
    record.id,
    record.name,
    record.kind,
    JSON.stringify(record.settings),
    record.retiredAt === undefined ? null : toMillis(record.retiredAt),
    toMillis(record.createdAt),
    modifiedAt,
  ];
}
