import type {
  DestinationId,
  OrderedPage,
  RoutingRecordId,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import {
  appendCapture,
  capture,
  destination,
  frecencyAt,
  markedProcessed,
  putDestinations,
  reserved,
  store,
  VAULT,
} from "#testing/fixture";

const ALL: OrderedPage = { limit: 50, order: "oldest-first" };
const BOARD = "board" as DestinationId;

const open: (() => Promise<void>)[] = [];

function pool() {
  const opened = store();
  open.push(opened.cleanup);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((cleanup) => cleanup()));
});

/** item-1 marked to the vault, item-2 to words of a person's own, item-3 by hand. */
async function marked() {
  const opened = pool();
  const p = opened.pool;
  await putDestinations(
    p,
    destination(),
    destination({ id: BOARD, name: "Board" }),
  );
  const items = ["item-1", "item-2", "item-3"].map((id) => capture({ id }));
  for (const each of items) await appendCapture(p, each);
  await p.transaction(async (tx) => {
    await tx.insertRoutingRecord(
      markedProcessed(items[0]!, {
        place: { destination: VAULT },
        note: "margins of p.12",
      }),
    );
    await tx.insertRoutingRecord(
      markedProcessed(items[1]!, { place: { words: "obsidian" } }),
    );
    await tx.insertRoutingRecord(markedProcessed(items[2]!));
  });
  return opened;
}

describe("a Manual mark's place", () => {
  it("reads back as it was written: a destination, words, or by hand", async () => {
    const { pool: p } = await marked();

    const targets = await Promise.all(
      ["item-1", "item-2", "item-3"].map(
        async (id) => (await p.routingRecords(id as never))[0]?.target,
      ),
    );

    expect(targets).toEqual([
      {
        kind: "user",
        place: { destination: VAULT },
        note: "margins of p.12",
      },
      { kind: "user", place: { words: "obsidian" } },
      { kind: "user" },
    ]);
  });

  it("is in the routing summary where it names a destination", async () => {
    const { pool: p } = await marked();

    const to = await Promise.all(
      ["item-1", "item-2", "item-3"].map(
        async (id) => (await p.item(id as never))?.routing?.to,
      ),
    );

    expect(to).toEqual([
      [{ kind: "user", destination: VAULT }],
      [{ kind: "user" }],
      [{ kind: "user" }],
    ]);
  });

  it("names a destination once in the summary, apart from a mark by hand", async () => {
    const { pool: p } = pool();
    await putDestinations(p, destination());
    const item = capture({ id: "item-1" });
    await appendCapture(p, item);
    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(reserved(item, { id: "routing-1" }));
      await tx.insertRoutingRecord(
        markedProcessed(item, {
          id: "routing-2",
          place: { destination: VAULT },
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(item, {
          id: "routing-3",
          place: { destination: VAULT },
        }),
      );
      await tx.insertRoutingRecord(markedProcessed(item, { id: "routing-4" }));
    });

    expect((await p.item(item.id))?.routing?.to).toEqual([
      { kind: "destination", destination: VAULT },
      { kind: "user", destination: VAULT },
      { kind: "user" },
    ]);
  });

  it("counts as gone there for the destination filter", async () => {
    const { pool: p } = await marked();

    const read = async (destinations: DestinationId[]) =>
      (await p.feed(ALL, { destinations })).values.map((item) => item.id);

    expect(await read([VAULT])).toEqual(["item-1"]);
    expect(await read([BOARD])).toEqual([]);
  });

  it("keeps the destination it names from being deleted", async () => {
    const { pool: p } = await marked();

    expect(await p.destinationEverNamed(VAULT)).toBe(true);
    expect(await p.destinationEverNamed(BOARD)).toBe(false);
    await expect(
      p.transaction((tx) => tx.deleteDestination(VAULT)),
    ).rejects.toThrow(/FOREIGN KEY/i);
  });

  it("counts as a use of the destination it names when the list is ordered by frecency", async () => {
    const { pool: p } = await marked();

    const ranked = await p.destinations(frecencyAt("2026-08-04T10:00:00.000Z"));

    expect(ranked.map((each) => each.id)).toEqual([VAULT, BOARD]);
  });

  it("is no remembered place of the destination it names", async () => {
    const { pool: p } = await marked();

    const remembered = await p.remembered(
      { destination: VAULT, capability: "create-note" as never, field: "path" },
      { by: "name" },
    );

    expect(remembered.places).toEqual([]);
  });

  it("is refused by the database on a delivery's record", async () => {
    const { pool: p, raw } = await marked();
    raw.exec("PRAGMA foreign_keys = ON");
    const item = capture({ id: "item-4" });
    await appendCapture(p, item);
    await p.transaction((tx) => tx.insertRoutingRecord(reserved(item)));

    expect(() =>
      raw.exec(
        `UPDATE routing_records SET place_words = 'obsidian' WHERE id = 'routing-item-4'`,
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      raw.exec(
        `UPDATE routing_records SET place_destination = 'vault' WHERE id = 'routing-item-4'`,
      ),
    ).toThrow(/CHECK/);
    expect(() =>
      raw.exec(
        `UPDATE routing_records SET place_words = 'obsidian' WHERE id = 'routing-item-1'`,
      ),
    ).toThrow(/CHECK/);
  });
});

describe("amending a Manual mark", () => {
  it("replaces its place and note whole", async () => {
    const { pool: p } = await marked();
    const id = "routing-item-1" as RoutingRecordId;

    await p.transaction((tx) =>
      tx.amendManualMark(id, { kind: "user", place: { words: "obsidian" } }),
    );

    expect((await p.routingRecord(id))?.target).toEqual({
      kind: "user",
      place: { words: "obsidian" },
    });
    expect((await p.item("item-1" as never))?.routing?.to).toEqual([
      { kind: "user" },
    ]);
  });

  it("throws on a delivery's record, and on one that is not there", async () => {
    const { pool: p } = await marked();
    const item = capture({ id: "item-4" });
    await appendCapture(p, item);
    await p.transaction((tx) => tx.insertRoutingRecord(reserved(item)));

    await expect(
      p.transaction((tx) =>
        tx.amendManualMark("routing-item-4" as RoutingRecordId, {
          kind: "user",
        }),
      ),
    ).rejects.toThrow(/not a Manual mark/);
    await expect(
      p.transaction((tx) =>
        tx.amendManualMark("nowhere" as RoutingRecordId, { kind: "user" }),
      ),
    ).rejects.toThrow(/no routing record/);
  });
});

describe("the words Manual marks went to", () => {
  it("answers each once, with how many marks said it, the used lately first", async () => {
    const { pool: p } = pool();
    const items = ["item-1", "item-2", "item-3", "item-4"].map((id) =>
      capture({ id }),
    );
    for (const each of items) await appendCapture(p, each);
    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(
        markedProcessed(items[0]!, {
          place: { words: "obsidian" },
          at: "2026-07-01T10:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(items[1]!, {
          place: { words: "obsidian" },
          at: "2026-07-02T10:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(items[2]!, {
          place: { words: "Apple Notes" },
          at: "2026-08-03T10:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(markedProcessed(items[3]!));
    });

    const lately = await p.markWords(frecencyAt("2026-08-04T10:00:00.000Z"));
    const named = await p.markWords({ by: "name" });

    expect(lately).toEqual({
      truncated: false,
      places: [
        { value: "Apple Notes", uses: 1, lastAt: "2026-08-03T10:00:00.000Z" },
        { value: "obsidian", uses: 2, lastAt: "2026-07-02T10:00:00.000Z" },
      ],
    });
    expect(named.places.map((place) => place.value)).toEqual([
      "Apple Notes",
      "obsidian",
    ]);
  });

  it("answers spellings that fold alike once, as the one most marks used, with every use", async () => {
    const { pool: p } = pool();
    const items = ["item-1", "item-2", "item-3"].map((id) => capture({ id }));
    for (const each of items) await appendCapture(p, each);
    await p.transaction(async (tx) => {
      await tx.insertRoutingRecord(
        markedProcessed(items[0]!, {
          place: { words: "Apple Notes" },
          at: "2026-07-01T10:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(items[1]!, {
          place: { words: "Apple Notes" },
          at: "2026-07-02T10:00:00.000Z",
        }),
      );
      await tx.insertRoutingRecord(
        markedProcessed(items[2]!, {
          place: { words: "apple  notes" },
          at: "2026-07-03T10:00:00.000Z",
        }),
      );
    });

    expect((await p.markWords({ by: "name" })).places).toEqual([
      { value: "Apple Notes", uses: 3, lastAt: "2026-07-03T10:00:00.000Z" },
    ]);
  });

  it("leaves out a mark naming a destination, and one by hand", async () => {
    const { pool: p } = await marked();

    expect(
      (await p.markWords({ by: "name" })).places.map((place) => place.value),
    ).toEqual(["obsidian"]);
  });
});
