import type { Clock, PoolReads, PoolTx } from "@notemap/core";

import type { Statements } from "#sql/statements";

import type { JobQueue } from "./jobs/queue";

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

/** The row a write left, which has to be there. */
export async function readBack<T>(
  read: Promise<T | undefined>,
  missing: string,
): Promise<T> {
  const stored = await read;
  if (stored === undefined) throw new Error(missing);
  return stored;
}
