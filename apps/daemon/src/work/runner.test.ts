import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Clock, Duration, Lease, Pool, Timestamp } from "@notemap/core";

import { startRunner } from "./runner";

const POLL = 5_000;

type Holding = {
  /** How much sooner than `due` the answer to `dueIn` has a timer fire. */
  readonly early?: number;
  /** How long a claim takes. */
  readonly slow?: number;
  /** A job claim passes over however due it is, as a mirror write behind another's lease. */
  readonly blocked?: boolean;
};

/**
 * A queue holding one job that becomes claimable at `due`, and nothing else:
 * enough of a pool to see when the runner asks for it.
 */
function holding(
  due: number,
  { early = 0, slow = 0, blocked = false }: Holding = {},
) {
  let taken = false;
  const claims: number[] = [];

  const pool = {
    work: {
      claim: () => {
        claims.push(Date.now());
        const takes = !taken && !blocked && Date.now() >= due;
        vi.setSystemTime(Date.now() + slow);
        if (!takes) return Promise.resolve([]);
        taken = true;
        return Promise.resolve([
          { id: "lease", job: { id: "job", kind: "delivery" } } as Lease,
        ]);
      },
      extend: () => Promise.resolve({ kind: "ok" }),
      complete: () => Promise.resolve({ ok: true }),
      release: () => Promise.resolve({ ok: true }),
      dueIn: (_: unknown, since?: Timestamp) => {
        const after = since === undefined ? Date.now() : Date.parse(since);
        return Promise.resolve(
          taken || due <= after
            ? undefined
            : (Math.max(due - Date.now() - early, 0) as Duration),
        );
      },
    },
  } as unknown as Pool;

  return { pool, claims, taken: () => taken };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

const CONFIG = { pollIntervalMs: POLL, leaseForMs: 60_000, batch: 4 } as never;
const CLOCK: Clock = { now: () => new Date().toISOString() as Timestamp };

/** A fired template's window ends between two polls; the delivery should not wait for the second. */
it("claims a job as it comes due rather than on the poll after it", async () => {
  const queue = holding(POLL + 1_200);
  const perform = vi.fn(() => Promise.resolve({ kind: "succeeded" } as never));
  const runner = startRunner(queue.pool, ["delivery"], perform, CONFIG, CLOCK);

  await vi.advanceTimersByTimeAsync(POLL);
  expect(queue.taken()).toBe(false);

  await vi.advanceTimersByTimeAsync(1_200);
  expect(queue.taken()).toBe(true);
  expect(perform).toHaveBeenCalledOnce();

  await runner.stop();
});

it("leaves a job due after the next poll to that poll", async () => {
  const queue = holding(POLL * 3);
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    CLOCK,
  );

  await vi.advanceTimersByTimeAsync(POLL * 2);
  expect(queue.claims).toEqual([POLL, POLL * 2]);

  await runner.stop();
});

/** A window shorter than the poll: no pass would see the job before it is due. */
it("claims a job made between polls as it comes due, once woken", async () => {
  const queue = holding(1_000);
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    CLOCK,
  );

  runner.wake();
  await vi.advanceTimersByTimeAsync(999);
  expect(queue.taken()).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(queue.taken()).toBe(true);
  // Nothing asked before it was due, and nothing after but the pass that took it.
  expect(new Set(queue.claims)).toEqual(new Set([1_000]));

  await runner.stop();
});

it("takes a job its timer woke a moment too early for, without waiting for the poll", async () => {
  const queue = holding(1_000, { early: 5, slow: 5 });
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    CLOCK,
  );

  runner.wake();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(queue.taken()).toBe(true);
  expect(queue.claims).toEqual([995, 1_001, 1_006]);

  await runner.stop();
});

it("looks once more for a job a claim passed over, and then leaves it to the poll", async () => {
  const queue = holding(1_000, { early: 5, slow: 5, blocked: true });
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    CLOCK,
  );

  runner.wake();
  await vi.advanceTimersByTimeAsync(POLL - 1);
  expect(queue.claims).toEqual([995, 1_001]);

  await runner.stop();
});

it("keeps a sooner timer when a later wake answers a later job", async () => {
  const claims: number[] = [];
  const answers = [1_000, 3_000];
  const pool = {
    work: {
      claim: () => {
        claims.push(Date.now());
        return Promise.resolve([]);
      },
      dueIn: () => Promise.resolve(answers.shift() as Duration | undefined),
    },
  } as unknown as Pool;
  const runner = startRunner(
    pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    CLOCK,
  );

  runner.wake();
  runner.wake();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(claims).toEqual([1_000]);

  await runner.stop();
});

it("asks what came due since its last claim, read from the pool's clock", async () => {
  const asked: (Timestamp | undefined)[] = [];
  const pool = {
    work: {
      claim: () => Promise.resolve([]),
      dueIn: (_: unknown, since?: Timestamp) => {
        asked.push(since);
        return Promise.resolve(undefined);
      },
    },
  } as unknown as Pool;
  const clock: Clock = { now: () => "2026-08-03T09:00:00.000Z" as Timestamp };
  const runner = startRunner(
    pool,
    ["delivery"],
    () => Promise.resolve({ kind: "succeeded" } as never),
    CONFIG,
    clock,
  );

  await runner.drain();
  await vi.advanceTimersByTimeAsync(0);
  expect(asked).toEqual(["2026-08-03T09:00:00.000Z"]);

  await runner.stop();
});

type Leased = {
  readonly lease: Lease;
  expiresAt: number;
};

/**
 * A queue handing out `count` jobs at once, each with a lease of `leaseFor`
 * from the claim. As in the store, a lapsed lease stays its holder's until a
 * later claim takes it; a lease taken is lost to extend and to complete.
 */
function claiming(
  count: number,
  leaseFor: number,
  lose: readonly string[] = [],
) {
  const held = new Map<string, Leased>();
  let handed = false;
  const released: string[] = [];
  const completed: string[] = [];
  const lost: string[] = [];

  const pool = {
    work: {
      claim: () => {
        if (!handed) {
          handed = true;
          return Promise.resolve(
            Array.from({ length: count }, (_, index) => {
              const lease = {
                id: `lease-${index}`,
                job: { id: `job-${index}`, kind: "delivery" },
              } as Lease;
              if (!lose.includes(lease.id)) {
                held.set(lease.id, { lease, expiresAt: Date.now() + leaseFor });
              }
              return lease;
            }),
          );
        }

        const taken = [...held.values()].filter(
          (each) => each.expiresAt < Date.now(),
        );
        for (const each of taken) held.delete(each.lease.id);
        return Promise.resolve(taken.map((each) => each.lease));
      },
      extend: (id: string, by: number) => {
        const each = held.get(id);
        if (each === undefined) return Promise.resolve({ kind: "refused" });
        each.expiresAt = Date.now() + by;
        return Promise.resolve({ kind: "ok", value: each.lease });
      },
      complete: (id: string) => {
        if (!held.delete(id)) {
          lost.push(id);
          return Promise.resolve({ kind: "refused" });
        }
        completed.push(id);
        return Promise.resolve({ kind: "ok" });
      },
      release: (id: string) => {
        held.delete(id);
        released.push(id);
        return Promise.resolve({ kind: "ok" });
      },
      dueIn: () => Promise.resolve(undefined),
    },
  } as unknown as Pool;

  return { pool, held, released, completed, lost };
}

const LEASE = 300_000;

it("extends a lease just before its attempt, so a second claimer arriving during it does not take the job", async () => {
  const queue = claiming(2, LEASE);
  const attempts = [LEASE + 1_000, LEASE];
  const slow = () =>
    new Promise<never>((resolve) =>
      setTimeout(
        () => resolve({ kind: "succeeded" } as never),
        attempts.shift(),
      ),
    );
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    slow,
    { pollIntervalMs: POLL, leaseForMs: LEASE, batch: 4 } as never,
    CLOCK,
  );

  const drained = runner.drain();
  // Another process claiming from the pool part-way through the second attempt.
  await vi.advanceTimersByTimeAsync(LEASE + 50_000);
  const taken = await queue.pool.work.claim({} as never);
  await vi.advanceTimersByTimeAsync(LEASE);
  await drained;

  expect(taken).toEqual([]);
  expect(queue.completed).toEqual(["lease-0", "lease-1"]);
  expect(queue.lost).toEqual([]);

  await runner.stop();
});

it("releases the leases it had not started when the batch stops on a throw", async () => {
  const queue = claiming(3, LEASE);
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    () => Promise.reject(new Error("the host fell over")),
    { pollIntervalMs: POLL, leaseForMs: LEASE, batch: 4 } as never,
    CLOCK,
  );

  await expect(runner.drain()).rejects.toThrow("the host fell over");

  expect(queue.released).toEqual(["lease-1", "lease-2"]);

  await runner.stop();
});

it("does not attempt a job whose lease was lost before its turn", async () => {
  const queue = claiming(2, LEASE, ["lease-1"]);
  const performed: string[] = [];
  const runner = startRunner(
    queue.pool,
    ["delivery"],
    (lease) => {
      performed.push(lease.id);
      return Promise.resolve({ kind: "succeeded" } as never);
    },
    { pollIntervalMs: POLL, leaseForMs: LEASE, batch: 4 } as never,
    CLOCK,
  );

  await runner.drain();

  expect(performed).toEqual(["lease-0"]);

  await runner.stop();
});
