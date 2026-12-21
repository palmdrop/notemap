import { beforeEach, describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { createMemoryStore } from "../adapters/memory-store";
import type { ClientStore } from "#ports/store";
import { clientsOver } from "#testing/client";
import { read, until } from "#testing/observing";
import { anItem, asked, routeOf, stoppedClock } from "#testing/pool";
import { json, type Handler } from "#testing/transport";
import type { Client, ListState } from "../types";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

const clientWith = (store: ClientStore, handler: Handler) =>
  clientOver(handler, { store });

const nothing = () => json(200, { values: [] });

function at(id: string, year: number, overrides: Partial<Item> = {}): Item {
  return anItem(id, {
    createdAt: `${String(year)}-01-01T00:00:00.000Z`,
    ...overrides,
  });
}

const ids = (list: ListState) => list.items.map((item) => item.id);

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("holding items named by id", () => {
  it("reads what it does not hold in one request, and says what the pool has none of", async () => {
    const asking: string[][] = [];
    const { client } = clientOver((request) => {
      const url = new URL(request.url);
      if (url.pathname === "/v1/feed") {
        return json(200, { values: [anItem("one")] });
      }
      const ids = url.searchParams.getAll("id");
      asking.push(ids);
      return json(200, {
        values: ids.filter((id) => id !== "purged").map((id) => anItem(id)),
      });
    });
    await client.loadFeed();

    await expect(client.hold(["one", "two", "purged", "two"])).resolves.toEqual(
      ["purged"],
    );

    expect(asking).toEqual([["two", "purged"]]);
    expect(read(client.held("two"))?.id).toBe("two");
  });

  it("asks for no more than a hundred at a time", async () => {
    const asking: number[] = [];
    const { client } = clientOver((request) => {
      const ids = new URL(request.url).searchParams.getAll("id");
      asking.push(ids.length);
      return json(200, { values: ids.map((id) => anItem(id)) });
    });

    const ids = Array.from({ length: 150 }, (_, at) => `item-${String(at)}`);
    await expect(client.hold(ids)).resolves.toEqual([]);

    expect(asking).toEqual([100, 50]);
  });

  it("asks nothing where everything is held", async () => {
    const { client, transport } = clientOver(() =>
      json(200, { values: [anItem("one")] }),
    );
    await client.loadFeed();
    const before = asked(transport).length;

    await expect(client.hold(["one"])).resolves.toEqual([]);

    expect(asked(transport)).toHaveLength(before);
  });
});

describe("a read-back", () => {
  /**
   * A queue of `one`, whose tag request waits until released, and whose read
   * of `one` answers whatever `copy` holds.
   */
  function poolTagging(copy: () => Item) {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { client, transport } = clientOver(async (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, { values: [anItem("one")] });
      if (route === "GET /v1/items/one") return json(200, copy());
      if (route === "GET /v1/items/one/routing")
        return json(200, { values: [] });
      if (route === "POST /v1/routing/record-1/cancel")
        return new Response(null, { status: 204 });
      if (route === "POST /v1/items/one/tag") {
        await gate;
        return json(200, anItem("one", { tags: [TAGGED] }));
      }
      return json(200, { values: [] });
    });
    return { client, transport, release };
  }

  const TAGGED = {
    name: "reading",
    by: { kind: "person" },
    addedAt: "2026-08-17T12:00:00.000Z",
  } as const;

  const tagsOf = (client: Client) =>
    read(client.held("one"))?.tags?.map((tag) => tag.name);

  it("keeps an unsent tag drawn on an item that is opened, and answers the pool's copy", async () => {
    const { client, transport, release } = poolTagging(() => anItem("one"));
    await client.loadQueue();

    await client.tag("one", "reading");
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    const opened = await client.item("one");

    expect(opened.item?.tags).toEqual([]);
    expect(tagsOf(client)).toEqual(["reading"]);

    release();
    await client.drain();
  });

  it("takes an item opened as processed off the queue", async () => {
    const { client } = poolTagging(() =>
      anItem("one", {
        modifiedAt: "2026-08-17T13:00:00.000Z",
        archived: { archivedAt: "2026-08-17T13:00:00.000Z" },
      }),
    );
    await client.loadQueue();
    expect(ids(read(client.queue))).toEqual(["one"]);

    await client.item("one");

    expect(ids(read(client.queue))).toEqual([]);
  });

  it("takes an item a feed page answers as processed off the queue", async () => {
    const archived = anItem("one", {
      modifiedAt: "2026-08-17T13:00:00.000Z",
      archived: { archivedAt: "2026-08-17T13:00:00.000Z" },
    });
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, { values: [anItem("one")] });
      if (route === "GET /v1/feed") return json(200, { values: [archived] });
      return json(200, { values: [] });
    });
    await client.loadQueue();
    expect(ids(read(client.queue))).toEqual(["one"]);

    await client.loadFeed();

    expect(ids(read(client.queue))).toEqual([]);
  });

  it("keeps an unsent tag drawn when routing reads the item again", async () => {
    const { client, transport, release } = poolTagging(() => anItem("one"));
    await client.loadQueue();

    await client.tag("one", "reading");
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    await client.routing.cancel("record-1", "one");

    expect(
      transport.sent.filter((one) => routeOf(one) === "GET /v1/items/one"),
    ).toHaveLength(1);
    expect(tagsOf(client)).toEqual(["reading"]);

    release();
    await client.drain();
  });
});

describe("one item, read", () => {
  it("reaches the pool for an id no surface has drawn", async () => {
    const { client, transport } = clientWith(createMemoryStore(), (request) =>
      routeOf(request) === "GET /v1/items/linked"
        ? json(200, at("linked", 2021))
        : nothing(),
    );

    const drawn = await client.item("linked");

    expect(drawn.item?.id).toBe("linked");
    expect(drawn.fromCache).toBe(false);
    expect(transport.sent.map(routeOf)).toContain("GET /v1/items/linked");
  });

  it("says there is no such item without saying anything failed", async () => {
    const { client } = clientWith(createMemoryStore(), (request) =>
      routeOf(request) === "GET /v1/items/gone"
        ? json(404, { error: { code: "no-such-item" } })
        : nothing(),
    );

    const drawn = await client.item("gone");

    expect(drawn.item).toBeUndefined();
    expect(drawn.failure).toBeUndefined();
    expect(drawn.fromCache).toBe(false);
  });

  it("falls back to what it holds when the pool does not answer, and says so", async () => {
    const store = createMemoryStore();
    await store.writeItems([at("cached", 2020)]);

    const { client, transport } = clientWith(store, nothing);
    await until(() => ids(read(client.queue)).length > 0);
    transport.unreachable(true);

    const drawn = await client.item("cached");

    expect(drawn.item?.id).toBe("cached");
    expect(drawn.fromCache).toBe(true);
    expect(drawn.failure?.refused).toBe(false);
  });

  it("holds nothing for an id it never cached, and says why", async () => {
    const { client, transport } = clientWith(createMemoryStore(), nothing);
    transport.unreachable(true);

    const drawn = await client.item("never");

    expect(drawn.item).toBeUndefined();
    expect(drawn.fromCache).toBe(false);
    expect(drawn.failure?.refused).toBe(false);
  });
});

describe("the copy the client holds", () => {
  it("follows a mutation made where one item is drawn", async () => {
    const { client } = clientWith(createMemoryStore(), (request) =>
      routeOf(request) === "GET /v1/items/one"
        ? json(200, at("one", 2021))
        : nothing(),
    );

    await client.item("one");
    const held = client.held("one");
    expect(read(held)?.archived).toBeUndefined();

    // An archive is applied before the pool agrees, so the surface that took
    // it marks the item at once rather than on the next read.
    await client.archive("one");

    expect(read(held)?.archived?.archivedAt).toBeDefined();
  });

  it("holds nothing for an id no read has drawn", () => {
    const { client } = clientWith(createMemoryStore(), nothing);

    expect(read(client.held("never"))).toBeUndefined();
  });
});
