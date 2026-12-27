import type { ItemId, TagAgent, TagName } from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import {
  appendCapture,
  at,
  BY_NAME,
  frecencyAt,
  capture,
  markedProcessed,
  revisionOf,
  store,
} from "#testing/fixture";

const open: (() => Promise<void>)[] = [];

function pool(...args: Parameters<typeof store>) {
  const opened = store(...args);
  open.push(opened.cleanup);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((cleanup) => cleanup()));
});

describe("the tags in use", () => {
  const PERSON: TagAgent = { kind: "person" };

  function tagged(id: string, names: readonly string[], addedAt: string) {
    return capture({
      id,
      tags: names.map((name) => ({ name, by: PERSON, addedAt })),
    });
  }

  it("answers nothing for a pool that has classified nothing", async () => {
    const { pool: p } = pool();
    await appendCapture(p, capture({ id: "item-1" }));

    expect(await p.tagsInUse(BY_NAME)).toEqual([]);
  });

  it("counts the items carrying each tag", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["kind/quote", "project/a"], "2026-08-03T09:00:00.000Z"),
    );
    await appendCapture(
      p,
      tagged("item-2", ["kind/quote"], "2026-08-03T10:00:00.000Z"),
    );

    expect(await p.tagsInUse(BY_NAME)).toEqual([
      { name: "kind/quote", items: 2, unprocessed: 2 },
      { name: "project/a", items: 1, unprocessed: 1 },
    ]);
  });

  it("orders by frecency: a few uses this week beat many a year ago", async () => {
    const { pool: p } = pool();
    for (const [n, id] of ["a", "b", "c", "d", "e"].entries()) {
      await appendCapture(
        p,
        tagged(`old-${id}`, ["kind/quote"], `2025-11-0${n + 1}T09:00:00.000Z`),
      );
    }
    await appendCapture(
      p,
      tagged("new-1", ["project/a"], "2026-08-01T09:00:00.000Z"),
    );
    await appendCapture(
      p,
      tagged("new-2", ["project/a"], "2026-08-02T09:00:00.000Z"),
    );

    const names = async (now: string) =>
      (await p.tagsInUse(frecencyAt(now))).map((use) => use.name);

    expect(await names("2026-08-03T09:00:00.000Z")).toEqual([
      "project/a",
      "kind/quote",
    ]);
    expect(await names("2025-11-06T09:00:00.000Z")).toEqual([
      "kind/quote",
      "project/a",
    ]);
  });

  it("weighs more uses at the same moment above fewer", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["project/a", "kind/quote"], "2026-08-03T09:00:00.000Z"),
    );
    await appendCapture(
      p,
      tagged("item-2", ["kind/quote"], "2026-08-03T09:00:00.000Z"),
    );

    expect(
      (await p.tagsInUse(frecencyAt("2026-08-10T09:00:00.000Z"))).map(
        (use) => use.name,
      ),
    ).toEqual(["kind/quote", "project/a"]);
  });

  it("breaks a frecency tie by name", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["project/b", "kind/quote"], "2026-08-03T09:00:00.000Z"),
    );

    expect(
      (await p.tagsInUse(frecencyAt("2026-08-03T09:00:00.000Z"))).map(
        (use) => use.name,
      ),
    ).toEqual(["kind/quote", "project/b"]);
  });

  it("breaks a frecency tie by name regardless of case", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["B", "a"], "2026-08-03T09:00:00.000Z"),
    );

    expect(
      (await p.tagsInUse(frecencyAt("2026-08-03T09:00:00.000Z"))).map(
        (use) => use.name,
      ),
    ).toEqual(["a", "B"]);
  });

  it("weighs a use stamped after the read as one made at it", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("ahead", ["project/a"], "2026-09-30T09:00:00.000Z"),
    );
    for (const id of ["now-1", "now-2"]) {
      await appendCapture(
        p,
        tagged(id, ["kind/quote"], "2026-08-03T09:00:00.000Z"),
      );
    }

    expect(
      (await p.tagsInUse(frecencyAt("2026-08-03T09:00:00.000Z"))).map(
        (use) => use.name,
      ),
    ).toEqual(["kind/quote", "project/a"]);
  });

  it("orders by name regardless of case", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["b", "C", "a"], "2026-08-03T09:00:00.000Z"),
    );

    expect((await p.tagsInUse(BY_NAME)).map((use) => use.name)).toEqual([
      "a",
      "b",
      "C",
    ]);
  });

  it("orders by name regardless of accents", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["zeal", "Éclair", "eagle"], "2026-08-03T09:00:00.000Z"),
    );

    expect((await p.tagsInUse(BY_NAME)).map((use) => use.name)).toEqual([
      "eagle",
      "Éclair",
      "zeal",
    ]);
  });

  /** A revision carries the tags over; nobody applied them a second time. */
  it("weighs a tag a revision carried over once, not twice", async () => {
    const { pool: p } = pool();
    const original = tagged(
      "item-1",
      ["kind/quote"],
      "2026-08-03T09:00:00.000Z",
    );
    await appendCapture(p, original);
    await appendCapture(p, {
      ...revisionOf(original, {
        id: "item-2",
        text: "a second thought",
        at: "2026-08-03T10:00:00.000Z",
      }),
      tags: original.tags,
    });
    await appendCapture(
      p,
      tagged("item-3", ["project/a"], "2026-08-03T09:00:00.000Z"),
    );
    await appendCapture(
      p,
      tagged("item-4", ["project/a"], "2026-08-03T08:00:00.000Z"),
    );

    expect(
      (await p.tagsInUse(frecencyAt("2026-08-04T09:00:00.000Z"))).map(
        (use) => use.name,
      ),
    ).toEqual(["project/a", "kind/quote"]);
  });

  it("counts an item something was revised from, and the revision", async () => {
    const { pool: p } = pool();
    const original = tagged(
      "item-1",
      ["kind/quote"],
      "2026-08-03T09:00:00.000Z",
    );
    await appendCapture(p, original);
    await appendCapture(p, {
      ...revisionOf(original, {
        id: "item-2",
        text: "a second thought",
        at: "2026-08-03T10:00:00.000Z",
      }),
      tags: original.tags,
    });

    expect(await p.tagsInUse(BY_NAME)).toEqual([
      { name: "kind/quote", items: 2, unprocessed: 1 },
    ]);
  });

  it("counts an archived item, which is still in the pool", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["kind/quote"], "2026-08-03T09:00:00.000Z"),
    );
    await p.transaction((tx) =>
      tx.setArchiveState("item-1" as ItemId, {
        archivedAt: at("2026-08-03T12:00:00.000Z"),
      }),
    );

    expect(await p.tagsInUse(BY_NAME)).toEqual([
      { name: "kind/quote", items: 1, unprocessed: 0 },
    ]);
  });

  it("counts a routed item as carrying the tag and not as unprocessed", async () => {
    const { pool: p } = pool();
    const routed = tagged("item-1", ["kind/quote"], "2026-08-03T09:00:00.000Z");
    await appendCapture(p, routed);
    await appendCapture(
      p,
      tagged("item-2", ["kind/quote"], "2026-08-03T09:00:00.000Z"),
    );
    await p.transaction((tx) =>
      tx.insertRoutingRecord(markedProcessed(routed)),
    );

    expect(await p.tagsInUse(BY_NAME)).toEqual([
      { name: "kind/quote", items: 2, unprocessed: 1 },
    ]);
  });

  it("forgets a tag the last item carrying it lost", async () => {
    const { pool: p } = pool();
    await appendCapture(
      p,
      tagged("item-1", ["kind/quote"], "2026-08-03T09:00:00.000Z"),
    );
    await p.transaction((tx) =>
      tx.removeTag("item-1" as ItemId, "kind/quote" as TagName),
    );

    expect(await p.tagsInUse(BY_NAME)).toEqual([]);
  });
});
