import type { Item, ItemId, OrderedPage } from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import {
  appendCapture,
  capture,
  captured,
  frozenClock,
  mirrorJob,
  SCRATCHPAD,
  store,
} from "#testing/fixture";

/** The store has no default order, so every read here names one. */
const ALL: OrderedPage = { limit: 50, order: "newest-first" };

const ids = (values: readonly Item[]) => values.map((item) => item.id);

const open: (() => Promise<void>)[] = [];

function pool(...args: Parameters<typeof store>) {
  const opened = store(...args);
  open.push(opened.cleanup);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((cleanup) => cleanup()));
});

describe("a transaction", () => {
  it("shows core what it has written but not committed", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1", sourceItemId: "src-a" });

    const seen = await p.transaction(async (tx) => {
      await tx.insertItem(record);
      return {
        byId: await tx.item(record.id),
        bySource: await tx.itemBySourceIdentity(record.source, "src-a"),
        inFeed: await tx.feed(ALL),
      };
    });

    expect(seen.byId?.id).toBe("item-1");
    expect(seen.bySource?.id).toBe("item-1");
    expect(ids(seen.inFeed.values)).toEqual(["item-1"]);
  });

  it("hides uncommitted writes from a read outside it", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    let seenMidFlight: Item | undefined;

    await p.transaction(async (tx) => {
      await tx.insertItem(record);
      // A reader that is not part of this transaction must not see it.
      seenMidFlight = await p.item(record.id);
    });

    expect(seenMidFlight).toBeUndefined();
    expect(await p.item(record.id)).toBeDefined();
  });

  it("discards everything it wrote when the work rejects", async () => {
    const { pool: p, raw } = pool();
    const record = capture();
    const boom = new Error("core changed its mind");

    await expect(
      p.transaction(async (tx) => {
        await tx.insertItem(record);
        await tx.enqueue([mirrorJob(record)]);
        await tx.appendAction(captured(record));
        throw boom;
      }),
    ).rejects.toBe(boom);

    expect(await p.item(record.id)).toBeUndefined();
    expect((await p.actions({}, ALL)).values).toEqual([]);
    expect(raw.prepare("select * from jobs").all()).toEqual([]);
  });

  it("keeps working after one rejects", async () => {
    const { pool: p } = pool();

    await expect(
      p.transaction(async () => {
        throw new Error("no");
      }),
    ).rejects.toThrow("no");

    const record = capture();
    await expect(appendCapture(p, record)).resolves.toMatchObject({
      id: record.id,
    });
  });

  it("queues a caller that arrives while another transaction is in flight", async () => {
    const { pool: p } = pool();

    const slow = p.transaction(async (tx) => {
      await tx.insertItem(capture({ id: "slow" }));
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    // Arrives mid-flight, from an unrelated task — the case a plain boolean
    // reentrancy flag mistakes for a nested call and rejects.
    const later = new Promise<Item>((resolve, reject) => {
      setTimeout(() => {
        appendCapture(p, capture({ id: "later" })).then(resolve, reject);
      }, 10);
    });

    await slow;
    await expect(later).resolves.toMatchObject({ id: "later" });
    expect(await p.item("slow" as ItemId)).toBeDefined();
  });

  it("does not let two overlapping transactions interleave", async () => {
    const { pool: p } = pool();
    const order: string[] = [];

    const slow = p.transaction(async (tx) => {
      order.push("slow:start");
      await tx.insertItem(capture({ id: "slow" }));
      await new Promise((resolve) => setTimeout(resolve, 20));
      order.push("slow:end");
    });

    const quick = p.transaction(async (tx) => {
      order.push("quick:start");
      await tx.insertItem(capture({ id: "quick" }));
      order.push("quick:end");
    });

    await Promise.all([slow, quick]);

    expect(order).toEqual([
      "slow:start",
      "slow:end",
      "quick:start",
      "quick:end",
    ]);
  });

  it("kills the handle once it has ended, so a leaked one cannot write", async () => {
    const { pool: p } = pool();
    let leaked: Parameters<Parameters<typeof p.transaction>[0]>[0] | undefined;

    await p.transaction(async (tx) => {
      leaked = tx;
    });

    // Without the fence this insert lands outside any transaction, committing
    // on its own — or inside whichever transaction started next.
    await expect(
      leaked?.insertItem(capture({ id: "escaped" })),
    ).rejects.toThrow(/transaction has ended/);
    expect(await p.item("escaped" as ItemId)).toBeUndefined();
  });

  it("rolls back a transaction that overruns, and stops it writing after", async () => {
    const { pool: p } = pool({ transactionTimeoutMs: 40 });
    let after: unknown;

    const stalled = p.transaction(async (tx) => {
      await tx.insertItem(capture({ id: "stalled" }));
      await new Promise((resolve) => setTimeout(resolve, 200));
      // The callback keeps running after the timeout; the fence is what stops
      // this reaching the connection.
      after = await tx
        .insertItem(capture({ id: "after-timeout" }))
        .catch((error: Error) => error);
    });

    await expect(stalled).rejects.toThrow(/exceeded 40ms/);
    expect(await p.item("stalled" as ItemId)).toBeUndefined();

    // The pool still works once the overrunning transaction is out of the way.
    await expect(
      appendCapture(p, capture({ id: "next" })),
    ).resolves.toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(after).toBeInstanceOf(Error);
    expect(await p.item("after-timeout" as ItemId)).toBeUndefined();
  });

  it("refuses to open one inside another rather than waiting on itself", async () => {
    const { pool: p } = pool();

    await expect(
      p.transaction(async () => {
        await p.transaction(async () => undefined);
      }),
    ).rejects.toThrow("wait on itself");
  });

  it("tells a call that leaked out of an ended transaction so, not that it nested", async () => {
    const { pool: p } = pool();
    let escaped: Promise<unknown> | undefined;

    await p.transaction(async () => {
      // Fire-and-forget work spawned in the callback inherits its context and
      // outlives it; by the time this timer fires the transaction is over.
      escaped = new Promise((resolve, reject) => {
        setTimeout(() => {
          p.transaction(async () => undefined).then(resolve, reject);
        }, 20);
      });
    });

    await expect(escaped).rejects.toThrow(/already ended/);
  });
});

describe("the identity checks core makes inside a transaction", () => {
  it("sees an existing capture under either identity", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1", sourceItemId: "src-a" }));

    const seen = await p.transaction(async (tx) => ({
      byId: await tx.item("item-1" as ItemId),
      bySource: await tx.itemBySourceIdentity(SCRATCHPAD, "src-a"),
    }));

    expect(seen.byId?.id).toBe("item-1");
    expect(seen.bySource?.id).toBe("item-1");
  });

  it("leaves the pool untouched when core declines to insert", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1", sourceItemId: "src-a" }));

    const outcome = await p.transaction(async (tx) => {
      const existing = await tx.item("item-1" as ItemId);
      if (existing) return { refused: "already-captured" as const };
      await tx.insertItem(capture({ id: "item-1", text: "different" }));
      return { refused: undefined };
    });

    expect(outcome.refused).toBe("already-captured");
    expect((await p.actions({}, ALL)).values).toHaveLength(1);
    expect((await p.item("item-1" as ItemId))?.payload.content).toEqual({
      text: "a thought",
    });
  });

  it("backstops a duplicate id with a constraint rather than storing two", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1", sourceItemId: "src-a" }));

    await expect(
      appendCapture(p, capture({ id: "item-1", sourceItemId: "src-b" })),
    ).rejects.toThrow(/UNIQUE|constraint/i);
  });

  it("backstops a duplicate source identity the same way", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1", sourceItemId: "src-a" }));

    await expect(
      appendCapture(p, capture({ id: "item-2", sourceItemId: "src-a" })),
    ).rejects.toThrow(/UNIQUE|constraint/i);
  });
});

describe("modifiedAt", () => {
  it("increases strictly even while the clock stands still", async () => {
    const { pool: p } = pool({ clock: frozenClock() });

    const first = await appendCapture(p, capture({ id: "item-1" }));
    const second = await appendCapture(p, capture({ id: "item-2" }));

    expect(Date.parse(second.modifiedAt)).toBeGreaterThan(
      Date.parse(first.modifiedAt),
    );
  });

  it("does not go backwards when the clock does", async () => {
    const clock = frozenClock("2026-08-03T10:00:00.000Z");
    const { pool: p } = pool({ clock });

    const first = await appendCapture(p, capture({ id: "item-1" }));

    clock.set("2026-08-03T09:00:00.000Z");
    const second = await appendCapture(p, capture({ id: "item-2" }));

    expect(Date.parse(second.modifiedAt)).toBeGreaterThan(
      Date.parse(first.modifiedAt),
    );
  });
});

describe("two stores in one process", () => {
  it("share nothing", async () => {
    const one = pool();
    const other = pool();
    const record = capture();

    await appendCapture(one.pool, record);

    expect(await one.pool.item(record.id)).toBeDefined();
    expect(await other.pool.item(record.id)).toBeUndefined();
  });
});

describe("closing", () => {
  it("answers a second close rather than throwing at whoever asked twice", async () => {
    const { pool: p } = pool();

    await p.close();

    await expect(p.close()).resolves.toBeUndefined();
  });
});
