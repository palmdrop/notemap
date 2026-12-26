import type {
  Action,
  ItemId,
  OrderedPage,
  Page,
  Position,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "../store";
import { appendCapture, at, capture, captured, store } from "#testing/fixture";

/** The store has no default order, so every read here names one. */
const ALL: OrderedPage = { limit: 50, order: "newest-first" };
const ALL_OLDEST: OrderedPage = { limit: 50, order: "oldest-first" };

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

describe("the action log", () => {
  const subjects = (slice: { values: readonly Action[] }) =>
    slice.values.map((action) => action.subject);

  it("filters by subject, and returns everything without a filter", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1" }));
    await appendCapture(p, capture({ id: "item-2" }));

    expect(
      (await p.actions({ item: "item-1" as ItemId }, ALL)).values,
    ).toHaveLength(1);
    expect((await p.actions({}, ALL)).values).toHaveLength(2);
  });

  it("reads from whichever end it is told to", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 3);

    expect(subjects(await p.actions({}, ALL))).toEqual([
      "item-2",
      "item-1",
      "item-0",
    ]);
    expect(subjects(await p.actions({}, ALL_OLDEST))).toEqual([
      "item-0",
      "item-1",
      "item-2",
    ]);
  });

  it("paginates through positions, oldest first", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "oldest-first" };
    const first = await p.actions({}, page);
    const second = await p.actions({}, nextPage(first.next, page));
    const third = await p.actions({}, nextPage(second.next, page));

    expect([first, second, third].flatMap(subjects)).toEqual([
      "item-0",
      "item-1",
      "item-2",
      "item-3",
      "item-4",
    ]);
    expect(third.next).toBeUndefined();
  });

  it("paginates newest first without repeating or skipping", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    const page: OrderedPage = { limit: 2, order: "newest-first" };
    const first = await p.actions({}, page);
    const second = await p.actions({}, nextPage(first.next, page));
    const third = await p.actions({}, nextPage(second.next, page));

    expect([first, second, third].flatMap(subjects)).toEqual([
      "item-4",
      "item-3",
      "item-2",
      "item-1",
      "item-0",
    ]);
    expect(third.next).toBeUndefined();
  });

  it("reads either order from one position, since it names a place", async () => {
    const { pool: p } = pool();
    await minutelyItems(p, 5);

    // The position after the two newest entries.
    const newest = await p.actions({}, { limit: 2, order: "newest-first" });
    const from = newest.next;

    expect(
      subjects(
        await p.actions(
          {},
          nextPage(from, { limit: 2, order: "newest-first" }),
        ),
      ),
    ).toEqual(["item-2", "item-1"]);
    expect(
      subjects(
        await p.actions(
          {},
          nextPage(from, { limit: 2, order: "oldest-first" }),
        ),
      ),
    ).toEqual(["item-4"]);
  });

  it("keeps the subject filter across a page boundary", async () => {
    const { pool: p } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);
    // A second entry about the same item, and one about another, so a page
    // continued from a position has both to exclude.
    await appendCapture(p, capture({ id: "item-2" }));
    await p.transaction(async (tx) => {
      await tx.appendAction({
        ...captured(record, "action-later"),
        at: at("2026-08-03T10:00:00.000Z"),
      });
    });

    const filter = { item: "item-1" as ItemId };
    const page: OrderedPage = { limit: 1, order: "oldest-first" };
    const first = await p.actions(filter, page);
    const second = await p.actions(filter, nextPage(first.next, page));

    expect(second.values.map((action) => action.id)).toEqual(["action-later"]);
    expect(second.next).toBeUndefined();

    const newest = await p.actions(filter, { ...page, order: "newest-first" });
    expect(newest.values.map((action) => action.id)).toEqual(["action-later"]);
  });

  it("answers for a subject the pool no longer holds", async () => {
    const { pool: p, raw } = pool();
    const record = capture({ id: "item-1" });
    await appendCapture(p, record);

    // What a purge leaves behind: the item is gone, its entries are not. The
    // table carries no foreign key precisely so that this read still works.
    raw.prepare("DELETE FROM items WHERE id = ?").run(record.id);

    expect(await p.item(record.id)).toBeUndefined();
    expect(subjects(await p.actions({ item: record.id }, ALL))).toEqual([
      "item-1",
    ]);
  });
});
