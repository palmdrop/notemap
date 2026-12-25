import type {
  AssetId,
  Item,
  ItemId,
  OrderedPage,
  Page,
  Position,
  SourceId,
  TagName,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "../store";
import {
  appendCapture,
  asset,
  at,
  capture,
  destination,
  markedProcessed,
  mirrorJob,
  putAssets,
  processedDisagreeing,
  putDestinations,
  reserved,
  revisionOf,
  SCRATCHPAD,
  store,
} from "#testing/fixture";

/** The store has no default order, so every read here names one. */
const ALL: OrderedPage = { limit: 50, order: "newest-first" };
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

function nextPage<P extends Page>(position: Position | undefined, page: P): P {
  if (position === undefined) throw new Error("expected another page");
  return { ...page, after: position };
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

describe("writing a capture", () => {
  it("reads back the payload, tags and assets it was given", async () => {
    const { pool: p } = pool();
    const record = capture({
      text: "a thought",
      tags: [
        {
          name: "kind/quote",
          by: { kind: "source", source: SCRATCHPAD },
          addedAt: "2026-08-03T09:00:00.000Z",
        },
      ],
      assets: [{ slot: "audio", asset: "asset-1" }],
    });
    await putAssets(p, asset({ filename: "interview-with-mum.opus" }));

    const stored = await appendCapture(p, record);

    expect(stored.payload.content).toEqual({ text: "a thought" });
    expect(stored.payload.type).toBe(record.payload.type);
    expect(stored.tags).toEqual(record.tags);
    expect(stored.payload.assets).toEqual(record.payload.assets);
    expect(await p.item(record.id)).toEqual(stored);
  });

  it("assigns the modifiedAt the record could not carry", async () => {
    const { pool: p } = pool();
    const record = capture();

    const stored = await appendCapture(p, record);

    expect(stored.modifiedAt).toEqual(expect.any(String));
    expect(Object.hasOwn(record, "modifiedAt")).toBe(false);
  });

  it("writes the action recording it", async () => {
    const { pool: p } = pool();
    const record = capture();

    await appendCapture(p, record);

    const logged = await p.actions({ item: record.id }, ALL);
    expect(logged.values).toHaveLength(1);
    expect(logged.values[0]).toMatchObject({
      kind: "captured",
      subject: record.id,
      by: { kind: "source", source: SCRATCHPAD },
    });
  });

  it("enqueues the work the capture owes", async () => {
    const { pool: p, raw } = pool();
    const record = capture();
    const job = mirrorJob(record);

    await appendCapture(p, record, [job]);

    expect(raw.prepare("select * from jobs").all()).toEqual([
      {
        id: job.id,
        kind: "mirror",
        subject_kind: "item",
        subject_id: record.id,
        subject_item: record.id,
        enrichment: null,
        attempt: 0,
        enqueued_at: Date.parse(record.createdAt),
        next_attempt_at: Date.parse(record.createdAt),
        lease_id: null,
        lease_expires_at: null,
        abandoned_at: null,
        last_failure_code: null,
        last_failure_detail: null,
      },
    ]);
  });

  it("respells a timestamp canonically, whatever the source wrote", async () => {
    const { pool: p } = pool();
    const record = capture({ createdAt: "2026-08-03T09:15:00Z" });

    const stored = await appendCapture(p, record);

    expect(stored.createdAt).toBe("2026-08-03T09:15:00.000Z");
    expect(Date.parse(stored.createdAt)).toBe(Date.parse(record.createdAt));
  });
});

describe("revisions", () => {
  it("carries its own capture time and the link to what it came from", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1" });
    await appendCapture(p, original);

    const revision = revisionOf(original, {
      id: "item-2",
      text: "reworded",
      at: "2026-08-04T11:00:00.000Z",
    });
    const stored = await appendCapture(p, revision);

    expect(stored.createdAt).toBe("2026-08-04T11:00:00.000Z");
    expect(stored.contentUpdatedAt).toBeUndefined();
    expect(stored.revisionOf).toBe("item-1");
  });

  it("names itself on the item it came from, and is named by nothing", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1" });
    await appendCapture(p, original);

    expect((await p.item(original.id))?.revisedInto).toEqual([]);

    const revision = revisionOf(original, {
      id: "item-2",
      text: "reworded",
      at: "2026-08-04T11:00:00.000Z",
    });
    await appendCapture(p, revision);

    expect((await p.item(original.id))?.revisedInto).toEqual(["item-2"]);
    expect((await p.item(revision.id))?.revisedInto).toEqual([]);
  });

  it("is read back beside the other revisions of one item", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1" });
    await appendCapture(p, original);

    for (const [id, at] of [
      ["item-2", "2026-08-04T11:00:00.000Z"],
      ["item-3", "2026-08-05T11:00:00.000Z"],
    ] as const) {
      await appendCapture(p, revisionOf(original, { id, text: "again", at }));
    }

    expect((await p.item(original.id))?.revisedInto).toEqual([
      "item-2",
      "item-3",
    ]);
  });

  it("is what a lookup by its own source identity answers with", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1", sourceItemId: "src-a" });
    await appendCapture(p, original);
    await appendCapture(
      p,
      revisionOf(original, {
        id: "item-2",
        text: "reworded",
        at: "2026-08-04T11:00:00.000Z",
      }),
    );

    expect((await p.itemBySourceIdentity(SCRATCHPAD, "src-a"))?.id).toBe(
      "item-1",
    );
    expect((await p.itemBySourceIdentity(SCRATCHPAD, "src-item-2"))?.id).toBe(
      "item-2",
    );
  });

  it("refuses an identity another item already claims", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1", sourceItemId: "src-a" });
    await appendCapture(p, original);

    const revision = capture({
      id: "item-2",
      sourceItemId: "src-a",
      revisionOf: "item-1",
      createdAt: "2026-08-04T11:00:00.000Z",
    });

    await expect(appendCapture(p, revision)).rejects.toThrow(/UNIQUE/);
  });
});

describe("reading several items", () => {
  it("answers in the order asked, each once, leaving out what it does not hold", async () => {
    const { pool: p } = pool();
    const first = capture({ id: "item-1" });
    const second = capture({ id: "item-2" });
    await appendCapture(p, first);
    await appendCapture(p, second);

    const read = await p.items(
      ["item-2", "nowhere", "item-1", "item-2"].map((id) => id as ItemId),
    );

    expect(read.map((item) => item.id)).toEqual(["item-2", "item-1"]);
    expect(read[1]).toEqual(await p.item(first.id));
  });

  it("answers nothing for nothing asked", async () => {
    const { pool: p } = pool();

    expect(await p.items([])).toEqual([]);
  });
});

describe("what an item answers about its assets", () => {
  it("resolves every attachment, in slot order", async () => {
    const { pool: p } = pool();
    await putAssets(
      p,
      asset({ id: "asset-1" as AssetId, filename: "mum.png", bytes: 40 }),
      asset({
        id: "asset-2" as AssetId,
        filename: "notes.txt",
        mime: "text/plain",
        bytes: 7,
      }),
    );
    const record = capture({
      assets: [
        { slot: "001", asset: "asset-2" },
        { slot: "000", asset: "asset-1" },
      ],
    });

    const stored = await appendCapture(p, record);

    expect(stored.assets).toEqual([
      {
        id: "asset-1",
        filename: "mum.png",
        mime: "image/png",
        blob: "blob-abc",
        bytes: 40,
      },
      {
        id: "asset-2",
        filename: "notes.txt",
        mime: "text/plain",
        blob: "blob-abc",
        bytes: 7,
      },
    ]);
  });

  it("omits the field where the payload references none", async () => {
    const { pool: p } = pool();

    const stored = await appendCapture(p, capture());

    expect(Object.hasOwn(stored, "assets")).toBe(false);
  });

  it("answers it per row of the feed", async () => {
    const { pool: p } = pool();
    await putAssets(p, asset({ id: "asset-1" as AssetId }));
    await appendCapture(
      p,
      capture({
        id: "with",
        createdAt: "2026-08-03T09:00:00.000Z",
        assets: [{ slot: "000", asset: "asset-1" }],
      }),
    );
    await appendCapture(
      p,
      capture({ id: "without", createdAt: "2026-07-31T09:00:00.000Z" }),
    );

    const { values } = await p.feed(ALL);

    expect(values.map((item) => item.assets)).toEqual([
      [asset({ id: "asset-1" as AssetId })],
      undefined,
    ]);
  });
});

describe("when an item was processed", () => {
  const BY_PROCESSED = { ...ALL, by: "processed" } as const;
  const minute = (m: number) =>
    `2026-08-03T09:${String(m).padStart(2, "0")}:00.000Z`;

  /** Three captures a minute apart: item-0 oldest. */
  async function captures(p: SqlitePoolStore) {
    await putDestinations(p, destination());
    const items = [0, 1, 2].map((m) =>
      capture({ id: `item-${m}`, createdAt: minute(m) }),
    );
    for (const each of items) await appendCapture(p, each);
    return items;
  }

  async function processedAt(p: SqlitePoolStore, id: string) {
    return (await p.item(id as ItemId))?.processedAt;
  }

  it("is the capture time where nothing has processed an item", async () => {
    const { pool: p } = pool();
    await captures(p);

    expect(await processedAt(p, "item-1")).toBe(minute(1));
    expect(ids((await p.feed(BY_PROCESSED)).values)).toEqual([
      "item-2",
      "item-1",
      "item-0",
    ]);
  });

  it("moves to a routing record's decision, a pending one included, and back when it is removed", async () => {
    const { pool: p } = pool();
    const [first] = await captures(p);
    const record = reserved(first!, { at: minute(10) });
    await p.transaction((tx) => tx.insertRoutingRecord(record));

    expect(await processedAt(p, "item-0")).toBe(minute(10));
    expect(ids((await p.feed(BY_PROCESSED)).values)[0]).toBe("item-0");
    expect(ids((await p.feed(ALL)).values)[0]).toBe("item-2");

    await p.transaction((tx) => tx.removeRoutingRecord(record.id));
    expect(await processedAt(p, "item-0")).toBe(minute(0));
  });

  it("does not move for a delivery landing or a tag", async () => {
    const { pool: p } = pool();
    const [first] = await captures(p);
    const record = reserved(first!, { at: minute(10) });
    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(record);
      await tx.resolveRoutingRecord(record.id, { pointer: "inbox/a.md" });
      await tx.addTag("item-0" as ItemId, {
        name: "kind/quote" as TagName,
        by: { kind: "person" },
        addedAt: at(minute(20)),
      });
    });

    expect(await processedAt(p, "item-0")).toBe(minute(10));
  });

  it("moves to the archiving while archived, and back on unarchiving", async () => {
    const { pool: p } = pool();
    await captures(p);

    await p.transaction((tx) =>
      tx.setArchiveState("item-1" as ItemId, { archivedAt: at(minute(30)) }),
    );
    expect(await processedAt(p, "item-1")).toBe(minute(30));

    await p.transaction((tx) => tx.setArchiveState("item-1" as ItemId));
    expect(await processedAt(p, "item-1")).toBe(minute(1));
  });

  it("moves to a revision made from the item, and never for an amendment", async () => {
    const { pool: p } = pool();
    const [first, second] = await captures(p);

    await p.transaction((tx) =>
      tx.amendItem(
        "item-0" as ItemId,
        first!.payload,
        at(minute(40)),
        undefined,
      ),
    );
    expect(await processedAt(p, "item-0")).toBe(minute(0));

    await appendCapture(
      p,
      revisionOf(second!, { id: "item-3", text: "again", at: minute(50) }),
    );
    expect(await processedAt(p, "item-1")).toBe(minute(50));
    expect(await processedAt(p, "item-3")).toBe(minute(50));
  });

  it("is the latest decision, not the last written", async () => {
    const { pool: p } = pool();
    const [first] = await captures(p);
    await p.transaction(async (tx) => {
      await tx.setArchiveState("item-0" as ItemId, {
        archivedAt: at(minute(30)),
      });
      await tx.insertRoutingRecord(reserved(first!, { at: minute(20) }));
    });

    expect(await processedAt(p, "item-0")).toBe(minute(30));
  });

  it("pages by it across a page boundary, each item once", async () => {
    const { pool: p } = pool();
    const items = await captures(p);
    await p.transaction((tx) =>
      tx.insertRoutingRecord(reserved(items[0]!, { at: minute(10) })),
    );

    const page = { ...BY_PROCESSED, limit: 2 };
    const first = await p.feed(page);
    expect(ids(first.values)).toEqual(["item-0", "item-2"]);
    expect(first.next).toEqual({ at: minute(2), id: "item-2" });
    const second = await p.feed(nextPage(first.next, page));
    expect(ids(second.values)).toEqual(["item-1"]);
    expect(second.next).toBeUndefined();
  });

  it("reads a position from the other key as an instant on its own", async () => {
    const { pool: p } = pool();
    const items = await captures(p);
    await p.transaction((tx) =>
      tx.insertRoutingRecord(reserved(items[0]!, { at: minute(10) })),
    );

    const after = { at: at(minute(5)), id: "item-0" };
    expect(ids((await p.feed({ ...BY_PROCESSED, after })).values)).toEqual([
      "item-2",
      "item-1",
    ]);
    expect(ids((await p.feed({ ...ALL, after })).values)).toEqual([
      "item-2",
      "item-1",
      "item-0",
    ]);
  });
});

describe("whether an item is processed, as the store holds it", () => {
  it("agrees with the rule after every write that can change it", async () => {
    const { pool: p, raw } = pool();
    const disagreeing = () => processedDisagreeing(raw);

    await putDestinations(p, destination());
    const [one, two, three] = ["one", "two", "three"].map((id) =>
      capture({ id }),
    );
    for (const each of [one!, two!, three!]) await appendCapture(p, each);
    expect(disagreeing()).toEqual([]);

    const reservation = reserved(one!);
    await p.transaction((tx) => tx.insertRoutingRecord(reservation));
    expect(disagreeing()).toEqual([]);

    await p.transaction((tx) => tx.resolveRoutingRecord(reservation.id, {}));
    await p.transaction((tx) =>
      tx.setRoutingRecordWithdrawn(reservation.id, at("2026-08-03T11:00:00Z")),
    );
    expect(disagreeing()).toEqual([]);

    await p.transaction((tx) =>
      tx.setRoutingRecordWithdrawn(reservation.id, undefined),
    );
    expect(disagreeing()).toEqual([]);

    const manual = markedProcessed(two!);
    await p.transaction((tx) => tx.insertRoutingRecord(manual));
    await p.transaction((tx) => tx.removeRoutingRecord(manual.id));
    expect(disagreeing()).toEqual([]);

    await p.transaction((tx) =>
      tx.setArchiveState("three" as ItemId, {
        archivedAt: at("2026-08-03T12:00:00Z"),
      }),
    );
    expect(disagreeing()).toEqual([]);

    await p.transaction((tx) => tx.setArchiveState("three" as ItemId));
    expect(disagreeing()).toEqual([]);

    await appendCapture(
      p,
      revisionOf(two!, {
        id: "four",
        text: "again",
        at: "2026-08-03T13:00:00Z",
      }),
    );
    expect(disagreeing()).toEqual([]);

    const states = raw
      .prepare(`SELECT id, processed FROM items ORDER BY id`)
      .all();
    expect(states).toEqual([
      { id: "four", processed: 0 },
      { id: "one", processed: 1 },
      { id: "three", processed: 0 },
      { id: "two", processed: 1 },
    ]);
  });

  it("is what the queue and its count read, rather than the tables", async () => {
    const { pool: p, raw, cleanup } = store();
    try {
      await minutelyItems(p, 3);
      raw.exec(`UPDATE items SET processed = 1 WHERE id = 'item-1'`);

      expect(ids((await p.queue(ALL_OLDEST)).values)).toEqual([
        "item-0",
        "item-2",
      ]);
      expect(await p.counts()).toEqual({ queue: 2 });
    } finally {
      await cleanup({ wroteRows: true });
    }
  });
});

describe("the sources in use", () => {
  it("counts what each captured, most recently captured first", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      capture({
        id: "item-1",
        source: SCRATCHPAD,
        createdAt: "2026-08-03T09:00:00.000Z",
      }),
    );
    await appendCapture(
      p,
      capture({
        id: "item-2",
        source: SCRATCHPAD,
        createdAt: "2026-08-03T11:00:00.000Z",
      }),
    );
    await appendCapture(
      p,
      capture({
        id: "item-3",
        source: "memos" as SourceId,
        createdAt: "2026-08-03T10:00:00.000Z",
      }),
    );

    expect(await p.sourcesInUse()).toEqual([
      {
        id: SCRATCHPAD,
        items: 2,
        unprocessed: 2,
        lastCapturedAt: "2026-08-03T11:00:00.000Z",
      },
      {
        id: "memos",
        items: 1,
        unprocessed: 1,
        lastCapturedAt: "2026-08-03T10:00:00.000Z",
      },
    ]);
  });

  /**
   * A source is discovered from the items it captured, so one whose items have
   * all gone is not a source the pool has anything to say about.
   */
  it("answers nothing at all for a pool holding no items", async () => {
    const { pool: p } = pool();

    expect(await p.sourcesInUse()).toEqual([]);
  });

  it("stops answering for a source whose every item was purged", async () => {
    const { pool: p, raw } = pool();
    await appendCapture(p, capture({ id: "item-1", source: SCRATCHPAD }));
    await appendCapture(
      p,
      capture({ id: "item-2", source: "memos" as SourceId }),
    );

    raw.prepare("DELETE FROM items WHERE source_id = ?").run("memos");

    expect((await p.sourcesInUse()).map((use) => use.id)).toEqual([SCRATCHPAD]);
  });

  it("orders by capture time, not by arrival", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      capture({
        id: "item-1",
        source: SCRATCHPAD,
        createdAt: "2026-08-03T11:00:00.000Z",
      }),
    );
    await appendCapture(
      p,
      capture({
        id: "item-2",
        source: "memos" as SourceId,
        createdAt: "2026-07-31T09:00:00.000Z",
      }),
    );

    expect((await p.sourcesInUse()).map((use) => use.id)).toEqual([
      SCRATCHPAD,
      "memos",
    ]);
  });
});
