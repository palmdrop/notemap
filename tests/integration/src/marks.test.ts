import type {
  BatchId,
  DestinationId,
  Item,
  ItemId,
  Pool,
  RoutingRecordId,
} from "@notemap/core";
import { fakeDestinations } from "@notemap/core/testing";
import { afterEach, describe, expect, it } from "vitest";

import {
  drainWith,
  envelope,
  harness,
  itemRecord,
  routeThrough,
  type Harness,
} from "./fixture";

const VAULT = "vault" as DestinationId;
const RETIRED = "retired" as DestinationId;

const open: Harness[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
});

async function pooled(mirroring: Parameters<typeof harness>[1] = "stub") {
  const opened = harness(undefined, mirroring, fakeDestinations());
  open.push(opened);
  await opened.putDestination({ id: VAULT });
  await opened.putDestination({
    id: RETIRED,
    name: "Old",
    retiredAt: "2026-08-01T00:00:00.000Z",
  });
  return opened;
}

function succeeded<T>(
  result: { kind: "ok"; value: T } | { kind: "refused"; refusal: unknown },
): T {
  if (result.kind === "refused") {
    throw new Error(`refused: ${JSON.stringify(result.refusal)}`);
  }
  return result.value;
}

async function capture(pool: Pool, id = "item-1"): Promise<ItemId> {
  const result = await pool.capture(envelope({ id, sourceItemId: id }));
  return (succeeded(result) as { item: Item }).item.id;
}

async function latest(pool: Pool, item: ItemId) {
  return (
    await pool.actions.read({ item }, { limit: 1, order: "newest-first" })
  ).values[0];
}

describe("marking an item Manual", () => {
  it("keeps where it went and its note, and logs both", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);

    const record = succeeded(
      await pool.routing.markProcessed(item, {
        place: { destination: VAULT },
        note: "margins of p.12",
      }),
    );

    expect(record.target).toEqual({
      kind: "user",
      place: { destination: VAULT },
      note: "margins of p.12",
    });
    expect(await pool.routing.recordsFor(item)).toEqual([record]);
    expect((await pool.items.get(item))?.routing?.to).toEqual([
      { kind: "user", destination: VAULT },
    ]);
    expect(await latest(pool, item)).toMatchObject({
      kind: "routed",
      detail: {
        record: record.id,
        target: "user",
        place: { destination: VAULT },
        note: "margins of p.12",
      },
    });
  });

  it("is by hand with nothing said", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);

    const record = succeeded(await pool.routing.markProcessed(item));

    expect(record.target).toEqual({ kind: "user" });
    expect((await latest(pool, item))?.detail).toEqual({
      record: record.id,
      target: "user",
    });
  });

  it("takes words of a person's own", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);

    const record = succeeded(
      await pool.routing.markProcessed(item, { place: { words: "obsidian" } }),
    );

    expect(record.target).toEqual({
      kind: "user",
      place: { words: "obsidian" },
    });
  });

  it("refuses a destination the pool does not hold, or one retired, writing nothing", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);
    const nowhere = "nowhere" as DestinationId;

    expect(
      await pool.routing.markProcessed(item, {
        place: { destination: nowhere },
      }),
    ).toEqual({
      kind: "refused",
      refusal: { kind: "unknown-destination", destination: nowhere },
    });
    expect(
      await pool.routing.markProcessed(item, {
        place: { destination: RETIRED },
      }),
    ).toEqual({
      kind: "refused",
      refusal: { kind: "destination-retired", destination: RETIRED },
    });
    expect(await pool.routing.recordsFor(item)).toEqual([]);
  });

  it("keeps a destination it names from being deleted", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);
    succeeded(
      await pool.routing.markProcessed(item, { place: { destination: VAULT } }),
    );

    expect(await pool.destinations.delete(VAULT)).toMatchObject({
      refusal: { kind: "destination-in-use", destination: VAULT },
    });
  });

  it("is mirrored with where it went", async () => {
    const opened = await pooled("filesystem");
    const { pool } = opened;
    const item = await capture(pool);
    succeeded(
      await pool.routing.markProcessed(item, {
        place: { words: "obsidian" },
        note: "the long one",
      }),
    );
    await drainWith(opened)();

    expect(
      (await itemRecord(pool, item))?.routing.map((record) => record.target),
    ).toEqual([
      { kind: "user", place: { words: "obsidian" }, note: "the long one" },
    ]);
  });
});

describe("amending a Manual mark", () => {
  it("says where it went now, and logs what it said before", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);
    const record = succeeded(
      await pool.routing.markProcessed(item, {
        place: { destination: VAULT },
        note: "margins of p.12",
      }),
    );

    const amended = succeeded(
      await pool.routing.amendMark(record.id, { place: { words: "obsidian" } }),
    );

    expect(amended).toEqual({
      ...record,
      target: { kind: "user", place: { words: "obsidian" } },
    });
    expect(await pool.routing.recordsFor(item)).toEqual([amended]);
    expect((await pool.items.get(item))?.routing?.to).toEqual([
      { kind: "user" },
    ]);
    expect(await latest(pool, item)).toMatchObject({
      kind: "mark-amended",
      subject: item,
      by: { kind: "person" },
      detail: {
        record: record.id,
        place: { words: "obsidian" },
        was: { place: { destination: VAULT }, note: "margins of p.12" },
      },
    });
  });

  it("can be undone afterwards as any mark is", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);
    const record = succeeded(await pool.routing.markProcessed(item));
    succeeded(await pool.routing.amendMark(record.id, { note: "later" }));

    succeeded(await pool.routing.cancelDelivery(record.id));

    expect(await pool.routing.recordsFor(item)).toEqual([]);
  });

  it("keeps a retired destination it already names while its note changes, and refuses one newly named", async () => {
    const opened = harness(undefined, "stub", fakeDestinations());
    open.push(opened);
    const { pool } = opened;
    await opened.putDestination({ id: VAULT });
    const item = await capture(pool);
    const record = succeeded(
      await pool.routing.markProcessed(item, { place: { destination: VAULT } }),
    );
    await opened.putDestination({
      id: RETIRED,
      name: "Old",
      retiredAt: "2026-08-01T00:00:00.000Z",
    });
    succeeded(await pool.destinations.retire(VAULT));

    expect(
      await pool.routing.amendMark(record.id, {
        place: { destination: VAULT },
        note: "still there",
      }),
    ).toMatchObject({ kind: "ok" });
    expect(
      await pool.routing.amendMark(record.id, {
        place: { destination: RETIRED },
      }),
    ).toEqual({
      kind: "refused",
      refusal: { kind: "destination-retired", destination: RETIRED },
    });
  });

  it("refuses a delivery's record, and one that is not there", async () => {
    const opened = await pooled();
    const { pool } = opened;
    const item = await capture(pool);
    const delivery = succeeded(
      await routeThrough(opened, item, {
        destination: VAULT,
        capability: "create-note" as never,
        arguments: {},
      }),
    );
    if (delivery === undefined) throw new Error("expected a delivery");
    const nothing = "nothing" as RoutingRecordId;

    expect(await pool.routing.amendMark(delivery.id, {})).toEqual({
      kind: "refused",
      refusal: { kind: "not-a-mark", record: delivery.id },
    });
    expect(await pool.routing.amendMark(nothing, {})).toEqual({
      kind: "refused",
      refusal: { kind: "no-such-record", record: nothing },
    });
  });
});

describe("a second Manual mark", () => {
  it("is refused, leaving the first as it was", async () => {
    const { pool } = await pooled();
    const item = await capture(pool);
    const first = succeeded(await pool.routing.markProcessed(item));

    expect(
      await pool.routing.markProcessed(item, { place: { words: "Notes" } }),
    ).toEqual({ kind: "refused", refusal: { kind: "already-marked", item } });
    expect(await pool.routing.recordsFor(item)).toEqual([first]);
  });
});

describe("a batch marking Manual", () => {
  it("marks every item once, and sent again answers the marks it made", async () => {
    const { pool } = await pooled();
    const one = await capture(pool, "item-1");
    const two = await capture(pool, "item-2");
    const batch = "batch-1" as BatchId;
    const action = {
      kind: "mark",
      place: { destination: VAULT },
      note: "both",
    } as const;

    const first = await pool.items.batch(batch, [one, two], action);
    const again = await pool.items.batch(batch, [one, two], action);

    expect(first.map((each) => each.outcome)).toEqual(["manual", "manual"]);
    expect(again).toEqual(
      first.map((each) => ({
        ...each,
        item: expect.objectContaining({ id: each.id }),
      })),
    );
    for (const item of [one, two]) {
      const records = await pool.routing.recordsFor(item);
      expect(records.map((record) => record.target)).toEqual([
        { kind: "user", place: { destination: VAULT }, note: "both" },
      ]);
    }
    const three = await capture(pool, "item-3");
    expect(await pool.routing.markProcessed(three)).toMatchObject({
      kind: "ok",
    });
    const later = await pool.items.batch(
      "batch-2" as BatchId,
      [one, three],
      action,
    );
    expect(later.map((each) => each.outcome)).toEqual(["skipped", "skipped"]);
    expect(await pool.routing.recordsFor(three)).toHaveLength(1);

    const logged = await pool.actions.read(
      { batch, kinds: ["routed"] },
      { limit: 10, order: "oldest-first" },
    );
    expect(logged.values).toHaveLength(2);
  });
});
