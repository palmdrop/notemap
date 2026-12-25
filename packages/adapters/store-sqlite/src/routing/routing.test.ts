import type {
  BlobHash,
  Duration,
  Item,
  ItemId,
  OrderedPage,
  RoutingRecord,
  RoutingRecordId,
  Timestamp,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "../store";
import {
  appendCapture,
  at,
  capture,
  deliveryJob,
  destination,
  markedProcessed,
  putDestinations,
  reserved,
  store,
} from "#testing/fixture";

/** The store has no default order, so every read here names one. */
const ALL_OLDEST: OrderedPage = { limit: 50, order: "oldest-first" };

const ids = (values: readonly Item[]) => values.map((item) => item.id);

/** `item-0`…`item-<count - 1>`, one minute apart, oldest first. */
async function minutelyItems(p: SqlitePoolStore, count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await appendCapture(
      p,
      capture({
        id: `item-${index}`,
        createdAt: `2026-08-03T09:0${index}:00.000Z`,
      }),
    );
  }
}

const open: (() => Promise<void>)[] = [];

function pool(...args: Parameters<typeof store>) {
  const opened = store(...args);
  open.push(opened.cleanup);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((cleanup) => cleanup()));
});

describe("routing records", () => {
  it("reads back what was written, oldest first", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);

    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(
        markedProcessed(record, {
          id: "routing-2",
          at: "2026-08-03T11:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(record, {
          id: "routing-1",
          at: "2026-08-03T10:00:00.000Z",
          note: "into the vault",
        }),
      );
    });

    expect(await p.routingRecords(record.id)).toEqual([
      {
        id: "routing-1",
        item: "item-1",
        target: { kind: "user", note: "into the vault" },
        state: "delivered",
        at: "2026-08-03T10:00:00.000Z",
      },
      {
        id: "routing-2",
        item: "item-1",
        target: { kind: "user" },
        state: "delivered",
        at: "2026-08-03T11:00:00.000Z",
      },
    ]);
  });

  it("bumps the item's modifiedAt, since a delta read has to carry it", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    const before = await appendCapture(p, record);

    await p.transaction((tx) =>
      tx.insertRoutingRecord(markedProcessed(record)),
    );

    const after = await p.item(record.id);
    expect(Date.parse(after?.modifiedAt ?? "")).toBeGreaterThan(
      Date.parse(before.modifiedAt),
    );
  });

  it("goes when its item does, being the item's own state", async () => {
    const { pool: p, raw } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);
    await p.transaction((tx) =>
      tx.insertRoutingRecord(markedProcessed(record)),
    );

    raw.exec("PRAGMA foreign_keys = ON");
    raw.prepare("DELETE FROM items WHERE id = ?").run(record.id);

    expect(raw.prepare("SELECT * FROM routing_records").all()).toEqual([]);
  });

  it("answers nothing for an item that has been nowhere", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);

    expect(await p.routingRecords(record.id)).toEqual([]);
  });
});

describe("an item's routing summary", () => {
  async function routed(...records: readonly RoutingRecord[]) {
    const opened = pool();
    const record = capture({ id: "item-1" });
    await putDestinations(opened.pool, destination());
    await appendCapture(opened.pool, record);
    await opened.pool.transaction(async (tx) => {
      for (const each of records) await tx.insertRoutingRecord(each);
    });
    return { ...opened, record };
  }

  it("is absent for an item that has been nowhere", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);

    expect((await p.item(record.id))?.routing).toBeUndefined();
  });

  it("counts the records, the pending ones, and where they went", async () => {
    const record = capture({ id: "item-1" });
    const { pool: p } = await routed(
      reserved(record, { id: "routing-1", at: "2026-08-03T10:00:00.000Z" }),
      markedProcessed(record, {
        id: "routing-2",
        at: "2026-08-03T11:00:00.000Z",
      }),
    );

    expect((await p.item(record.id))?.routing).toEqual({
      records: 2,
      pending: 1,
      to: [{ kind: "destination", destination: "vault" }, { kind: "user" }],
      templates: [],
    });
  });

  it("names a destination once however many records reached it", async () => {
    const record = capture({ id: "item-1" });
    const { pool: p } = await routed(
      reserved(record, { id: "routing-1", at: "2026-08-03T10:00:00.000Z" }),
      reserved(record, {
        id: "routing-2",
        at: "2026-08-03T11:00:00.000Z",
        capability: "append-file",
      }),
    );

    expect((await p.item(record.id))?.routing).toEqual({
      records: 2,
      pending: 2,
      to: [{ kind: "destination", destination: "vault" }],
      templates: [],
    });
  });

  it("goes away again when a cancelled reservation is removed", async () => {
    const record = capture({ id: "item-1" });
    const { pool: p } = await routed(reserved(record));

    await p.transaction((tx) =>
      tx.removeRoutingRecord(`routing-${record.id}` as RoutingRecordId),
    );

    expect((await p.item(record.id))?.routing).toBeUndefined();
  });

  it("reaches every row of a page, not only a read of one item", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 2);
    await p.transaction((tx) =>
      tx.insertRoutingRecord(markedProcessed(capture({ id: "item-0" }))),
    );

    const feed = await p.feed(ALL_OLDEST);
    expect(feed.values.map((item) => item.routing?.records)).toEqual([
      1,
      undefined,
    ]);
  });

  it("is on an archived item as much as on any other", async () => {
    const record = capture({ id: "item-1" });
    const { pool: p } = await routed(markedProcessed(record));
    await p.transaction((tx) =>
      tx.setArchiveState(record.id, {
        archivedAt: at("2026-08-03T12:00:00.000Z"),
      }),
    );

    const [archived] = (await p.archived(ALL_OLDEST)).values;
    expect(archived?.routing?.records).toBe(1);
  });
});

describe("reservations", () => {
  const OLDEST_FIRST: OrderedPage = { limit: 50, order: "oldest-first" };

  async function reservedItem(overrides: { id?: string } = {}) {
    const opened = pool();
    const record = capture({ id: overrides.id ?? "item-1" });
    await putDestinations(opened.pool, destination());
    await appendCapture(opened.pool, record);
    const reservation = reserved(record);
    await opened.pool.transaction((tx) => tx.insertRoutingRecord(reservation));
    return { ...opened, record, reservation };
  }

  /**
   * It is the decision that processes an item, not the arrival: an item whose
   * delivery is still pending has left the queue.
   */
  it("keeps its item out of the queue although nothing has arrived", async () => {
    const { pool: p } = await reservedItem();

    expect((await p.queue(OLDEST_FIRST)).values).toEqual([]);
  });

  it("puts the item back when it is removed", async () => {
    const { pool: p, reservation } = await reservedItem();

    await p.transaction((tx) => tx.removeRoutingRecord(reservation.id));

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual(["item-1"]);
    expect(await p.routingRecords("item-1" as ItemId)).toEqual([]);
  });

  it("returns the item at its unchanged position", async () => {
    const { pool: p, reservation } = await reservedItem();
    await appendCapture(
      p,
      capture({ id: "item-2", createdAt: "2026-08-03T09:30:00.000Z" }),
    );

    await p.transaction((tx) => tx.removeRoutingRecord(reservation.id));

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-1",
      "item-2",
    ]);
  });

  it("becomes delivered, with wherever it landed", async () => {
    const { pool: p, reservation } = await reservedItem();

    await p.transaction((tx) =>
      tx.resolveRoutingRecord(reservation.id, {
        pointer: "vault/a-thought.md",
      }),
    );

    expect(await p.routingRecord(reservation.id)).toEqual({
      ...reservation,
      state: "delivered",
      pointer: "vault/a-thought.md",
    });
  });

  it("becomes delivered carrying the output and a link to it", async () => {
    const { pool: p, reservation } = await reservedItem();

    await p.transaction((tx) =>
      tx.resolveRoutingRecord(reservation.id, {
        pointer: "vault/a-thought.md",
        url: "https://vault.example/a-thought.md",
        output: {
          content: {
            blob: "sha256-abc" as BlobHash,
            mediaType: "text/markdown",
          },
          note: "the two pictures were not carried",
        },
      }),
    );

    expect(await p.routingRecord(reservation.id)).toEqual({
      ...reservation,
      state: "delivered",
      pointer: "vault/a-thought.md",
      url: "https://vault.example/a-thought.md",
      output: {
        content: { blob: "sha256-abc", mediaType: "text/markdown" },
        note: "the two pictures were not carried",
      },
    });
  });

  it("keeps a note about what could not be carried with no output content", async () => {
    const { pool: p, reservation } = await reservedItem();

    await p.transaction((tx) =>
      tx.resolveRoutingRecord(reservation.id, {
        output: { note: "posted, and nothing worth keeping came back" },
      }),
    );

    expect(await p.routingRecord(reservation.id)).toEqual({
      ...reservation,
      state: "delivered",
      output: { note: "posted, and nothing worth keeping came back" },
    });
  });

  it("becomes delivered naming every thing it made", async () => {
    const { pool: p, reservation } = await reservedItem();

    await p.transaction((tx) =>
      tx.resolveRoutingRecord(reservation.id, {
        pointer: "101",
        pointers: ["101", "102", "103"],
      }),
    );

    expect(await p.routingRecord(reservation.id)).toEqual({
      ...reservation,
      state: "delivered",
      pointer: "101",
      pointers: ["101", "102", "103"],
    });
  });

  it("is withdrawn, and reinstated, putting its item back in the queue and out again", async () => {
    const { pool: p, reservation } = await reservedItem();
    await p.transaction((tx) => tx.resolveRoutingRecord(reservation.id, {}));
    const withdrawnAt = "2026-08-03T11:00:00.000Z" as Timestamp;

    await p.transaction((tx) =>
      tx.setRoutingRecordWithdrawn(reservation.id, withdrawnAt),
    );
    expect(await p.routingRecord(reservation.id)).toMatchObject({
      withdrawnAt,
    });
    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual(["item-1"]);

    await p.transaction((tx) =>
      tx.setRoutingRecordWithdrawn(reservation.id, undefined),
    );
    expect(await p.routingRecord(reservation.id)).not.toHaveProperty(
      "withdrawnAt",
    );
    expect((await p.queue(OLDEST_FIRST)).values).toEqual([]);
  });

  it("refuses to withdraw a record that is not there", async () => {
    const { pool: p } = pool();

    await expect(
      p.transaction((tx) =>
        tx.setRoutingRecordWithdrawn(
          "nobody" as RoutingRecordId,
          "2026-08-03T11:00:00.000Z" as Timestamp,
        ),
      ),
    ).rejects.toThrow("no routing record nobody");
  });

  it("answers nothing for a record no decision minted", async () => {
    const { pool: p } = pool();

    expect(await p.routingRecord("nobody" as RoutingRecordId)).toBeUndefined();
  });

  it("coexists with a second reservation of the same item", async () => {
    const { pool: p, record } = await reservedItem();
    const second = reserved(record, {
      id: "routing-2",
      at: "2026-08-03T10:30:00.000Z",
      capability: "append",
    });

    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(second);
      await tx.enqueue([
        deliveryJob(reserved(record), "job-1"),
        deliveryJob(second, "job-2"),
      ]);
    });

    expect((await p.routingRecords(record.id)).map((each) => each.id)).toEqual([
      "routing-item-1",
      "routing-2",
    ]);
    expect(
      (
        await p.claim(
          { kinds: ["delivery"], limit: 10, leaseFor: 60_000 as Duration },
          at("2026-08-03T12:00:00.000Z"),
        )
      ).map((lease) => lease.job.id),
    ).toEqual(["job-1", "job-2"]);
  });
});
