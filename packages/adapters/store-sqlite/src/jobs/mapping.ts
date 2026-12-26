import type {
  DestinationId,
  EnrichmentName,
  ItemId,
  Job,
  JobId,
  JobSubject,
  PoolSettingName,
  RoutingRecordId,
  RoutingTemplateId,
} from "@notemap/core";

import type { JobRow } from "#schema/rows";
import { toTimestamp } from "#sql/values";

export const JOB_COLUMNS = `
  id, kind, subject_kind, subject_id, subject_item, enrichment, attempt,
  enqueued_at, next_attempt_at, lease_id, lease_expires_at, abandoned_at,
  last_failure_code, last_failure_detail
`;

export function toJobSubject(
  row: Pick<JobRow, "subject_kind" | "subject_id">,
): JobSubject {
  switch (row.subject_kind) {
    case "item":
      return { kind: "item", item: row.subject_id as ItemId };
    case "routing-record":
      return {
        kind: "routing-record",
        record: row.subject_id as RoutingRecordId,
      };
    case "template":
      return {
        kind: "template",
        template: row.subject_id as RoutingTemplateId,
      };
    case "destination":
      return {
        kind: "destination",
        destination: row.subject_id as DestinationId,
      };
    case "pool-setting":
      return {
        kind: "pool-setting",
        setting: row.subject_id as PoolSettingName,
      };
  }
}

/** The pair a subject is stored as, in the order every statement binds them. */
export function subjectColumns(
  subject: JobSubject,
): [JobRow["subject_kind"], string] {
  switch (subject.kind) {
    case "item":
      return ["item", subject.item];
    case "routing-record":
      return ["routing-record", subject.record];
    case "template":
      return ["template", subject.template];
    case "destination":
      return ["destination", subject.destination];
    case "pool-setting":
      return ["pool-setting", subject.setting];
  }
}

export function toJob(row: JobRow): Job {
  return {
    id: row.id as JobId,
    kind: row.kind,
    subject: toJobSubject(row),
    ...(row.enrichment === null
      ? {}
      : { enrichment: row.enrichment as EnrichmentName }),
    attempt: row.attempt,
    enqueuedAt: toTimestamp(row.enqueued_at),
  };
}
