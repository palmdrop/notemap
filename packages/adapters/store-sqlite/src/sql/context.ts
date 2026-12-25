import type { Clock, PoolReads, PoolTx } from "@notemap/core";
import type { statements } from "@notemap/sqlite";

import type { JobQueue } from "../jobs/queue";

export type Statements = ReturnType<typeof statements>;

/** What a transaction's handle adds to the reads. */
export type PoolWrites = Omit<PoolTx, keyof PoolReads>;

/** What every write inside one transaction is handed. */
export type Writing = {
  /** The writer's connection, which is where the transaction is open. */
  readonly db: Statements;
  /** On the writer, so a write reads back what it just wrote. */
  readonly reads: PoolReads;
  readonly clock: Clock;
  readonly jobs: JobQueue;
  /** The next `modified_at`, strictly after every one before it. */
  readonly modified: () => number;
};
