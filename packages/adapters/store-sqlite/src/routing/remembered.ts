import type {
  PoolReads,
  Ranking,
  RememberedAnswer,
  RememberedRequest,
} from "@notemap/core";

import type { Statements } from "#sql/statements";
import { decay, decayed } from "#sql/frecency";
import { toTimestamp } from "#sql/values";

import { COUNTS_AS_USE } from "./sql";

/** However much history a pool accumulates, past this the list is a search problem. */
const REMEMBERED_LIMIT = 50;

/** `json_extract` answers whatever the arguments held, so the value is narrowed on the way out. */
type RememberedRow = {
  readonly value: unknown;
  readonly uses: number;
  readonly last_at: number;
};

/**
 * What a field has held on one destination, and how much.
 *
 * One past the cap is read so `truncated` can be answered without counting
 * the whole history, and the cap keeps the first in the order asked for.
 *
 * The field is quoted into the JSON path rather than concatenated bare: a
 * name holding a `.` would otherwise walk into a nested object, and one
 * holding a `-` would match nothing and say so as an empty answer.
 */
const REMEMBERED = `
   SELECT json_extract(r.arguments, '$."' || ? || '"') AS value,
          COUNT(*) AS uses,
          MAX(r.at) AS last_at
     FROM routing_records r
    WHERE r.destination = ?
      AND r.capability = ?
      AND r.target_kind = 'destination'
      AND json_extract(r.arguments, '$."' || ? || '"') IS NOT NULL
      AND ${COUNTS_AS_USE}
    GROUP BY value`;

export function rememberedReads(db: Statements): Pick<PoolReads, "remembered"> {
  return {
    remembered: async (
      request: RememberedRequest,
      ranking: Ranking,
    ): Promise<RememberedAnswer> => {
      const asked = [
        request.field,
        request.destination,
        request.capability,
        request.field,
      ] as const;
      const rows =
        ranking.by === "name"
          ? db
              .query<RememberedRow, [string, string, string, string, number]>(
                `${REMEMBERED}
                  ORDER BY notemap_fold(value), value
                  LIMIT ?`,
              )
              .all(...asked, REMEMBERED_LIMIT + 1)
          : db
              .query<
                RememberedRow,
                [string, string, string, string, number, number, number]
              >(
                `${REMEMBERED}
                  ORDER BY SUM(${decayed("r.at")}) DESC, notemap_fold(value), value
                  LIMIT ?`,
              )
              .all(...asked, ...decay(ranking), REMEMBERED_LIMIT + 1);

      return {
        truncated: rows.length > REMEMBERED_LIMIT,
        places: rows.slice(0, REMEMBERED_LIMIT).map((row) => ({
          value: String(row.value),
          uses: row.uses,
          lastAt: toTimestamp(row.last_at),
        })),
      };
    },
  };
}
