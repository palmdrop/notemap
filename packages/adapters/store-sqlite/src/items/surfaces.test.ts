import type {
  CapabilityName,
  DestinationId,
  Item,
  ItemId,
  OrderedPage,
  Page,
  Position,
  RoutingRecord,
  SourceId,
  FeedFilter,
  TagAgent,
  Timestamp,
} from "@notemap/core";
import { tagFilter } from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "../store";
import {
  appendCapture,
  at,
  capture,
  destination,
  markedProcessed,
  putDestinations,
  reserved,
  revisionOf,
  SCRATCHPAD,
  store,
  VAULT,
  TEXT,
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

describe("the feed", () => {
  it("reads newest first when asked to", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      capture({ id: "older", createdAt: "2026-07-31T09:00:00.000Z" }),
    );
    await appendCapture(
      p,
      capture({ id: "newer", createdAt: "2026-08-03T09:00:00.000Z" }),
    );

    expect(ids((await p.feed(ALL)).values)).toEqual(["newer", "older"]);
  });

  it("orders by capture time, not by arrival", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      capture({ id: "recent", createdAt: "2026-08-03T09:00:00.000Z" }),
    );
    await appendCapture(
      p,
      capture({ id: "backdated", createdAt: "2026-07-31T09:00:00.000Z" }),
    );

    expect(ids((await p.feed(ALL)).values)).toEqual(["recent", "backdated"]);
  });

  it("reads oldest first when asked to", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      capture({ id: "older", createdAt: "2026-07-31T09:00:00.000Z" }),
    );
    await appendCapture(
      p,
      capture({ id: "newer", createdAt: "2026-08-03T09:00:00.000Z" }),
    );

    const page: OrderedPage = { limit: 50, order: "oldest-first" };
    expect(ids((await p.feed(page)).values)).toEqual(["older", "newer"]);
  });

  it("pages across an item and its revision, each at its own time", async () => {
    const { pool: p } = pool();
    const original = capture({
      id: "item-0",
      createdAt: "2026-08-03T09:00:00.000Z",
    });
    await appendCapture(p, original);
    await appendCapture(
      p,
      capture({ id: "item-1", createdAt: "2026-08-03T09:30:00.000Z" }),
    );
    await appendCapture(
      p,
      revisionOf(original, {
        id: "revision",
        text: "reworded",
        at: "2026-08-03T10:00:00.000Z",
      }),
    );

    const oldest: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.feed(oldest);
    const second = await p.feed(nextPage(first.next, oldest));

    expect(ids(first.values)).toEqual(["item-0", "item-1"]);
    expect(ids(second.values)).toEqual(["revision"]);
  });

  it("orders timestamps of differing precision correctly", async () => {
    const { pool: p } = pool();
    // As text these sort "00.500Z" < "00Z" < "01Z", which is not their order.
    const spellings = [
      ["b", "2026-08-03T09:00:00.500Z"],
      ["a", "2026-08-03T09:00:00Z"],
      ["c", "2026-08-03T09:00:01Z"],
    ] as const;

    for (const [id, createdAt] of spellings) {
      await appendCapture(p, capture({ id, createdAt }));
    }

    const page: OrderedPage = { limit: 50, order: "oldest-first" };
    expect(ids((await p.feed(page)).values)).toEqual(["a", "b", "c"]);
  });

  it("breaks a tie on capture time by id, without repeating or dropping", async () => {
    const { pool: p } = pool();
    // Same instant for all three, so only the id tie-break orders them.
    for (const id of ["c", "a", "b"]) {
      await appendCapture(
        p,
        capture({ id, createdAt: "2026-08-03T09:00:00.000Z" }),
      );
    }

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.feed(page);
    const second = await p.feed(nextPage(first.next, page));

    expect([...ids(first.values), ...ids(second.values)]).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("paginates through positions and stops without a trailing empty page", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.feed(page);
    expect(ids(first.values)).toEqual(["item-0", "item-1"]);

    const second = await p.feed(nextPage(first.next, page));
    expect(ids(second.values)).toEqual(["item-2", "item-3"]);

    const third = await p.feed(nextPage(second.next, page));
    expect(ids(third.values)).toEqual(["item-4"]);
    expect(third.next).toBeUndefined();
  });

  it("paginates newest-first without repeating or skipping", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "newest-first" };
    const first = await p.feed(page);
    const second = await p.feed(nextPage(first.next, page));
    const third = await p.feed(nextPage(second.next, page));

    expect([
      ...ids(first.values),
      ...ids(second.values),
      ...ids(third.values),
    ]).toEqual(["item-4", "item-3", "item-2", "item-1", "item-0"]);
  });

  it("reads either order from one position, since it names a place", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    // The position after ["item-4", "item-3"], read from the newest end.
    const newest = await p.feed({ limit: 2, order: "newest-first" });
    const from = newest.next;

    expect(
      ids(
        (await p.feed(nextPage(from, { limit: 2, order: "newest-first" })))
          .values,
      ),
    ).toEqual(["item-2", "item-1"]);
    expect(
      ids(
        (await p.feed(nextPage(from, { limit: 2, order: "oldest-first" })))
          .values,
      ),
    ).toEqual(["item-4"]);
  });

  it("continues from a position whose row is gone", async () => {
    const { pool: p, raw } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "newest-first" };
    const first = await p.feed(page);
    // The row the position names, purged between the two reads. A position is
    // compared against, never looked up, so the next page is unaffected.
    raw.prepare("DELETE FROM items WHERE id = ?").run("item-3");

    const second = await p.feed(nextPage(first.next, page));
    expect(ids(second.values)).toEqual(["item-2", "item-1"]);
  });

  it("takes a bare timestamp as a coarse entry point", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 50, order: "oldest-first" };
    const from: Position = { at: at("2026-08-03T09:02:00.000Z") };

    expect(ids((await p.feed({ ...page, after: from })).values)).toEqual([
      "item-3",
      "item-4",
    ]);
  });

  it("skips rows sharing the instant a bare timestamp names", async () => {
    const { pool: p } = pool();
    const shared = "2026-08-03T09:00:00.000Z";
    for (const id of ["a", "b"]) {
      await appendCapture(p, capture({ id, createdAt: shared }));
    }
    await appendCapture(
      p,
      capture({ id: "c", createdAt: "2026-08-03T09:01:00.000Z" }),
    );

    // The cost of an entry point that names no row: the bound is strict on time
    // alone, so both rows at that instant fall outside it.
    const from: Position = { at: at(shared) };
    const page: OrderedPage = { limit: 50, order: "oldest-first", after: from };

    expect(ids((await p.feed(page)).values)).toEqual(["c"]);
  });

  it("refuses a position that names no instant, rather than reading from zero", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture());

    await expect(
      p.feed({
        limit: 1,
        order: "newest-first",
        after: { at: "half past four" as Timestamp },
      }),
    ).rejects.toThrow(/not a parseable timestamp/);
  });

  it("refuses a limit that is not a positive count", async () => {
    const { pool: p } = pool();
    await expect(p.feed({ limit: 0, order: "newest-first" })).rejects.toThrow(
      /positive integer/,
    );
  });

  it("hands back an empty slice for an empty pool", async () => {
    const { pool: p } = pool();
    expect(await p.feed(ALL)).toEqual({ values: [] });
  });
});

describe("the queue and the archive", () => {
  const OLDEST_FIRST: OrderedPage = { limit: 50, order: "oldest-first" };
  const NEWEST_FIRST: OrderedPage = { limit: 50, order: "newest-first" };

  /** Sets or clears archive state the way core's archive and unarchive do. */
  function setArchived(
    p: SqlitePoolStore,
    item: string,
    state?: { archivedAt: string; reason?: string },
  ): Promise<Item> {
    return p.transaction(async (tx) =>
      tx.setArchiveState(
        item as ItemId,
        state === undefined
          ? undefined
          : {
              archivedAt: at(state.archivedAt),
              ...(state.reason === undefined ? {} : { reason: state.reason }),
            },
      ),
    );
  }

  function markProcessed(
    p: SqlitePoolStore,
    record: RoutingRecord,
  ): Promise<void> {
    return p.transaction((tx) => tx.insertRoutingRecord(record));
  }

  it("holds every unprocessed item, oldest first", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-0",
      "item-1",
      "item-2",
    ]);
  });

  it("answers the same items from the other end when asked", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);

    const oldest = ids((await p.queue(OLDEST_FIRST)).values);
    const newest = ids((await p.queue(NEWEST_FIRST)).values);

    expect(newest).toEqual([...oldest].reverse());
  });

  it("continues either order from one position", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 4);

    const oldest = await p.queue({ limit: 2, order: "oldest-first" });
    const from = oldest.next;
    if (from === undefined) throw new Error("expected another page");

    // The same place, read both ways: forward finds what is left, backward
    // finds what the first page already handed out.
    expect(
      ids(
        (await p.queue({ limit: 50, order: "oldest-first", after: from }))
          .values,
      ),
    ).toEqual(["item-2", "item-3"]);
    expect(
      ids(
        (await p.queue({ limit: 50, order: "newest-first", after: from }))
          .values,
      ),
    ).toEqual(["item-0"]);
  });

  it("orders by capture time, so a revision arrives at the newest end", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);
    const original = capture({
      id: "item-0",
      createdAt: "2026-08-03T09:00:00.000Z",
    });
    await appendCapture(
      p,
      revisionOf(original, {
        id: "revision",
        text: "reworded",
        at: "2026-08-03T11:00:00.000Z",
      }),
    );

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-1",
      "item-2",
      "revision",
    ]);
  });

  it("does not reorder under an amendment", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);

    await p.transaction((tx) =>
      tx.amendItem(
        "item-0" as ItemId,
        {
          type: TEXT,
          content: { text: "reworded in place" },
          metadata: {},
          assets: [],
        },
        at("2026-08-03T11:00:00.000Z"),
        undefined,
      ),
    );

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-0",
      "item-1",
      "item-2",
    ]);
  });

  it("moves an archived item out of the queue and into the archive", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);

    await setArchived(p, "item-1", {
      archivedAt: "2026-08-03T12:00:00.000Z",
      reason: "noise",
    });

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-0",
      "item-2",
    ]);
    expect(ids((await p.archived(OLDEST_FIRST)).values)).toEqual(["item-1"]);
  });

  it("returns an unarchived item to its original position", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);
    const before = ids((await p.queue(OLDEST_FIRST)).values);

    await setArchived(p, "item-1", { archivedAt: "2026-08-03T12:00:00.000Z" });
    await setArchived(p, "item-1", undefined);

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual(before);
    expect((await p.archived(OLDEST_FIRST)).values).toEqual([]);
    expect((await p.item("item-1" as ItemId))?.archived).toBeUndefined();
  });

  it("drops an item holding a routing record, archived or not", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);
    const routed = capture({ id: "item-1" });

    await markProcessed(p, markedProcessed(routed));

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-0",
      "item-2",
    ]);
    expect((await p.archived(OLDEST_FIRST)).values).toEqual([]);
  });

  it("keeps a routed *and* archived item in the archive alone", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 2);
    const both = capture({ id: "item-0" });

    await markProcessed(p, markedProcessed(both));
    await setArchived(p, "item-0", { archivedAt: "2026-08-03T12:00:00.000Z" });

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual(["item-1"]);
    expect(ids((await p.archived(OLDEST_FIRST)).values)).toEqual(["item-0"]);
  });

  /** Counted by the queue's own rule, so the count and the pages cannot disagree. */
  it("counts what the queue holds, and nothing it does not", async () => {
    const { pool: p } = pool();
    expect(await p.counts()).toEqual({ queue: 0 });

    await minutelyItems(p, 4);
    await markProcessed(p, markedProcessed(capture({ id: "item-1" })));
    await setArchived(p, "item-2", { archivedAt: "2026-08-03T12:00:00.000Z" });

    expect(await p.counts()).toEqual({ queue: 2 });
    expect((await p.queue(OLDEST_FIRST)).values).toHaveLength(2);
  });

  it("counts what was captured from a time on, wherever it went since", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 4);
    await setArchived(p, "item-3", { archivedAt: "2026-08-03T12:00:00.000Z" });

    expect(await p.counts("2026-08-03T09:02:00.000Z" as Timestamp)).toEqual({
      queue: 3,
      captured: 2,
    });
  });

  it("counts no revision as a capture, though it is an item of its own", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 2);
    await appendCapture(
      p,
      revisionOf(capture({ id: "item-0" }), {
        id: "revision",
        text: "reworded",
        at: "2026-08-03T10:00:00.000Z",
      }),
    );

    expect(
      (await p.counts("2026-08-03T09:00:00.000Z" as Timestamp)).captured,
    ).toBe(2);
  });

  it("shows an item something was revised from on neither surface", async () => {
    const { pool: p } = pool();
    const original = capture({ id: "item-1" });
    await appendCapture(p, original);
    await appendCapture(
      p,
      revisionOf(original, {
        id: "revision",
        text: "reworded",
        at: "2026-08-04T11:00:00.000Z",
      }),
    );

    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual(["revision"]);
    expect((await p.archived(OLDEST_FIRST)).values).toEqual([]);
  });

  it("paginates without a trailing empty page", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.queue(page);
    const second = await p.queue(nextPage(first.next, page));
    const third = await p.queue(nextPage(second.next, page));

    expect(
      [first, second, third].flatMap((slice) => ids(slice.values)),
    ).toEqual(["item-0", "item-1", "item-2", "item-3", "item-4"]);
    expect(third.next).toBeUndefined();
  });

  it("neither skips nor repeats a row when a capture arrives mid-read", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 4);

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.queue(page);
    // New work lands ahead of an oldest-first reader, which is what makes the
    // keyset sound although the queue reorders under it.
    await appendCapture(
      p,
      capture({ id: "arrived", createdAt: "2026-08-03T09:30:00.000Z" }),
    );
    const second = await p.queue(nextPage(first.next, page));
    const third = await p.queue(nextPage(second.next, page));

    expect(
      [first, second, third].flatMap((slice) => ids(slice.values)),
    ).toEqual(["item-0", "item-1", "item-2", "item-3", "arrived"]);
    expect(third.next).toBeUndefined();
  });

  it("breaks a tie on content time by id, without repeating or dropping", async () => {
    const { pool: p } = pool();
    // One instant for all three, so only the id tie-break orders them.
    for (const id of ["c", "a", "b"]) {
      await appendCapture(
        p,
        capture({ id, createdAt: "2026-08-03T09:00:00.000Z" }),
      );
    }

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.queue(page);
    const second = await p.queue(nextPage(first.next, page));

    expect([...ids(first.values), ...ids(second.values)]).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(second.next).toBeUndefined();
  });

  it("misses a row unarchived behind the reader, and hands it to the next read", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 4);
    await setArchived(p, "item-1", { archivedAt: "2026-08-03T12:00:00.000Z" });

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.queue(page);
    // Unarchiving restores the content time the item left with, which is behind
    // a reader that has already paged past it.
    await setArchived(p, "item-1", undefined);
    const second = await p.queue(nextPage(first.next, page));

    expect([first, second].flatMap((slice) => ids(slice.values))).toEqual([
      "item-0",
      "item-2",
      "item-3",
    ]);
    expect(second.next).toBeUndefined();
    expect(ids((await p.queue(OLDEST_FIRST)).values)).toEqual([
      "item-0",
      "item-1",
      "item-2",
      "item-3",
    ]);
  });

  it("takes a bare timestamp as a coarse entry point", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const from: Position = { at: at("2026-08-03T09:02:00.000Z") };

    expect(
      ids(
        (await p.queue({ limit: 50, order: "oldest-first", after: from }))
          .values,
      ),
    ).toEqual(["item-3", "item-4"]);
  });

  it("hands back an empty slice once the queue has drained", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 2);

    await setArchived(p, "item-0", { archivedAt: "2026-08-03T12:00:00.000Z" });
    await markProcessed(p, markedProcessed(capture({ id: "item-1" })));

    expect(await p.queue(OLDEST_FIRST)).toEqual({ values: [] });
  });
});

describe("a tag filter", () => {
  const PERSON: TagAgent = { kind: "person" };

  function tagged(id: string, names: readonly string[], minute: number) {
    const at = `2026-08-03T09:0${minute}:00.000Z`;
    return capture({
      id,
      createdAt: at,
      tags: names.map((name) => ({ name, by: PERSON, addedAt: at })),
    });
  }

  function only(...names: readonly string[]): FeedFilter {
    const filter = tagFilter(names);
    if (filter.kind === "refused") throw new Error("expected a filter");
    return { tags: filter.value };
  }

  /** Four items, of which the ones carrying both tags are 1 and 3. */
  async function classified(p: SqlitePoolStore): Promise<void> {
    await appendCapture(p, tagged("item-0", ["kind/quote"], 0));
    await appendCapture(p, tagged("item-1", ["kind/quote", "project/a"], 1));
    await appendCapture(p, tagged("item-2", ["project/a"], 2));
    await appendCapture(
      p,
      tagged("item-3", ["project/a", "kind/quote", "lang/sv"], 3),
    );
  }

  it("reads the feed through every tag it names", async () => {
    const { pool: p } = pool();
    await classified(p);

    expect(ids((await p.feed(ALL, only("kind/quote"))).values)).toEqual([
      "item-3",
      "item-1",
      "item-0",
    ]);
    expect(
      ids((await p.feed(ALL, only("kind/quote", "project/a"))).values),
    ).toEqual(["item-3", "item-1"]);
  });

  it("reads the queue and the archive through it, on top of what each holds", async () => {
    const { pool: p } = pool();
    await classified(p);
    await p.transaction((tx) =>
      tx.setArchiveState("item-1" as ItemId, {
        archivedAt: at("2026-08-03T12:00:00.000Z"),
      }),
    );

    expect(ids((await p.queue(ALL_OLDEST, only("project/a"))).values)).toEqual([
      "item-2",
      "item-3",
    ]);
    expect(
      ids((await p.archived(ALL_OLDEST, only("project/a"))).values),
    ).toEqual(["item-1"]);
  });

  it("pages a filtered read from a position, in either order", async () => {
    const { pool: p } = pool();
    await classified(p);
    const filter = only("kind/quote");

    const newest = await p.feed({ ...ALL, limit: 2 }, filter);
    expect(ids(newest.values)).toEqual(["item-3", "item-1"]);
    const older = await p.feed(
      nextPage(newest.next, { ...ALL, limit: 2 }),
      filter,
    );
    expect(ids(older.values)).toEqual(["item-0"]);
    expect(older.next).toBeUndefined();

    const oldest = await p.queue({ ...ALL_OLDEST, limit: 1 }, filter);
    expect(ids(oldest.values)).toEqual(["item-0"]);
    const newer = await p.queue(
      nextPage(oldest.next, { ...ALL_OLDEST, limit: 5 }),
      filter,
    );
    expect(ids(newer.values)).toEqual(["item-1", "item-3"]);
  });

  it("answers an empty page for a tag nothing carries", async () => {
    const { pool: p } = pool();
    await classified(p);

    expect((await p.feed(ALL, only("kind/nothing"))).values).toEqual([]);
  });

  it("reads an empty filter as the whole surface", async () => {
    const { pool: p } = pool();
    await classified(p);

    expect((await p.feed(ALL, only())).values).toHaveLength(4);
  });
});

describe("a feed filter by state, destination and source", () => {
  const MEMOS = "memos" as SourceId;
  const OTHER = "other" as DestinationId;

  function item(id: string, minute: number, source?: SourceId) {
    return capture({
      id,
      createdAt: `2026-08-03T09:0${minute}:00.000Z`,
      ...(source === undefined ? {} : { source }),
    });
  }

  /**
   * 0 unprocessed; 1 reserved to the vault; 2 archived and reserved elsewhere;
   * 3 revised into 4, both through memos; 5 marked by hand.
   */
  async function decided(p: SqlitePoolStore): Promise<void> {
    await putDestinations(p, destination(), destination({ id: OTHER }));
    const items = [
      item("item-0", 0),
      item("item-1", 1),
      item("item-2", 2),
      item("item-3", 3, MEMOS),
      { ...item("item-4", 4, MEMOS), revisionOf: "item-3" as ItemId },
      item("item-5", 5),
    ];
    for (const each of items) await appendCapture(p, each);
    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(reserved(items[1]!));
      await tx.insertRoutingRecord({
        ...reserved(items[2]!),
        target: {
          kind: "destination",
          destination: OTHER,
          capability: "create-note" as CapabilityName,
          arguments: {},
        },
      });
      await tx.setArchiveState("item-2" as ItemId, {
        archivedAt: at("2026-08-03T12:00:00.000Z"),
      });
      await tx.insertRoutingRecord(markedProcessed(items[5]!));
    });
  }

  async function read(p: SqlitePoolStore, filter: FeedFilter) {
    return ids((await p.feed(ALL, filter)).values);
  }

  it("reads any one of the states it names", async () => {
    const { pool: p } = pool();
    await decided(p);

    expect(await read(p, { states: ["unprocessed"] })).toEqual([
      "item-4",
      "item-0",
    ]);
    expect(await read(p, { states: ["routed"] })).toEqual([
      "item-5",
      "item-2",
      "item-1",
    ]);
    expect(await read(p, { states: ["archived"] })).toEqual(["item-2"]);
    expect(await read(p, { states: ["revised"] })).toEqual(["item-3"]);
    expect(await read(p, { states: ["archived", "revised"] })).toEqual([
      "item-3",
      "item-2",
    ]);
  });

  it("reads the items routed to any destination it names, and no mark by hand", async () => {
    const { pool: p } = pool();
    await decided(p);

    expect(await read(p, { destinations: [VAULT] })).toEqual(["item-1"]);
    expect(await read(p, { destinations: [VAULT, OTHER] })).toEqual([
      "item-2",
      "item-1",
    ]);
    expect(
      await read(p, { destinations: ["nowhere" as DestinationId] }),
    ).toEqual([]);
  });

  it("reads the items captured through any source it names", async () => {
    const { pool: p } = pool();
    await decided(p);

    expect(await read(p, { sources: [MEMOS] })).toEqual(["item-4", "item-3"]);
    expect(await read(p, { sources: [MEMOS, SCRATCHPAD] })).toHaveLength(6);
  });

  it("holds every kind it names at once", async () => {
    const { pool: p } = pool();
    await decided(p);

    expect(
      await read(p, { states: ["unprocessed"], sources: [MEMOS] }),
    ).toEqual(["item-4"]);
    expect(
      await read(p, { states: ["routed"], destinations: [OTHER] }),
    ).toEqual(["item-2"]);
    expect(
      await read(p, { states: ["revised"], sources: [SCRATCHPAD] }),
    ).toEqual([]);
  });

  it("reads the queue and the archive through a source", async () => {
    const { pool: p } = pool();
    await decided(p);

    expect(
      ids((await p.queue(ALL_OLDEST, { sources: [MEMOS] })).values),
    ).toEqual(["item-4"]);
    expect(
      ids((await p.archived(ALL_OLDEST, { sources: [SCRATCHPAD] })).values),
    ).toEqual(["item-2"]);
  });
});
