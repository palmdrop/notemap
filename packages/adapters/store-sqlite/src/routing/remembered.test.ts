import type {
  CapabilityName,
  DestinationId,
  RoutingRecord,
} from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import type { SqlitePoolStore } from "../store";
import {
  appendCapture,
  at,
  BY_NAME,
  frecencyAt,
  capture,
  deliveryJob,
  destination,
  putDestinations,
  reserved,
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

describe("places a field has already held", () => {
  const SOON_AFTER = frecencyAt("2026-08-04T00:00:00.000Z");

  const ask = (p: SqlitePoolStore, field = "path", ranking = SOON_AFTER) =>
    p.remembered(
      {
        destination: "vault" as DestinationId,
        capability: "create-note" as CapabilityName,
        field,
      },
      ranking,
    );

  /** One item per record: a record is item state and cascades with it. */
  async function held(
    ...records: readonly { at: string; path: string; state?: "pending" }[]
  ) {
    const opened = pool();
    await putDestinations(opened.pool, destination());

    const made: RoutingRecord[] = [];
    for (const [index, each] of records.entries()) {
      const item = capture({ id: `item-${index}` });
      await appendCapture(opened.pool, item);
      const record =
        each.state === "pending"
          ? reserved(item, {
              id: `routing-${index}`,
              at: each.at,
              arguments: { path: each.path },
            })
          : {
              ...reserved(item, {
                id: `routing-${index}`,
                at: each.at,
                arguments: { path: each.path },
              }),
              state: "delivered" as const,
            };
      made.push(record);
      await opened.pool.transaction((tx) => tx.insertRoutingRecord(record));
    }

    return { ...opened, records: made };
  }

  /**
   * `$.` and a bare name walks into a nested object where the name holds a dot,
   * and matches nothing where it holds a dash — which reads as a field nobody
   * has ever routed with rather than as a name the path could not express.
   */
  it("reads a field whose name a bare json path could not express", async () => {
    const opened = pool();
    await putDestinations(opened.pool, destination());

    const item = capture({ id: "item-0" });
    await appendCapture(opened.pool, item);
    await opened.pool.transaction((tx) =>
      tx.insertRoutingRecord({
        ...reserved(item, {
          id: "routing-0",
          arguments: { "board.column": "doing", "list-name": "today" },
        }),
        state: "delivered" as const,
      }),
    );

    expect((await ask(opened.pool, "board.column")).places).toEqual([
      {
        value: "doing",
        uses: 1,
        lastAt: at("2026-08-03T10:00:00.000Z"),
      },
    ]);
    expect(
      (await ask(opened.pool, "list-name")).places.map((each) => each.value),
    ).toEqual(["today"]);
  });

  it("reads only the records whose other arguments hold what is given", async () => {
    const opened = pool();
    await putDestinations(opened.pool, destination());

    const held: readonly [string, Record<string, string>][] = [
      [
        "2026-08-03T10:00:00.000Z",
        { path: "todo.md", heading: "Todo", at: "first" },
      ],
      [
        "2026-08-03T11:00:00.000Z",
        { path: "todo.md", heading: "Later", at: "last" },
      ],
      [
        "2026-08-03T12:00:00.000Z",
        { path: "done.md", heading: "Todo", at: "last" },
      ],
      ["2026-08-03T13:00:00.000Z", { path: "todo.md", at: "last" }],
    ];
    for (const [index, [when, args]] of held.entries()) {
      const item = capture({ id: `item-${index}` });
      await appendCapture(opened.pool, item);
      await opened.pool.transaction((tx) =>
        tx.insertRoutingRecord({
          ...reserved(item, {
            id: `routing-${index}`,
            at: when,
            arguments: args,
          }),
          state: "delivered" as const,
        }),
      );
    }

    const given = (values: Record<string, string>) =>
      opened.pool.remembered(
        {
          destination: "vault" as DestinationId,
          capability: "create-note" as CapabilityName,
          field: "at",
          given: values,
        },
        SOON_AFTER,
      );

    expect((await given({ path: "todo.md", heading: "Todo" })).places).toEqual([
      { value: "first", uses: 1, lastAt: at("2026-08-03T10:00:00.000Z") },
    ]);
    expect((await given({ path: "todo.md", heading: "" })).places).toEqual([
      { value: "last", uses: 1, lastAt: at("2026-08-03T13:00:00.000Z") },
    ]);
    expect((await given({ path: "todo.md" })).places).toEqual([
      { value: "last", uses: 2, lastAt: at("2026-08-03T13:00:00.000Z") },
      { value: "first", uses: 1, lastAt: at("2026-08-03T10:00:00.000Z") },
    ]);
  });

  it("counts the records that used each value, and when the last one was", async () => {
    const { pool: p } = await held(
      { at: "2026-08-03T10:00:00.000Z", path: "notes/a.md" },
      { at: "2026-08-03T11:00:00.000Z", path: "notes/a.md" },
      { at: "2026-08-03T12:00:00.000Z", path: "journal/b.md" },
    );

    expect(await ask(p)).toEqual({
      truncated: false,
      places: [
        { value: "notes/a.md", uses: 2, lastAt: "2026-08-03T11:00:00.000Z" },
        { value: "journal/b.md", uses: 1, lastAt: "2026-08-03T12:00:00.000Z" },
      ],
    });
  });

  it("puts a place used once lately above one used twice long ago", async () => {
    const { pool: p } = await held(
      { at: "2026-05-01T10:00:00.000Z", path: "notes/a.md" },
      { at: "2026-05-02T10:00:00.000Z", path: "notes/a.md" },
      { at: "2026-08-03T10:00:00.000Z", path: "journal/b.md" },
    );

    expect((await ask(p)).places.map((each) => each.value)).toEqual([
      "journal/b.md",
      "notes/a.md",
    ]);
  });

  it("breaks a frecency tie between places by name regardless of case", async () => {
    const { pool: p } = await held(
      { at: "2026-08-03T10:00:00.000Z", path: "Notes/b.md" },
      { at: "2026-08-03T10:00:00.000Z", path: "journal/a.md" },
    );

    expect((await ask(p)).places.map((each) => each.value)).toEqual([
      "journal/a.md",
      "Notes/b.md",
    ]);
  });

  it("orders places by name when asked to", async () => {
    const { pool: p } = await held(
      { at: "2026-08-03T10:00:00.000Z", path: "notes/a.md" },
      { at: "2026-08-03T11:00:00.000Z", path: "journal/b.md" },
    );

    expect(
      (await ask(p, "path", BY_NAME)).places.map((each) => each.value),
    ).toEqual(["journal/b.md", "notes/a.md"]);
  });

  it("answers nothing for a field no record's arguments carry", async () => {
    const { pool: p } = await held({
      at: "2026-08-03T10:00:00.000Z",
      path: "notes/a.md",
    });

    expect(await ask(p, "heading")).toEqual({ truncated: false, places: [] });
  });

  it("answers nothing for a capability nothing was routed with", async () => {
    const { pool: p } = await held({
      at: "2026-08-03T10:00:00.000Z",
      path: "notes/a.md",
    });

    expect(
      await p.remembered(
        {
          destination: "vault" as DestinationId,
          capability: "post-to-board" as CapabilityName,
          field: "path",
        },
        SOON_AFTER,
      ),
    ).toEqual({ truncated: false, places: [] });
  });

  it("counts a pending record whose delivery is still owed", async () => {
    const { pool: p, records } = await held({
      at: "2026-08-03T10:00:00.000Z",
      path: "notes/a.md",
      state: "pending",
    });
    const record = records[0];
    if (record === undefined) throw new Error("expected a record");
    await p.transaction((tx) => tx.enqueue([deliveryJob(record)]));

    expect((await ask(p)).places).toEqual([
      { value: "notes/a.md", uses: 1, lastAt: "2026-08-03T10:00:00.000Z" },
    ]);
  });

  it("keeps a delivered record whatever became of any job", async () => {
    const { pool: p } = await held({
      at: "2026-08-03T10:00:00.000Z",
      path: "notes/a.md",
    });

    expect((await ask(p)).places).toHaveLength(1);
  });

  it("says nothing for a destination nothing has ever named", async () => {
    const { pool: p } = pool();
    await putDestinations(p, destination());

    expect(await ask(p)).toEqual({ truncated: false, places: [] });
  });
});
