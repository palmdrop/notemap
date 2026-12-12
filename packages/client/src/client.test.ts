import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { createMemoryStore } from "./adapters/memory-store";
import { createClient } from "./client";
import { Refused, Unreachable } from "./errors";
import type { PendingOperation } from "#outbox/operations";
import { read, until } from "#testing/observing";
import { anItem, asked, routeOf, stoppedClock } from "#testing/pool";
import {
  json,
  mockTransport,
  refusal,
  type Handler,
} from "#testing/transport";
import type { Client, ListState } from "./types";

const clock = stoppedClock();

const built: Client[] = [];

afterEach(() => {
  for (const client of built.splice(0)) client.close();
});

function clientOver(handler: Handler) {
  const transport = mockTransport(handler);
  const store = createMemoryStore();
  const client = createClient({
    transport,
    store,
    now: clock.now,
  });
  built.push(client);
  return { client, transport, store };
}

function captured(item: Item, kind = "captured") {
  return json(kind === "captured" ? 201 : 200, { kind, item, matchedOn: "id" });
}

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("capturing", () => {
  it("shows the capture before the pool answers, and settles on what it recorded", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    const { client } = clientOver(async (request) => {
      await held;
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id, { source: "web-manual" }));
    });

    const optimistic = await client.capture({
      channel: "web-manual",
      text: "before any round trip",
    });

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.feed).items[0]?.payload.content).toEqual({
      text: "before any round trip",
    });

    release();
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("stamps the channel it was given as the source", async () => {
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    await client.capture({ channel: "web", text: "", assets: ["asset-1"] });
    await client.drain();

    const sent = (await asked(transport)[0]!.json()) as {
      source: string;
      sourceItemId: string;
      id: string;
    };
    expect(sent.source).toBe("web");
    expect(sent.sourceItemId).toBe(sent.id);
  });

  it("takes an already-captured answer as agreement, not as a refusal", async () => {
    const { client } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id), "already-captured");
    });

    const optimistic = await client.capture({ channel: "web", text: "again" });
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("rolls a refused capture back out of the feed and says why", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.feed).items).toEqual([]);

    const outbox = read(client.outbox);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.state).toBe("refused");
    expect(outbox[0]?.failure).toBe(
      "that capture already exists, with different content",
    );
  });

  it("keeps an unreachable capture in the outbox, applied to the local view", async () => {
    const { client, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const optimistic = await client.capture({
      channel: "web",
      text: "offline",
    });
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)[0]?.state).toBe("unreachable");
  });

  it("sends an unreachable capture on the next drain, under the id it was given", async () => {
    const sent: string[] = [];
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      sent.push(body.id);
      return captured(anItem(body.id));
    });

    transport.unreachable(true);
    const optimistic = await client.capture({ channel: "web", text: "later" });
    await client.drain();

    transport.unreachable(false);
    await client.drain();

    expect(sent).toEqual([optimistic.id]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("forgets a refusal once it has been dismissed", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();
    await client.dismiss(read(client.outbox)[0]!.id);

    expect(read(client.outbox)).toEqual([]);
  });
});

describe("what has not drained", () => {
  it("names the item a waiting capture is about", async () => {
    const { client, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const optimistic = await client.capture({ channel: "web", text: "later" });
    await client.drain();

    expect([...read(client.undrained)]).toEqual([optimistic.id]);
  });

  it("lets go of it once the pool has taken it", async () => {
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    transport.unreachable(true);
    await client.capture({ channel: "web", text: "later" });
    await client.drain();

    transport.unreachable(false);
    await client.drain();

    expect(read(client.undrained).size).toBe(0);
  });

  it("holds nothing for a refusal, which is not waiting for anything", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("refused");
    expect(read(client.undrained).size).toBe(0);
  });

  it("names an item whose archive is waiting, alongside the capture's", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    await client.archive("one");
    const optimistic = await client.capture({ channel: "web", text: "both" });
    await client.drain();

    expect([...read(client.undrained)].sort()).toEqual(
      [optimistic.id, "one"].sort(),
    );
  });

  it("counts operations where it names items, the two marks being two questions", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    await client.tag("one", "reading");
    await client.archive("one");
    await client.drain();

    expect([...read(client.undrained)]).toEqual(["one"]);
    expect(read(client.waiting)).toBe(2);
  });

  it("counts nothing for a refusal either", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.waiting)).toBe(0);
  });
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
    const fresh = await client.capture({ channel: "web", text: "new" });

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
    const fresh = await client.capture({ channel: "web", text: "new" });

    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "old",
      fresh.id,
    ]);
  });
});

describe("draining", () => {
  it("keeps operations against one item in order", async () => {
    const order: string[] = [];
    const { client } = clientOver(async (request) => {
      const route = routeOf(request);
      order.push(route);

      if (route === "POST /v1/captures") {
        const body = (await request.json()) as { id: string };
        await new Promise((resolve) => setTimeout(resolve, 10));
        return captured(anItem(body.id));
      }
      return json(200, { ...anItem("x"), archived: { archivedAt: "now" } });
    });

    const item = await client.capture({ channel: "web", text: "first" });
    await client.archive(item.id);
    await client.drain();

    expect(order).toEqual([
      "POST /v1/captures",
      "POST /v1/items/{id}/archive".replace("{id}", item.id),
    ]);
  });
});

describe("routing", () => {
  it("reaches the pool directly, and fails rather than queuing when it cannot", async () => {
    const { client, transport } = clientOver(() =>
      json(200, {
        id: "record-1",
        item: "one",
        target: { kind: "user" },
        state: "pending",
        at: "now",
      }),
    );

    await expect(client.routing.markProcessed("one")).resolves.toMatchObject({
      id: "record-1",
    });

    transport.unreachable(true);
    await expect(client.routing.markProcessed("one")).rejects.toBeInstanceOf(
      Unreachable,
    );
    expect(read(client.outbox)).toEqual([]);
  });

  const record = (id: string) => ({
    id,
    item: "one",
    target: { kind: "user" },
    state: "pending",
    at: "now",
  });

  it("reads an item's routing records", async () => {
    const { client } = clientOver(() =>
      json(200, { values: [record("record-1")] }),
    );

    await expect(client.routing.recordsFor("one")).resolves.toHaveLength(1);
  });

  const aRecord = (id: string) => json(200, record(id));

  /** A pool holding `held` records for `one`, and a queue of it alone. */
  function poolHolding(held: () => readonly string[]) {
    return clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue") {
        return json(200, { values: [anItem("one")] });
      }
      if (route === "GET /v1/items/one/routing") {
        return json(200, { values: held().map(record) });
      }
      if (route === "GET /v1/items/one") {
        const standing = held().length;
        return json(
          200,
          anItem(
            "one",
            standing === 0
              ? {}
              : {
                  routing: {
                    records: standing,
                    pending: 0,
                    to: [{ kind: "user" }],
                    templates: [],
                  },
                },
          ),
        );
      }
      if (route === "POST /v1/routing/record-1/cancel") {
        return new Response(null, { status: 204 });
      }
      return aRecord("record-1");
    });
  }

  it("makes the item work again when its only decision is cancelled", async () => {
    let records = ["record-1"];
    const { client, transport } = poolHolding(() => records);

    await client.loadQueue();
    await client.routing.markProcessed("one");
    expect(read(client.queue).items).toEqual([]);

    // The pool deletes a cancelled record rather than marking it.
    records = [];
    await client.routing.cancel("record-1", "one");

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["one"]);
    expect(transport.sent.map(routeOf)).toContain(
      "POST /v1/routing/record-1/cancel",
    );
  });

  it("leaves it out of the queue while it still holds another decision", async () => {
    const { client } = poolHolding(() => ["record-2"]);

    await client.loadQueue();
    await client.routing.markProcessed("one");
    await client.routing.cancel("record-1", "one");

    expect(read(client.queue).items).toEqual([]);
  });

  it("refuses to cancel one already in flight", async () => {
    const { client } = clientOver(() => refusal(409, "delivery-in-flight"));

    await expect(client.routing.cancel("record-1", "one")).rejects.toThrow(
      "that delivery has already started; it cannot be called back",
    );
  });

  /** A pool whose copy of `one` says whatever `routing` now holds. */
  function poolWithdrawing(routing: () => Item["routing"]) {
    return clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue") {
        return json(200, { values: [anItem("one")] });
      }
      if (route === "GET /v1/items/one") {
        const now = routing();
        return json(
          200,
          anItem("one", {
            modifiedAt: "2026-08-18T00:00:00.000Z",
            ...(now === undefined ? {} : { routing: now }),
          }),
        );
      }
      if (route === "POST /v1/routing/record-1/withdraw") {
        return json(200, { ...record("record-1"), withdrawnAt: "later" });
      }
      return aRecord("record-1");
    });
  }

  const ROUTED: Item["routing"] = {
    records: 1,
    pending: 0,
    to: [{ kind: "user" }],
    templates: [],
  };

  it("makes the item work again when its delivery is withdrawn, as the pool reads it", async () => {
    let routing: Item["routing"] = ROUTED;
    const { client, transport } = poolWithdrawing(() => routing);

    await client.loadQueue();
    await client.routing.markProcessed("one");
    expect(read(client.queue).items).toEqual([]);

    routing = undefined;
    await expect(
      client.routing.withdraw("record-1", "one"),
    ).resolves.toMatchObject({ id: "record-1", withdrawnAt: "later" });

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["one"]);
    expect(transport.sent.map(routeOf)).toContain(
      "POST /v1/routing/record-1/withdraw",
    );
  });

  it("answers a withdrawal the pool made although reading the item again failed", async () => {
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "POST /v1/routing/record-1/withdraw") {
        return json(200, { ...record("record-1"), withdrawnAt: "later" });
      }
      return json(503, {});
    });

    await expect(
      client.routing.withdraw("record-1", "one"),
    ).resolves.toMatchObject({ id: "record-1", withdrawnAt: "later" });
  });

  it("takes the item out of the queue again when the withdrawn record is reinstated", async () => {
    let routing: Item["routing"] = undefined;
    const { client } = poolWithdrawing(() => routing);
    await client.loadQueue();
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["one"]);

    routing = ROUTED;
    await client.routing.reinstate("record-1", "one");

    expect(read(client.queue).items).toEqual([]);
  });

  it("asks the pool whether a delivery is still there, every time", async () => {
    const { client, transport } = clientOver(() =>
      json(200, { kind: "present", found: 2, of: 3 }),
    );

    await expect(client.routing.presence("record-1")).resolves.toEqual({
      kind: "present",
      found: 2,
      of: 3,
    });
    await client.routing.presence("record-1");
    expect(
      transport.sent.filter(
        (one) => routeOf(one) === "GET /v1/routing/record-1/presence",
      ),
    ).toHaveLength(2);
  });

  it("does not count a withdrawn record as holding the item", async () => {
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, { values: [anItem("one")] });
      if (route === "GET /v1/items/one/routing") {
        return json(200, {
          values: [{ ...record("record-2"), withdrawnAt: "earlier" }],
        });
      }
      if (route === "GET /v1/items/one") return json(200, anItem("one"));
      if (route === "POST /v1/routing/record-1/cancel") {
        return new Response(null, { status: 204 });
      }
      return aRecord("record-1");
    });

    await client.loadQueue();
    await client.routing.markProcessed("one");
    await client.routing.cancel("record-1", "one");

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["one"]);
  });

  it("asks for a preview without queuing anything, and answers what it says", async () => {
    const { client, transport } = clientOver(() =>
      json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: "# a thought\n",
          truncated: false,
        },
      }),
    );

    await expect(
      client.routing.preview("one", {
        destination: "vault",
        capability: "create",
        arguments: { directory: "inbox" },
      }),
    ).resolves.toMatchObject({ kind: "previewed" });

    expect(asked(transport).map(routeOf)).toEqual([
      "POST /v1/items/one/route/preview",
    ]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("fails a preview rather than queuing it when the pool cannot be reached", async () => {
    const { client, transport } = clientOver(() => json(200, {}));
    transport.unreachable(true);

    await expect(
      client.routing.preview("one", {
        destination: "vault",
        capability: "create",
        arguments: {},
      }),
    ).rejects.toBeInstanceOf(Unreachable);
    expect(read(client.outbox)).toEqual([]);
  });

  it("reads an output as text, and says so when a record kept none", async () => {
    const { client } = clientOver(
      () =>
        new Response("# a thought\n", {
          status: 200,
          headers: { "content-type": "text/markdown" },
        }),
    );

    await expect(client.routing.output("record-1")).resolves.toBe(
      "# a thought\n",
    );

    const { client: empty } = clientOver(() => refusal(404, "no-output"));
    await expect(empty.routing.output("record-1")).rejects.toThrow(
      "that delivery kept no copy of what it sent",
    );
  });

  it("surfaces a destination's refusal as itself", async () => {
    const { client } = clientOver(() => refusal(422, "unknown-destination"));

    await expect(
      client.routing.route("one", {
        destination: "nowhere",
        capability: "create",
        arguments: {},
      }),
    ).rejects.toBeInstanceOf(Refused);
  });
});

describe("reading a surface", () => {
  it("follows the position the last page handed back, and stops when exhausted", async () => {
    const seen: (string | null)[] = [];
    const { client } = clientOver((request) => {
      const after = new URL(request.url).searchParams.get("after");
      seen.push(after);

      return after === null
        ? json(200, {
            values: [anItem("one")],
            next: "/v1/feed?after=one&order=newest-first",
          })
        : json(200, { values: [anItem("two")] });
    });

    await client.loadFeed();
    expect(read(client.feed).more).toBe(true);

    await client.loadFeed();
    await client.loadFeed();

    expect(seen).toEqual([null, "one"]);
    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      "one",
      "two",
    ]);
    expect(read(client.feed).more).toBe(false);
  });

  it("says what went wrong rather than throwing at the shell", async () => {
    const { client } = clientOver(() => refusal(422, "bad-limit"));

    await client.loadFeed();

    const state: ListState = read(client.feed);
    expect(state.failure).toEqual({
      said: "the app asked for a page size this daemon will not serve",
      refused: true,
    });
    expect(state.loading).toBe(false);
  });

  it("falls back to naming a code the document does not declare", async () => {
    const { client } = clientOver(() => refusal(422, "invented-by-a-proxy"));

    await client.loadFeed();

    expect(read(client.feed).failure?.said).toBe(
      "refused: invented-by-a-proxy",
    );
  });

  it("starts each surface from the end its default names", async () => {
    const asked: (string | null)[] = [];
    const { client } = clientOver((request) => {
      asked.push(new URL(request.url).searchParams.get("order"));
      return json(200, { values: [] });
    });

    await client.loadQueue();
    await client.loadFeed();

    expect(asked).toEqual(["oldest-first", "newest-first"]);
    expect(read(client.queue).order).toBe("oldest-first");
    expect(read(client.feed).order).toBe("newest-first");
  });

  it("turns a surface around and reads it again from the start", async () => {
    const asked: string[] = [];
    const { client } = clientOver((request) => {
      const query = new URL(request.url).searchParams;
      asked.push(`${query.get("order")}/${query.get("after") ?? "-"}`);

      return query.get("order") === "oldest-first"
        ? json(200, {
            values: [anItem("oldest")],
            next: "/v1/queue?after=oldest&order=oldest-first",
          })
        : json(200, { values: [anItem("newest")] });
    });

    await client.loadQueue();
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["oldest"]);

    await client.loadQueue("newest-first");

    expect(asked).toEqual(["oldest-first/-", "newest-first/-"]);
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newest"]);
    expect(read(client.queue).order).toBe("newest-first");
  });

  it("refuses to turn around while a read is in flight, rather than stitching the two", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    const { client } = clientOver(async (request) => {
      const query = new URL(request.url).searchParams;
      if (query.get("order") === "oldest-first") {
        await held;
        return json(200, {
          values: [anItem("oldest")],
          next: "/v1/queue?after=oldest&order=oldest-first",
        });
      }
      return json(200, { values: [anItem("newest")] });
    });

    const walking = client.loadQueue();
    await client.loadQueue("newest-first");
    release();
    await walking;

    expect(read(client.queue).order).toBe("oldest-first");
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["oldest"]);
  });

  it("turns an exhausted surface around, which is the whole point of the control", async () => {
    const { client } = clientOver((request) =>
      new URL(request.url).searchParams.get("order") === "oldest-first"
        ? json(200, { values: [anItem("oldest")] })
        : json(200, { values: [anItem("newest")] }),
    );

    await client.loadQueue();
    expect(read(client.queue).more).toBe(false);

    await client.loadQueue("newest-first");

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newest"]);
    expect(read(client.queue).order).toBe("newest-first");
  });

  it("goes on paging when the order it is given is the one it is already in", async () => {
    const asked: (string | null)[] = [];
    const { client } = clientOver((request) => {
      const after = new URL(request.url).searchParams.get("after");
      asked.push(after);

      return after === null
        ? json(200, {
            values: [anItem("one")],
            next: "/v1/queue?after=one&order=oldest-first",
          })
        : json(200, { values: [anItem("two")] });
    });

    await client.loadQueue("oldest-first");
    await client.loadQueue("oldest-first");

    expect(asked).toEqual([null, "one"]);
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "one",
      "two",
    ]);
  });

  it("places a returned item by rank in whichever order the queue is being read", async () => {
    const { client } = clientOver(async (request) =>
      routeOf(request) === "GET /v1/queue"
        ? json(200, {
            values: [
              anItem("newer", { createdAt: "2022-01-01T00:00:00.000Z" }),
              anItem("older", { createdAt: "2020-01-01T00:00:00.000Z" }),
            ],
          })
        : captured(anItem(((await request.json()) as { id: string }).id)),
    );

    await client.loadQueue("newest-first");
    const fresh = await client.capture({ channel: "web", text: "new" });

    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      fresh.id,
      "newer",
      "older",
    ]);
  });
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

describe("a pool that did not decide", () => {
  it("keeps a 5xx out of the refusal grammar and drains again", async () => {
    let broken = true;
    const { client } = clientOver(async (request) => {
      if (broken) return json(500, { error: { code: "internal" } });

      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    const optimistic = await client.capture({ channel: "web", text: "held" });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("unreachable");
    expect(read(client.outbox)[0]?.failure).toBe(
      "the daemon is having trouble; this will be tried again",
    );
    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);

    broken = false;
    await client.drain();
    expect(read(client.outbox)).toEqual([]);
  });

  it("keeps the pool reached through a 503 it wrote itself, and sends again", async () => {
    let reclaimed = true;
    const { client } = clientOver(async (request) => {
      if (reclaimed) return json(503, { error: { code: "blob-reclaimed" } });

      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });
    const reaches: boolean[] = [];
    const watched = client.reachable.subscribe((reach) =>
      reaches.push(reach.yes),
    );

    await client.capture({ channel: "web", text: "held" });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("unreachable");
    expect(read(client.outbox)[0]?.failure).toBe(
      "the file was cleared away as it arrived; it will be sent again",
    );
    expect(reaches).not.toContain(false);

    reclaimed = false;
    await client.drain();
    expect(read(client.outbox)).toEqual([]);
    watched.unsubscribe();
  });

  it("reads a 503 nobody wrote in its grammar as the pool out of reach", async () => {
    const { client } = clientOver(
      async () => new Response("Service Unavailable", { status: 503 }),
    );
    const reaches: boolean[] = [];
    const watched = client.reachable.subscribe((reach) =>
      reaches.push(reach.yes),
    );

    await client.capture({ channel: "web", text: "held" });
    await client.drain();

    expect(reaches.at(-1)).toBe(false);
    watched.unsubscribe();
  });

  it("still rolls back a 4xx, which is the pool saying no", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.feed).items).toEqual([]);
    expect(read(client.outbox)[0]?.state).toBe("refused");
  });
});

describe("an asset", () => {
  it("asks the transport where its bytes are, rather than building a URL", () => {
    const transport = mockTransport(() => json(200, {}));
    const client = createClient({
      transport,
      store: createMemoryStore(),
    });
    const item = {
      ...anItem("one"),
      payload: {
        type: "note",
        content: {},
        metadata: {},
        assets: [{ slot: "000", asset: "an asset/1" }],
      },
      assets: [
        {
          id: "an asset/1",
          filename: "photo.png",
          mime: "image/png",
          blob: "sha256-abc",
          bytes: 3,
        },
      ],
    };

    expect(client.attachments(item)).toEqual([
      {
        asset: "an asset/1",
        url: transport.assetUrl("an asset/1"),
        filename: "photo.png",
        mime: "image/png",
        bytes: 3,
      },
    ]);
    expect(client.assetContent("an asset/1")).toContain("an%20asset%2F1");
  });

  it("says what each attachment is by its media type, never by the payload's type", () => {
    const { client } = clientOver(() => json(200, {}));
    const attached = (mime: string) => ({
      ...anItem("one"),
      payload: {
        type: "note",
        content: {},
        metadata: {},
        assets: [{ slot: "000", asset: "a1" }],
      },
      assets: [
        {
          id: "a1",
          filename: "interview.opus",
          mime,
          blob: "sha256-abc",
          bytes: 3,
        },
      ],
    });

    expect(client.attachments(attached("image/png"))[0]?.mime).toBe(
      "image/png",
    );
    expect(client.attachments(attached("audio/opus"))[0]?.mime).toBe(
      "audio/opus",
    );
  });

  it("reads what an item says, and nothing where it said nothing", () => {
    const { client } = clientOver(() => json(200, {}));

    expect(client.says(anItem("one"))).toBe("one");
    expect(
      client.says({
        ...anItem("two"),
        payload: { type: "note", content: {}, metadata: {}, assets: [] },
      }),
    ).toBe("");
  });
});

describe("the store", () => {
  it("follows the cache and the outbox into it as they change", async () => {
    const { client, store, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const optimistic = await client.capture({ channel: "web", text: "held" });
    await client.drain();

    const held: readonly PendingOperation[] = await store.readOutbox();
    expect(held).toHaveLength(1);
    expect(held[0]?.operation.kind).toBe("capture");
    expect((await store.readItems()).map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
  });
});

const ids = (list: ListState) => list.items.map((item) => item.id);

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

describe("one operation drained", () => {
  /** Tags of `one` answered at once, except `idea`, which waits until released. */
  function poolHoldingIdea() {
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const { client, transport } = clientOver(async (request) => {
      if (routeOf(request) !== "POST /v1/items/one/tag")
        return json(200, { values: [] });
      const { tag } = (await request.clone().json()) as { tag: string };
      if (tag === "idea") await gate;
      if (tag === "refused") return refusal(409, "template-unroutable");
      return json(200, anItem("one"));
    });
    return { client, transport, release };
  }

  it("answers once its operation lands, while another on its item is still to send", async () => {
    const { client, release } = poolHoldingIdea();

    const first = await client.tag("one", "route/vault");
    await client.tag("one", "idea");
    expect(first).toBeDefined();

    let done = false;
    const waiting = client.drained(first!).then(() => (done = true));
    await until(() => done);

    expect(read(client.undrained).has("one")).toBe(true);
    release();
    await waiting;
    await client.drain();
  });

  it("answers once its operation is refused", async () => {
    const { client } = poolHoldingIdea();

    const refused = await client.tag("one", "refused");
    await client.drained(refused!);

    expect(read(client.outbox)[0]?.state).toBe("refused");
  });

  it("does not answer while its operation is still to send", async () => {
    const { client, transport, release } = poolHoldingIdea();

    const idea = await client.tag("one", "idea");
    let done = false;
    void client.drained(idea!).then(() => (done = true));
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    await new Promise((settle) => setTimeout(settle, 0));

    expect(done).toBe(false);
    release();
    await until(() => done);
  });

  it("answers once its operation is recalled", async () => {
    const { client, transport, release } = poolHoldingIdea();

    await client.tag("one", "idea");
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    const behind = await client.tag("one", "route/vault");

    let done = false;
    const waiting = client.drained(behind!).then(() => (done = true));
    const recalling = client.recall("one", "route/vault");
    await until(() => done);

    release();
    await Promise.all([waiting, recalling]);
  });

  it("answers at once for one the outbox does not hold", async () => {
    const { client } = poolHoldingIdea();

    await client.drained("never-queued");
  });
});

describe("routing answers landing over what is still to send", () => {
  it("keeps an unsent tag drawn over the items a cancel gave back", async () => {
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const { client, transport } = clientOver(async (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, { values: [anItem("one")] });
      if (route === "POST /v1/items/one/tag") {
        await gate;
        return json(200, anItem("one"));
      }
      if (route === "POST /v1/routing/cancel")
        return json(200, {
          values: [{ record: "r1", outcome: "cancelled", item: anItem("one") }],
        });
      return json(200, { values: [] });
    });
    await client.loadQueue();

    await client.tag("one", "reading");
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    await client.routing.cancelMany(["r1"]);

    expect(read(client.held("one"))?.tags?.map((tag) => tag.name)).toEqual([
      "reading",
    ]);

    release();
    await client.drain();
  });
});
