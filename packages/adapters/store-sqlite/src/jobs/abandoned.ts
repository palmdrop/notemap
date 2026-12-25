import type {
  AbandonedPosition,
  AbandonedWork,
  EnrichmentName,
  ItemId,
  JobKind,
  Page,
  Timestamp,
  WorkQueue,
} from "@notemap/core";
import { placeholders, type Bindable } from "@notemap/sqlite";

import type { JobRow } from "#schema/rows";
import type { Statements } from "#sql/context";
import { paged } from "#sql/paging";
import { toMillis, toTimestamp } from "#sql/values";

import { JOB_COLUMNS, subjectColumns, toJobSubject } from "./mapping";

/**
 * The tuple identifying one abandoned row, compared whole. `enrichment` is null
 * for everything but enrichment work, and a null would make every comparison
 * against it null, so it collapses to the empty string on both sides.
 */
const ABANDONED_KEY = `(abandoned_at, subject_kind, subject_id, kind, COALESCE(enrichment, ''))`;
const ABANDONED_KEYSET = `${ABANDONED_KEY} > (?, ?, ?, ?, ?)`;
const ABANDONED_ORDER = `abandoned_at ASC, subject_kind ASC, subject_id ASC, kind ASC, COALESCE(enrichment, '') ASC`;

function toAbandonedWork(row: JobRow): AbandonedWork {
  if (row.abandoned_at === null || row.last_failure_code === null) {
    throw new Error(`job ${row.id} is abandoned with nothing saying why`);
  }

  return {
    subject: toJobSubject(row),
    ...(row.subject_item === null ? {} : { item: row.subject_item as ItemId }),
    kind: row.kind,
    ...(row.enrichment === null
      ? {}
      : { enrichment: row.enrichment as EnrichmentName }),
    attempts: row.attempt,
    lastFailure: {
      code: row.last_failure_code,
      detail: row.last_failure_detail ?? "",
    },
    abandonedAt: toTimestamp(row.abandoned_at),
  };
}

/** Run on the reader's connection, so neither sees what a transaction may still roll back. */
export function workReads(
  db: Statements,
): Pick<WorkQueue, "abandonedWork" | "nextDue"> {
  return {
    abandonedWork: async (page: Page<AbandonedPosition>) =>
      paged(
        page,
        (after, limit) => {
          const params: Bindable[] = [
            ...(after === undefined
              ? []
              : [
                  toMillis(after.at),
                  ...subjectColumns(after.subject),
                  after.kind,
                  after.enrichment ?? "",
                ]),
            limit,
          ];
          return db
            .query<JobRow, Bindable[]>(
              `SELECT ${JOB_COLUMNS} FROM jobs
               WHERE abandoned_at IS NOT NULL
                 ${after === undefined ? "" : `AND ${ABANDONED_KEYSET}`}
               ORDER BY ${ABANDONED_ORDER} LIMIT ?`,
            )
            .all(...params);
        },
        toAbandonedWork,
        (last): AbandonedPosition => ({
          at: last.abandonedAt,
          subject: last.subject,
          kind: last.kind,
          ...(last.enrichment === undefined
            ? {}
            : { enrichment: last.enrichment }),
        }),
      ),

    nextDue: async (kinds: readonly JobKind[], after: Timestamp) => {
      if (kinds.length === 0) return undefined;

      const row = db
        .query<{ due: number | null }, Bindable[]>(
          `SELECT MIN(next_attempt_at) AS due FROM jobs
           WHERE kind IN (${placeholders(kinds.length)})
             AND abandoned_at IS NULL
             AND lease_id IS NULL
             AND next_attempt_at > ?`,
        )
        .get(...kinds, toMillis(after));

      return row?.due == null ? undefined : toTimestamp(row.due);
    },
  };
}
