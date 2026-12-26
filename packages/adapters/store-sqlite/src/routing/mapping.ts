import type {
  BatchId,
  BlobHash,
  CapabilityName,
  DestinationId,
  ItemId,
  JsonObject,
  RoutingRecord,
  RoutingRecordId,
  RoutingTarget,
  RoutingTemplateId,
  StoredOutput,
} from "@notemap/core";

import type { RoutingRecordRow } from "#schema/rows";
import { parseJson, toMillis, toTimestamp } from "#sql/values";

export function toRoutingRecord(row: RoutingRecordRow): RoutingRecord {
  return {
    id: row.id as RoutingRecordId,
    item: row.item_id as ItemId,
    target: toRoutingTarget(row),
    state: row.state,
    at: toTimestamp(row.at),
    ...(row.template_id === null
      ? {}
      : {
          applied: {
            template: row.template_id as RoutingTemplateId,
            firedByTag: row.fired_by_tag === 1,
            ...(row.batch === null ? {} : { batch: row.batch as BatchId }),
          },
        }),
    ...(row.pointer === null ? {} : { pointer: row.pointer }),
    ...(row.pointers === null
      ? {}
      : { pointers: JSON.parse(row.pointers) as string[] }),
    ...(row.url === null ? {} : { url: row.url }),
    ...toOutput(row),
    ...(row.withdrawn_at === null
      ? {}
      : { withdrawnAt: toTimestamp(row.withdrawn_at) }),
  };
}

/** The pairing of blob and media type is the schema's; a record with neither and no note has no output. */
function toOutput(row: RoutingRecordRow): { output?: StoredOutput } {
  const content =
    row.output_blob === null || row.output_mime === null
      ? undefined
      : { blob: row.output_blob as BlobHash, mediaType: row.output_mime };

  if (content === undefined && row.output_note === null) return {};

  return {
    output: {
      ...(content === undefined ? {} : { content }),
      ...(row.output_note === null ? {} : { note: row.output_note }),
    },
  };
}

type UserTarget = Extract<RoutingTarget, { kind: "user" }>;

function toPlace(row: RoutingRecordRow): Pick<UserTarget, "place"> {
  if (row.place_destination !== null) {
    return { place: { destination: row.place_destination as DestinationId } };
  }
  return row.place_words === null ? {} : { place: { words: row.place_words } };
}

/** A Manual mark's place as its two columns, a destination's and the words'. */
export function placeParams(
  target: UserTarget,
): [string | null, string | null] {
  const place = target.place;
  if (place === undefined) return [null, null];
  return "destination" in place
    ? [place.destination, null]
    : [null, place.words];
}

function toRoutingTarget(row: RoutingRecordRow): RoutingTarget {
  if (row.target_kind === "user") {
    return {
      kind: "user",
      ...toPlace(row),
      ...(row.note === null ? {} : { note: row.note }),
    };
  }

  return {
    kind: "destination",
    destination: row.destination as DestinationId,
    capability: row.capability as CapabilityName,
    arguments: parseJson(row.arguments ?? "{}"),
    ...(row.content === null
      ? {}
      : { content: parseJson(row.content) as JsonObject }),
  };
}

/** The bound parameters for inserting a routing record, in the order the statement declares. */
export function routingRecordParams(
  record: RoutingRecord,
  batch?: BatchId,
): [
  string,
  string,
  RoutingRecordRow["target_kind"],
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  RoutingRecordRow["state"],
  number,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
  number | null,
  string | null,
  number | null,
  string | null,
  string | null,
  string | null,
] {
  const target = record.target;
  const output = record.output;
  const [placeDestination, placeWords] =
    target.kind === "user" ? placeParams(target) : [null, null];

  return [
    record.id,
    record.item,
    target.kind,
    target.kind === "destination" ? target.destination : null,
    target.kind === "destination" ? target.capability : null,
    target.kind === "user" ? (target.note ?? null) : null,
    target.kind === "destination" ? JSON.stringify(target.arguments) : null,
    target.kind === "destination" && target.content !== undefined
      ? JSON.stringify(target.content)
      : null,
    record.state,
    toMillis(record.at),
    record.pointer ?? null,
    record.url ?? null,
    output?.content?.blob ?? null,
    output?.content?.mediaType ?? null,
    output?.note ?? null,
    record.applied?.template ?? null,
    record.applied === undefined ? null : record.applied.firedByTag ? 1 : 0,
    record.pointers === undefined ? null : JSON.stringify(record.pointers),
    record.withdrawnAt === undefined ? null : toMillis(record.withdrawnAt),
    record.applied?.batch ?? batch ?? null,
    placeDestination,
    placeWords,
  ];
}
