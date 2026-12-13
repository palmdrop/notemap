import type {
  DestinationId,
  Duration,
  ItemId,
  ItemRecord,
  Job,
  JobId,
  LeaseId,
  MirrorSubject,
  PoolSettingName,
  RoutingTemplateId,
  Timestamp,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "./pool-store";

import {
  appendCapture,
  at,
  capture,
  countingIds,
  deliveryJob,
  destination,
  mirrorJob,
  putDestinations,
  reserved,
  store,
} from "./testing/fixture";

const MINUTE = 60_000 as Duration;

const NOW = at("2026-08-03T10:00:00.000Z");

const open: (() => Promise<void>)[] = [];

function pool(...args: Parameters<typeof store>) {
  const opened = store(...args);
  open.push(opened.cleanup);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((cleanup) => cleanup()));
});

function job(overrides: {
  id: string;
  subject: ItemRecord | string;
  kind?: Job["kind"];
  enqueuedAt?: string;
}): Job {
  const item =
    typeof overrides.subject === "string"
      ? (overrides.subject as ItemId)
      : overrides.subject.id;

  return {
    id: overrides.id as JobId,
    kind: overrides.kind ?? "mirror",
    subject: { kind: "item", item },
    attempt: 0,
    enqueuedAt: at(overrides.enqueuedAt ?? "2026-08-03T09:00:00.000Z"),
  };
}

function enqueue(p: SqlitePoolStore, ...jobs: readonly Job[]): Promise<void> {
  return p.transaction((tx) => tx.enqueue(jobs));
}

function claim(
  p: SqlitePoolStore,
  overrides: { limit?: number; kinds?: Job["kind"][]; now?: Timestamp } = {},
) {
  return p.claim(
    {
      kinds: overrides.kinds ?? ["mirror"],
      limit: overrides.limit ?? 10,
      leaseFor: MINUTE,
    },
    overrides.now ?? NOW,
  );
}

function jobIds(raw: { prepare: (sql: string) => { all: () => unknown[] } }) {
  return (
    raw.prepare("SELECT id FROM jobs ORDER BY id").all() as { id: string }[]
  ).map((row) => row.id);
}

describe("coalescing", () => {
  it("collapses repeated enqueues for one item into a single job", async () => {
    const { pool: p, raw } = pool();
    const record = capture();
    await appendCapture(p, record);

    for (let n = 1; n <= 5; n += 1) {
      await enqueue(p, job({ id: `job-${n}`, subject: record }));
    }

    expect(jobIds(raw)).toEqual(["job-1"]);
  });

  it("keeps mirror and mirror-remove for one item apart", async () => {
    const { pool: p, raw } = pool();
    const record = capture();
    await appendCapture(p, record);

    await enqueue(
      p,
      job({ id: "write", subject: record }),
      job({ id: "remove", subject: record, kind: "mirror-remove" }),
    );

    expect(jobIds(raw)).toEqual(["remove", "write"]);
  });

  it("does not coalesce across items", async () => {
    const { pool: p, raw } = pool();
    const first = capture({ id: "item-1" });
    const second = capture({ id: "item-2" });
    await appendCapture(p, first);
    await appendCapture(p, second);

    await enqueue(
      p,
      job({ id: "job-1", subject: first }),
      job({ id: "job-2", subject: second }),
    );

    expect(jobIds(raw)).toEqual(["job-1", "job-2"]);
  });

  /**
   * The race the whole rule exists for: the host holding the lease has already
   * read the state it is writing, so absorbing this mutation into it would lose
   * the mutation with nothing recording the loss.
   */
  it("enqueues a second job for a mutation arriving during a lease", async () => {
    const { pool: p, raw } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "first", subject: record }));

    const [lease] = await claim(p);
    expect(lease).toBeDefined();

    await enqueue(p, job({ id: "second", subject: record }));

    expect(jobIds(raw)).toEqual(["first", "second"]);
  });

  it("still refuses two jobs sharing an id", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    await expect(
      enqueue(p, job({ id: "job-1", subject: "item-other" })),
    ).rejects.toThrow(/UNIQUE|constraint/i);
  });
});

describe("what comes due next", () => {
  it("answers the earliest job still waiting on a time, of the kinds asked about", async () => {
    const { pool: p } = pool();
    const one = capture({ id: "one" as ItemId });
    const two = capture({ id: "two" as ItemId });
    await appendCapture(p, one);
    await appendCapture(p, two);

    await enqueue(
      p,
      {
        ...job({ id: "later", subject: one }),
        notBefore: at("2026-08-03T10:00:30.000Z"),
      },
      {
        ...job({ id: "sooner", subject: two }),
        notBefore: at("2026-08-03T10:00:10.000Z"),
      },
    );

    expect(await p.nextDue(["mirror"], NOW)).toBe("2026-08-03T10:00:10.000Z");
    expect(await p.nextDue(["delivery"], NOW)).toBeUndefined();
  });

  it("leaves out what was due by the time asked about, and only that", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "due", subject: record }));

    expect(await p.nextDue(["mirror"], NOW)).toBeUndefined();
    expect(await p.nextDue(["mirror"], at("2026-08-03T08:59:59.000Z"))).toBe(
      "2026-08-03T09:00:00.000Z",
    );
  });
});

describe("claiming", () => {
  it("hands out the oldest job first", async () => {
    const { pool: p } = pool({ ids: countingIds() });
    for (const [index, id] of ["c", "a", "b"].entries()) {
      await appendCapture(p, capture({ id: `item-${id}` }));
      await enqueue(
        p,
        job({
          id: `job-${id}`,
          subject: `item-${id}`,
          enqueuedAt: `2026-08-03T09:0${2 - index}:00.000Z`,
        }),
      );
    }

    const leases = await claim(p);

    expect(leases.map((lease) => lease.job.id)).toEqual([
      "job-b",
      "job-a",
      "job-c",
    ]);
    expect(leases.map((lease) => lease.id)).toEqual([
      "lease-1",
      "lease-2",
      "lease-3",
    ]);
  });

  it("leases only the kinds it was asked for", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(
      p,
      job({ id: "write", subject: record }),
      job({ id: "remove", subject: record, kind: "mirror-remove" }),
    );

    const leases = await claim(p, { kinds: ["mirror-remove"] });

    expect(leases.map((lease) => lease.job.id)).toEqual(["remove"]);
  });

  /**
   * Both jobs are claimable on their own; leasing either is what makes the
   * other unclaimable, so at most one write per item is ever in flight.
   */
  it("leases one of an item's two mirror jobs, never both", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "first", subject: record }));
    await claim(p);
    await enqueue(p, job({ id: "second", subject: record }));

    const second = await claim(p);

    expect(second).toEqual([]);
  });

  it("gives one lease when two claims race for one item's work", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    const [left, right] = await Promise.all([claim(p), claim(p)]);

    expect([...left, ...right]).toHaveLength(1);
  });

  it("reclaims an expired lease without anything having reaped it", async () => {
    const { pool: p } = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    const [first] = await claim(p);
    const later = at("2026-08-03T10:02:00.000Z");
    const [second] = await claim(p, { now: later });

    expect(first?.id).toBe("lease-1");
    expect(second?.id).toBe("lease-2");
    expect(second?.job.id).toBe("job-1");
  });

  it("leaves a lease alone until it expires", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    await claim(p);
    const again = await claim(p, { now: at("2026-08-03T10:00:59.999Z") });

    expect(again).toEqual([]);
  });

  it("hands out no more than the limit", async () => {
    const { pool: p } = pool();
    for (const id of ["a", "b", "c"]) {
      await appendCapture(p, capture({ id: `item-${id}` }));
      await enqueue(p, job({ id: `job-${id}`, subject: `item-${id}` }));
    }

    expect(await claim(p, { limit: 2 })).toHaveLength(2);
  });

  it("refuses a limit or a lease that is not a positive whole number", async () => {
    const { pool: p } = pool();

    await expect(claim(p, { limit: 0 })).rejects.toThrow(/positive integer/);
    await expect(
      p.claim({ kinds: ["mirror"], limit: 1, leaseFor: 0 as Duration }, NOW),
    ).rejects.toThrow(/positive whole number/);
  });
});

describe("leases", () => {
  async function leased() {
    const opened = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(opened.pool, record);
    await enqueue(opened.pool, job({ id: "job-1", subject: record }));
    const [lease] = await claim(opened.pool);
    if (lease === undefined) throw new Error("expected a lease");
    return { ...opened, record, lease };
  }

  it("extends the one it holds", async () => {
    const { pool: p, lease, raw } = await leased();
    const until = at("2026-08-03T10:05:00.000Z");

    const extended = await p.extendLease(lease.id, until);

    expect(extended).toEqual({
      kind: "ok",
      value: { ...lease, expiresAt: until },
    });
    expect(
      raw.prepare("SELECT lease_expires_at FROM jobs").get(),
    ).toMatchObject({ lease_expires_at: Date.parse(until) });
  });

  it("refuses to extend a lease that has been taken over", async () => {
    const { pool: p, lease } = await leased();
    await claim(p, { now: at("2026-08-03T10:02:00.000Z") });

    expect(await p.extendLease(lease.id, NOW)).toEqual({
      kind: "refused",
      refusal: { kind: "lease-lost", lease: lease.id },
    });
  });

  it("refuses to release a lease it never issued", async () => {
    const { pool: p } = pool();

    expect(await p.releaseLease("nobody's" as LeaseId)).toEqual({
      kind: "refused",
      refusal: { kind: "lease-lost", lease: "nobody's" },
    });
  });

  it("puts a released job back where anyone can claim it", async () => {
    const { pool: p, lease } = await leased();

    expect(await p.releaseLease(lease.id)).toEqual({
      kind: "ok",
      value: undefined,
    });
    expect((await claim(p)).map((next) => next.job.id)).toEqual(["job-1"]);
  });

  /**
   * Releasing it unchanged would leave the item with two unleased mirror jobs,
   * which coalescing forbids. The newer one writes state read fresh, so it says
   * everything this one would have.
   */
  it("drops a released job the newer one supersedes", async () => {
    const { pool: p, record, raw } = await leased();
    await enqueue(p, job({ id: "job-2", subject: record }));
    const stale = raw
      .prepare("SELECT lease_id FROM jobs WHERE id = 'job-1'")
      .get() as { lease_id: string };

    await p.releaseLease(stale.lease_id as LeaseId);

    expect(jobIds(raw)).toEqual(["job-2"]);
  });
});

describe("a job's subject", () => {
  const itemSubject = (record: ItemRecord) => ({
    kind: "item",
    item: record.id,
  });

  it("survives a claim, an extend and a release", async () => {
    const { pool: p } = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    const [lease] = await claim(p);
    if (lease === undefined) throw new Error("expected a lease");
    expect(lease.job.subject).toEqual(itemSubject(record));

    const extended = await p.extendLease(
      lease.id,
      at("2026-08-03T10:05:00.000Z"),
    );
    expect(extended).toMatchObject({
      kind: "ok",
      value: { job: { subject: itemSubject(record) } },
    });

    await p.releaseLease(lease.id);

    expect((await claim(p)).map((next) => next.job.subject)).toEqual([
      itemSubject(record),
    ]);
  });

  it("is answered beside the item once the work is abandoned", async () => {
    const { pool: p } = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(p, record);
    await enqueue(p, job({ id: "job-1", subject: record }));

    const [lease] = await claim(p);
    if (lease === undefined) throw new Error("expected a lease");

    await p.transaction((tx) =>
      tx.resolveJob(lease.id, {
        kind: "abandoned",
        attempt: 1,
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "renderer-threw", detail: "no" },
      }),
    );

    expect((await p.abandonedWork({ limit: 10 })).values).toEqual([
      {
        subject: itemSubject(record),
        item: record.id,
        kind: "mirror",
        attempts: 1,
        lastFailure: { code: "renderer-threw", detail: "no" },
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
      },
    ]);
  });
});

describe("work about no capture at all", () => {
  it("names a destination, a template or a pool setting, and is claimed as it was enqueued", async () => {
    const { pool: p } = pool();
    const subjects: MirrorSubject[] = [
      { kind: "destination", destination: "vault" as DestinationId },
      { kind: "template", template: "drafts" as RoutingTemplateId },
      { kind: "pool-setting", setting: "unfurl" as PoolSettingName },
    ];

    await enqueue(
      p,
      ...subjects.map((subject) => ({
        id: `mirror-${subject.kind}` as JobId,
        kind: "mirror" as const,
        subject,
        attempt: 0,
        enqueuedAt: at("2026-08-03T09:00:00.000Z"),
      })),
    );

    const leases = await claim(p);
    expect(leases.map((lease) => lease.job.subject)).toEqual(
      expect.arrayContaining(subjects),
    );
    expect(leases).toHaveLength(3);
  });
});

describe("work about a routing record", () => {
  async function reservedAndOwed() {
    const opened = pool({ ids: countingIds() });
    const record = capture();
    await putDestinations(opened.pool, destination());
    await appendCapture(opened.pool, record);

    const reservation = reserved(record);
    await opened.pool.transaction(async (tx) => {
      await tx.insertRoutingRecord(reservation);
      await tx.enqueue([deliveryJob(reservation, "job-1")]);
    });

    return { ...opened, record, reservation };
  }

  it("carries the record it is about, and not the item", async () => {
    const { pool: p, reservation } = await reservedAndOwed();

    const [lease] = await claim(p, { kinds: ["delivery"] });

    expect(lease?.job.subject).toEqual({
      kind: "routing-record",
      record: reservation.id,
    });
  });

  /**
   * The reservation is gone by the time anyone reads this row — abandoning a
   * delivery removes it — so the item is resolved when the job is enqueued
   * rather than joined here. A person working the list needs to know which
   * capture is stuck.
   */
  it("names the item on the abandoned surface once its record is gone", async () => {
    const { pool: p, record, reservation } = await reservedAndOwed();
    const [lease] = await claim(p, { kinds: ["delivery"] });
    if (lease === undefined) throw new Error("expected a lease");

    await p.transaction(async (tx) => {
      await tx.resolveJob(lease.id, {
        kind: "abandoned",
        attempt: 3,
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "unreachable", detail: "ECONNREFUSED" },
      });
      await tx.removeRoutingRecord(reservation.id);
    });

    expect((await p.abandonedWork({ limit: 10 })).values).toEqual([
      {
        subject: { kind: "routing-record", record: reservation.id },
        item: record.id,
        kind: "delivery",
        attempts: 3,
        lastFailure: { code: "unreachable", detail: "ECONNREFUSED" },
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
      },
    ]);
  });

  it("refuses to be enqueued about a record no decision minted", async () => {
    const { pool: p } = pool();
    const record = capture();
    await appendCapture(p, record);

    await expect(
      enqueue(p, deliveryJob(reserved(record), "job-1")),
    ).rejects.toThrow(/no routing record/);
  });

  it("is withdrawn with its reservation, unless somebody holds it", async () => {
    const { pool: p, reservation } = await reservedAndOwed();
    const subject = {
      kind: "routing-record" as const,
      record: reservation.id,
    };

    const [lease] = await claim(p, { kinds: ["delivery"] });
    expect(lease).toBeDefined();
    expect(await p.transaction((tx) => tx.withdrawWork(subject))).toBe("held");

    await p.releaseLease(lease?.id ?? ("none" as LeaseId));

    expect(await p.transaction((tx) => tx.withdrawWork(subject))).toBe(
      "withdrawn",
    );
    expect(await claim(p, { kinds: ["delivery"] })).toEqual([]);
  });

  it("is untried until somebody claims it, and after a lease let go unattempted", async () => {
    const { pool: p, reservation } = await reservedAndOwed();
    const untried = () =>
      p.transaction((tx) => tx.deliveryUntried(reservation.id));

    expect(await untried()).toBe(true);

    const [lease] = await claim(p, { kinds: ["delivery"] });
    expect(await untried()).toBe(false);

    await p.releaseLease(lease?.id ?? ("none" as LeaseId));
    expect(await untried()).toBe(true);
  });

  it("is tried for good once an attempt has been resolved", async () => {
    const { pool: p, reservation } = await reservedAndOwed();
    const [lease] = await claim(p, { kinds: ["delivery"] });
    if (lease === undefined) throw new Error("expected a lease");

    await p.transaction((tx) =>
      tx.resolveJob(lease.id, {
        kind: "retry",
        attempt: 1,
        nextAttemptAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "unreachable", detail: "ECONNREFUSED" },
      }),
    );

    expect(
      await p.transaction((tx) => tx.deliveryUntried(reservation.id)),
    ).toBe(false);
  });

  it("is not untried where no work is left for it at all", async () => {
    const { pool: p, reservation } = await reservedAndOwed();
    await p.transaction((tx) =>
      tx.withdrawWork({ kind: "routing-record", record: reservation.id }),
    );

    expect(
      await p.transaction((tx) => tx.deliveryUntried(reservation.id)),
    ).toBe(false);
  });
});

describe("backoff and abandonment", () => {
  async function withJobRow(
    columns: Record<string, number | string | null>,
  ): Promise<SqlitePoolStore> {
    const { pool: p, raw } = pool();
    const record = capture();
    await appendCapture(p, record, [mirrorJob(record, "job-1")]);

    const assignments = Object.keys(columns)
      .map((column) => `${column} = ?`)
      .join(", ");
    raw
      .prepare(`UPDATE jobs SET ${assignments} WHERE id = 'job-1'`)
      .run(...Object.values(columns));

    return p;
  }

  it("hides a job until its next attempt is due", async () => {
    const p = await withJobRow({
      next_attempt_at: Date.parse("2026-08-03T10:30:00.000Z"),
    });

    expect(await claim(p)).toEqual([]);
    expect(
      (await claim(p, { now: at("2026-08-03T10:30:00.000Z") })).map(
        (lease) => lease.job.id,
      ),
    ).toEqual(["job-1"]);
  });

  it("never hands out abandoned work", async () => {
    const p = await withJobRow({
      abandoned_at: Date.parse("2026-08-03T09:30:00.000Z"),
      last_failure_code: "renderer-threw",
      last_failure_detail: "no",
    });

    expect(await claim(p)).toEqual([]);
  });
});

/**
 * A mutation arriving during a leased write is allowed to enqueue a second job,
 * so every way of ending the first has to cope with the second already existing.
 */
describe("resolving a job that has a rival", () => {
  async function leasedWithRival() {
    const opened = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(opened.pool, record);
    await enqueue(opened.pool, job({ id: "job-1", subject: record }));

    const [lease] = await claim(opened.pool);
    if (lease === undefined) throw new Error("expected a lease");

    await enqueue(opened.pool, job({ id: "job-2", subject: record }));
    return { ...opened, record, lease };
  }

  it("drops a retried job the newer one supersedes", async () => {
    const { pool: p, lease, raw } = await leasedWithRival();

    await p.transaction((tx) =>
      tx.resolveJob(lease.id, {
        kind: "retry",
        attempt: 1,
        nextAttemptAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "folder-offline", detail: "ENOENT" },
      }),
    );

    expect(jobIds(raw)).toEqual(["job-2"]);
  });

  it("keeps an abandoned job beside the rival that outlived it", async () => {
    const { pool: p, lease, raw } = await leasedWithRival();

    await p.transaction((tx) =>
      tx.resolveJob(lease.id, {
        kind: "abandoned",
        attempt: 1,
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "renderer-threw", detail: "no" },
      }),
    );

    expect(jobIds(raw)).toEqual(["job-1", "job-2"]);
    expect((await claim(p)).map((next) => next.job.id)).toEqual(["job-2"]);
  });
});

describe("an abandoned job", () => {
  async function abandoned() {
    const opened = pool({ ids: countingIds() });
    const record = capture();
    await appendCapture(opened.pool, record);
    await enqueue(opened.pool, job({ id: "job-1", subject: record }));

    const [lease] = await claim(opened.pool);
    if (lease === undefined) throw new Error("expected a lease");

    await opened.pool.transaction((tx) =>
      tx.resolveJob(lease.id, {
        kind: "abandoned",
        attempt: 1,
        abandonedAt: at("2026-08-03T10:01:00.000Z"),
        failure: { code: "renderer-threw", detail: "no" },
      }),
    );

    return { ...opened, record };
  }

  /** It holds no slot, so the debt a later mutation owes is still recorded. */
  it("does not swallow the next mirror job for its item", async () => {
    const { pool: p, record, raw } = await abandoned();

    await enqueue(p, job({ id: "job-2", subject: record }));

    expect(jobIds(raw)).toEqual(["job-1", "job-2"]);
    expect((await claim(p)).map((lease) => lease.job.id)).toEqual(["job-2"]);
  });

  /** The failure it reports is stale once a later write for that item lands. */
  it("stops being reported once a later write succeeds", async () => {
    const { pool: p, record, raw } = await abandoned();
    await enqueue(p, job({ id: "job-2", subject: record }));
    const [lease] = await claim(p);
    if (lease === undefined) throw new Error("expected a lease");

    await p.transaction((tx) => tx.resolveJob(lease.id, { kind: "done" }));

    expect(jobIds(raw)).toEqual([]);
    expect((await p.abandonedWork({ limit: 10 })).values).toEqual([]);
  });
});
