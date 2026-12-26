import type { Clock } from "@notemap/core";

import type { PoolMetaRow } from "#schema/rows";
import { LAST_MODIFIED_AT } from "#schema/migrations";
import type { Statements } from "#sql/statements";
import { toMillis } from "#sql/values";

/** Mints each `modified_at` from the clock, strictly after every one before it. */
export function modifiedAt(db: Statements, clock: Clock): () => number {
  return () => {
    const previous = db
      .query<PoolMetaRow, [string]>(
        `SELECT key, value FROM pool_meta WHERE key = ?`,
      )
      .get(LAST_MODIFIED_AT);
    const next = Math.max(toMillis(clock.now()), (previous?.value ?? 0) + 1);
    db.query<never, [string, number]>(
      `INSERT INTO pool_meta (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ).run(LAST_MODIFIED_AT, next);
    return next;
  };
}
