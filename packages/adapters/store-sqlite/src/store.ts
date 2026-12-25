import { randomUUID } from "node:crypto";

import type {
  ClaimRequest,
  Clock,
  IdGenerator,
  LeaseId,
  MintableId,
  PoolIdentity,
  PoolStore,
  PoolTx,
  Timestamp,
  WorkQueue,
} from "@notemap/core";
import {
  migrate,
  openDatabase,
  statements,
  type Synchronous,
} from "@notemap/sqlite";
import { fold } from "@notemap/text";

import type { PoolMetaRow } from "#schema/rows";
import { BASELINE, LAST_MODIFIED_AT, MIGRATIONS } from "#schema/migrations";
import { toMillis } from "#sql/values";

import { storeFootprint } from "./database/footprint";
import { poolIdentity } from "./database/identity";
import { writeLock } from "./database/write-lock";
import { workReads } from "./jobs/abandoned";
import { jobQueue } from "./jobs/queue";
import { poolReads } from "./reads";
import { transactions } from "./transaction";

export type SqlitePoolStoreConfig = {
  /** A local path or `:memory:`. Never a network share: SQLite's locking does not survive one. */
  readonly file: string;
  /** Core's clock, so a pool has one timeline. `modified_at` is read off it. */
  readonly clock?: Clock;
  /** Mints lease ids, which are the store's own. Defaults to random UUIDs. */
  readonly ids?: IdGenerator;
  /**
   * The backstop for a callback that never settles, which would otherwise stall
   * every write against the pool. Not a budget to design against.
   */
  readonly transactionTimeoutMs?: number;
  /**
   * How hard a commit is written down. Defaults to `full`, which is what a pool
   * anyone would miss needs. Opening migrates, which is an fsync per migration,
   * so a pool thrown away afterwards need not pay for any of them.
   */
  readonly synchronous?: Synchronous;
};

/** The write lock serializes this process, so SQLITE_BUSY is only ever a second host. */
const BUSY_TIMEOUT_MS = 5_000;

const systemClock: Clock = {
  now: () => new Date().toISOString() as ReturnType<Clock["now"]>,
};

const randomIds: IdGenerator = {
  next: <T extends MintableId>() => randomUUID() as T,
};

/**
 * Both ports in one object: the queue is rows in the same database, so its
 * claims share the write lock with the transactions they race against.
 */
export type SqlitePoolStore = PoolStore & WorkQueue;

export function createSqlitePoolStore(
  config: SqlitePoolStoreConfig,
): SqlitePoolStore {
  const database = openDatabase({
    file: config.file,
    busyTimeoutMs: BUSY_TIMEOUT_MS,
    foreignKeys: true,
    reader: true,
    ...(config.synchronous === undefined
      ? {}
      : { synchronous: config.synchronous }),
  });
  const { writer, reader } = database;
  let shut = false;
  let identity: PoolIdentity;
  try {
    for (const connection of [writer, reader]) {
      connection.function("notemap_fold", { deterministic: true }, (text) =>
        fold(typeof text === "string" ? text : ""),
      );
    }
    migrate(writer, MIGRATIONS, "pool", BASELINE);
    identity = poolIdentity(writer);
  } catch (cause) {
    // A store that failed to open leaves the caller no connection to close.
    database.close();
    throw cause;
  }

  const write = statements(writer);
  const read = statements(reader);
  const writes = writeLock(writer, config.transactionTimeoutMs);
  const clock = config.clock ?? systemClock;
  const jobs = jobQueue(write, config.ids ?? randomIds);

  function modified(): number {
    const previous = write
      .query<PoolMetaRow, [string]>(
        `SELECT key, value FROM pool_meta WHERE key = ?`,
      )
      .get(LAST_MODIFIED_AT);
    const next = Math.max(toMillis(clock.now()), (previous?.value ?? 0) + 1);
    write
      .query<never, [string, number]>(
        `INSERT INTO pool_meta (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      )
      .run(LAST_MODIFIED_AT, next);
    return next;
  }

  const handle = transactions({
    db: write,
    reads: poolReads(write),
    clock,
    jobs,
    modified,
  });

  return {
    ...poolReads(read),
    ...workReads(read),

    identity: () => Promise.resolve(identity),

    footprint: storeFootprint(reader, config.file),

    transaction: <T>(work: (tx: PoolTx) => Promise<T>): Promise<T> =>
      writes.transact((fence) => work(handle(fence))),

    claim: (request: ClaimRequest, now: Timestamp) =>
      writes.transact(async () => jobs.claim(request, now)),

    extendLease: (lease: LeaseId, until: Timestamp) =>
      writes.transact(async () => jobs.extendLease(lease, until)),

    releaseLease: (lease: LeaseId) =>
      writes.transact(async () => jobs.releaseLease(lease)),

    /**
     * A host closes on the signal it was sent, and may be sent it twice, or
     * close on an error path and again on the way out. The second close is the
     * same statement as the first, so it answers rather than throwing.
     */
    close: async () => {
      if (shut) return;
      shut = true;

      database.close();
    },
  };
}
