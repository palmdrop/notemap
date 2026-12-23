import { beforeEach, describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { captured, clientsOver } from "#testing/client";
import { read } from "#testing/observing";
import { anItem, routeOf, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("the queue", () => {
  const queued = (...items: Item[]) => json(200, { values: items });

  it("reads oldest first and leaves an archived item behind", async () => {
    const { client } = clientOver((request) =>
      routeOf(request) === "GET /v1/queue"
        ? queued(anItem("older"), anItem("newer"))
        : json(200, { ...anItem("older"), archived: { archivedAt: "now" } }),
    );

    await client.loadQueue();
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "older",
      "newer",
    ]);

    await client.archive("older", "read it");
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newer"]);

    await client.drain();
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newer"]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("puts an item back where it was when the pool refuses the archive", async () => {
    const { client } = clientOver((request) =>
      routeOf(request) === "GET /v1/queue"
        ? queued(anItem("one"), anItem("two"), anItem("three"))
        : refusal(404, "no-such-item"),
    );

    await client.loadQueue();
    await client.archive("two");
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "one",
      "three",
    ]);

    await client.drain();
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "one",
      "two",
      "three",
    ]);
    expect(read(client.outbox)[0]?.failure).toBe("that item is not here");
  });

  it("takes an item out of the list once the pool records a decision", async () => {
    const { client } = clientOver((request) =>
      routeOf(request) === "GET /v1/queue"
        ? queued(anItem("one"), anItem("two"))
        : json(200, {
            id: "record-1",
            item: "one",
            target: { kind: "user" },
            state: "delivered",
            at: "now",
          }),
    );

    await client.loadQueue();
    await client.routing.markProcessed("one");

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["two"]);
    // Out of the queue, not out of the pool: the feed reads everything.
    expect((await client.item("one")).item).toBeDefined();
  });

  /** The row stays in the feed, and is what a reader sees the decision on. */
  it("folds the decision into what the held item says about its routing", async () => {
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue" || route === "GET /v1/feed") {
        return queued(anItem("one"));
      }
      return json(200, {
        id: "record-1",
        item: "one",
        target: { kind: "destination", destination: "vault" },
        state: "pending",
        at: "now",
      });
    });

    await client.loadFeed();
    await client.loadQueue();
    await client.routing.route("one", {
      destination: "vault",
      capability: "create",
      arguments: {},
    });

    expect(read(client.queue).items).toEqual([]);
    expect(read(client.feed).items[0]?.routing).toEqual({
      records: 1,
      pending: 1,
      to: [{ kind: "destination", destination: "vault" }],
      templates: [],
    });
  });

  it("leaves a capture beyond the loaded window for a later page to carry", async () => {
    const landed: Item[] = [];
    const { client } = clientOver(async (request) => {
      if (routeOf(request) !== "GET /v1/queue") {
        const item = anItem(((await request.json()) as { id: string }).id);
        landed.push(item);
        return captured(item);
      }

      return new URL(request.url).searchParams.get("after") === null
        ? json(200, {
            values: [anItem("old", { createdAt: "2020-01-01T00:00:00.000Z" })],
            next: "/v1/queue?after=2020-01-01T00:00:00.000Z,old&order=oldest-first",
          })
        : json(200, {
            values: [
              anItem("less-old", { createdAt: "2021-01-01T00:00:00Z" }),
              ...landed,
            ],
          });
    });

    await client.loadQueue();
    const { item: fresh } = await client.capture({
      channel: "web",
      text: "new",
    });

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["old"]);

    await client.loadQueue();
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "old",
      "less-old",
      fresh.id,
    ]);
    // The pool has not answered for the feed, so it is the cache newest-first.
    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      fresh.id,
      "less-old",
      "old",
    ]);
  });

  it("carries a new capture to the far end, where fresh work accumulates", async () => {
    const { client } = clientOver(async (request) =>
      routeOf(request) === "GET /v1/queue"
        ? queued(anItem("old", { createdAt: "2020-01-01T00:00:00.000Z" }))
        : captured(anItem(((await request.json()) as { id: string }).id)),
    );

    await client.loadQueue();
    const { item: fresh } = await client.capture({
      channel: "web",
      text: "new",
    });

    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "old",
      fresh.id,
    ]);
  });
});
