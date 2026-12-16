import { afterEach, describe, expect, it, vi } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { createClient } from "../client";
import { read } from "#testing/observing";
import { anItem, routeOf } from "#testing/pool";
import { json, mockTransport, type Handler } from "#testing/transport";
import type { Item } from "#api/types";
import type { Client, ListState } from "../types";
import type { ActionsSince } from "./watching";

const ids = (list: ListState) => list.items.map((item) => item.id);

const built: Client[] = [];

afterEach(() => {
  for (const client of built.splice(0)) client.close();
  vi.useRealTimers();
});

function clientOver(handler: Handler, store = createMemoryStore()) {
  const transport = mockTransport(handler);
  const client = createClient({ transport, store });
  built.push(client);
  return { client, transport };
}

/** Lets everything the client starts on its own run to a stop. */
async function quiet(): Promise<void> {
  for (let turns = 0; turns < 20; turns += 1) {
    await vi.advanceTimersByTimeAsync(0);
  }
}

function anAction(
  id: string,
  kind: string,
  subject?: string,
  detail: Record<string, unknown> = {},
) {
  return {
    id,
    kind,
    ...(subject === undefined ? {} : { subject }),
    by: { kind: "person" },
    at: "2026-09-08T10:00:00.000Z",
    detail,
  };
}

const ROUTED = {
  records: 1,
  pending: 0,
  to: [{ kind: "destination", destination: "vault" }],
  templates: ["research"],
} satisfies Item["routing"];

type Page = { readonly values: readonly Item[]; readonly next?: string };

type Pool = {
  readonly after?: readonly Record<string, unknown>[];
  readonly queue?: Page;
  readonly feed?: Page;
  /** What a read of an item answers, by id; an id missing here the pool does not hold. */
  readonly items?: Readonly<Record<string, Item>>;
};

const MORE = "/v1/queue?after=2026-08-17T10:00:00.000Z,two";

/**
 * The queue holds two, and the log answers a first page that is only the mark,
 * then whatever the test has happen after it. Read again, `one` has been routed.
 */
function pool(...after: Record<string, unknown>[]) {
  return poolWith({ after });
}

function poolWith({
  after = [],
  queue = { values: [anItem("one"), anItem("two")] },
  feed = { values: [] },
  items = { one: anItem("one", { routing: ROUTED }) },
}: Pool) {
  let turns = 0;
  return (request: Request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, queue);
    if (route === "GET /v1/feed") return json(200, feed);

    if (route === "GET /v1/items") {
      const asked = new URL(request.url).searchParams.getAll("id");
      return json(200, {
        values: asked.flatMap((id) => (id in items ? [items[id]] : [])),
      });
    }

    if (route === "GET /v1/actions") {
      turns += 1;
      return json(200, {
        values: turns === 1 ? [anAction("a0", "captured")] : after,
      });
    }

    return json(200, { values: [] });
  };
}

/** Subscribing is what builds the watcher; nothing asks before somebody looks. */
function watch(client: Client, heard: ActionsSince[] = []): () => void {
  const held = client.actions
    .watch()
    .subscribe((since) => void heard.push(since));
  return () => held.unsubscribe();
}

/** The mark, then one turn of the tempo and everything it reads. */
async function turn(): Promise<void> {
  await quiet();
  await vi.advanceTimersByTimeAsync(10_000);
  await quiet();
}

const itemsAsked = (sent: readonly Request[]) =>
  sent
    .filter((request) => routeOf(request) === "GET /v1/items")
    .map((request) => new URL(request.url).searchParams.getAll("id"));

describe("what the pool did while nobody was asking", () => {
  it("takes a row off the queue when the log says it was processed", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      pool(anAction("a1", "routed", "one"), anAction("a0", "captured")),
    );

    await client.enter("queue");
    expect(ids(read(client.queue))).toEqual(["one", "two"]);

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(ids(read(client.queue))).toEqual(["two"]);
    stop();
  });

  it("takes a row off the queue when a trigger tag fires, before anything has landed", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      pool(anAction("a1", "template-fired", "one"), anAction("a0", "captured")),
    );

    await client.enter("queue");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(ids(read(client.queue))).toEqual(["two"]);
    stop();
  });

  it("takes a row off the queue when a person's route is held for its window, on another device", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      pool(anAction("a1", "delivery-held", "one"), anAction("a0", "captured")),
    );

    await client.enter("queue");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(ids(read(client.queue))).toEqual(["two"]);
    stop();
  });

  it("reads a routed item again, so the copy it holds stops saying it is work", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(
      pool(anAction("a1", "routed", "one"), anAction("a0", "captured")),
    );

    await client.enter("queue");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(itemsAsked(transport.sent)).toEqual([["one"]]);
    expect(read(client.held("one"))?.routing).toEqual(ROUTED);
    stop();
  });

  it("reads nothing again for an item it does not hold", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(
      pool(anAction("a1", "routed", "elsewhere"), anAction("a0", "captured")),
    );

    await client.enter("queue");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(itemsAsked(transport.sent)).toEqual([]);
    stop();
  });

  it("leaves an item alone while an operation on it is still to send", async () => {
    vi.useFakeTimers();
    let answer: (response: Response) => void = () => undefined;
    const answered = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const routed = pool(
      anAction("a1", "routed", "one"),
      anAction("a0", "captured"),
    );
    const { client, transport } = clientOver((request) =>
      routeOf(request) === "POST /v1/items/one/tag"
        ? answered
        : routed(request),
    );

    await client.enter("queue");
    await client.tag("one", "art");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(itemsAsked(transport.sent)).toEqual([]);
    expect(read(client.held("one"))?.tags?.map((tag) => tag.name)).toEqual([
      "art",
    ]);

    answer(json(200, anItem("one", { tags: [] })));
    stop();
  });

  it("leaves a row a trigger tag fired on the queue until the tag's own answer takes it off", async () => {
    vi.useFakeTimers();
    let answer: (response: Response) => void = () => undefined;
    const answered = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const fired = pool(
      anAction("a1", "template-fired", "one"),
      anAction("a0", "captured"),
    );
    const { client } = clientOver((request) =>
      routeOf(request) === "POST /v1/items/one/tag" ? answered : fired(request),
    );

    await client.enter("queue");
    await client.tag("one", "route/research");

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();
    expect(
      heard.flatMap((since) => since.actions.map((one) => one.id)),
    ).toEqual(["a1"]);
    expect(ids(read(client.queue))).toEqual(["one", "two"]);

    const left: boolean[] = [];
    const watching = client.undrained.subscribe((held) => {
      if (!held.has("one")) left.push(ids(read(client.queue)).includes("one"));
    });
    answer(
      json(
        200,
        anItem("one", {
          routing: { records: 1, pending: 1, to: [], templates: [] },
        }),
      ),
    );
    await quiet();

    expect(ids(read(client.queue))).toEqual(["two"]);
    expect(left).toEqual([false]);
    watching.unsubscribe();
    stop();
  });

  it("takes a row off the queue whose operation another process is sending", async () => {
    vi.useFakeTimers();
    const store = createMemoryStore();
    await store.writeOperation({
      id: "theirs",
      operation: { kind: "tag", item: "one", tag: "route/research" },
      at: "2026-09-08T09:59:00.000Z",
      state: "sending",
      until: "2999-01-01T00:00:00.000Z",
    });
    const { client, transport } = clientOver(
      pool(anAction("a1", "template-fired", "one"), anAction("a0", "captured")),
      store,
    );

    await client.enter("queue");
    expect(read(client.undrained).has("one")).toBe(true);

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["two"]);
    expect(
      transport.sent.filter(
        (request) => routeOf(request) === "POST /v1/items/one/tag",
      ),
    ).toEqual([]);
    stop();
  });

  it("leaves the queue alone for an action that processed nothing", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      pool(anAction("a1", "tagged", "one"), anAction("a0", "captured")),
    );

    await client.enter("queue");

    const stop = watch(client);
    await quiet();
    await vi.advanceTimersByTimeAsync(10_000);
    await quiet();

    expect(ids(read(client.queue))).toEqual(["one", "two"]);
    stop();
  });

  it("asks the pool nothing while nobody is watching", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(pool());

    await client.enter("queue");
    await quiet();
    await vi.advanceTimersByTimeAsync(60_000);
    await quiet();

    expect(transport.sent.map(routeOf)).not.toContain("GET /v1/actions");
  });
});

const LATER = "2026-09-08T09:00:00.000Z";

const fresh = (id: string, overrides: Partial<Item> = {}) =>
  anItem(id, { createdAt: LATER, ...overrides });

describe("what arrived from elsewhere", () => {
  it("lands a capture at the head of the feed, read with the others in one request", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(
      poolWith({
        feed: { values: [anItem("one"), anItem("two")] },
        after: [
          anAction("a2", "captured", "new-b"),
          anAction("a1", "captured", "new-a"),
          anAction("a0", "captured"),
        ],
        items: {
          "new-a": fresh("new-a"),
          "new-b": fresh("new-b", { createdAt: "2026-09-08T09:01:00.000Z" }),
        },
      }),
    );
    await client.enter("feed");

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(ids(read(client.feed)).slice(0, 2)).toEqual(["new-b", "new-a"]);
    expect(itemsAsked(transport.sent)).toEqual([["new-a", "new-b"]]);
    expect(heard[0]?.arrived).toEqual(["new-a", "new-b"]);
    stop();
  });

  it("leaves a capture to the queue's next page while there is one", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        queue: { values: [anItem("one"), anItem("two")], next: MORE },
        after: [anAction("a1", "captured", "new"), anAction("a0", "captured")],
        items: { new: fresh("new") },
      }),
    );
    await client.enter("queue");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["one", "two"]);
    stop();
  });

  it("appends a capture to a queue read to its end", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        after: [anAction("a1", "captured", "new"), anAction("a0", "captured")],
        items: { new: fresh("new") },
      }),
    );
    await client.enter("queue");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["one", "two", "new"]);
    stop();
  });

  it("keeps a capture off a filter it does not match, and on the whole page beside it", async () => {
    vi.useFakeTimers();
    const quote = {
      name: "kind/quote",
      by: { kind: "person" as const },
      addedAt: LATER,
    };
    const { client } = clientOver(
      poolWith({
        feed: { values: [anItem("one", { tags: [quote] })] },
        after: [
          anAction("a2", "captured", "quoted"),
          anAction("a1", "captured", "plain"),
          anAction("a0", "captured"),
        ],
        items: {
          plain: fresh("plain"),
          quoted: fresh("quoted", { tags: [quote] }),
        },
      }),
    );
    await client.enter("feed");
    await client.enter("feed", undefined, { tags: ["kind/quote"] });

    const stop = watch(client);
    await turn();

    expect(ids(read(client.feed))).toEqual(["quoted", "one"]);
    await client.enter("feed");
    expect(ids(read(client.feed))).toEqual(["quoted", "plain", "one"]);
    stop();
  });

  it("reads the item a revision made, which the action names in its detail", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(
      poolWith({
        after: [
          anAction("a1", "revised", "one", { revision: "one-again" }),
          anAction("a0", "captured"),
        ],
        items: { "one-again": fresh("one-again", { revisionOf: "one" }) },
      }),
    );
    await client.enter("queue");

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(itemsAsked(transport.sent)).toEqual([["one-again"]]);
    expect(ids(read(client.queue))).toEqual(["two", "one-again"]);
    expect(heard[0]?.arrived).toEqual(["one-again"]);
    stop();
  });

  it("puts an item unarchived elsewhere back on the queue", async () => {
    vi.useFakeTimers();
    const archived = anItem("gone", {
      createdAt: "2026-08-17T09:00:00.000Z",
      archived: { archivedAt: "2026-08-17T11:00:00.000Z" },
    });
    const { client } = clientOver(
      poolWith({
        feed: { values: [archived] },
        after: [
          anAction("a1", "unarchived", "gone"),
          anAction("a0", "captured"),
        ],
        items: { gone: anItem("gone", { createdAt: archived.createdAt }) },
      }),
    );
    await client.enter("feed");
    await client.enter("queue");
    expect(ids(read(client.queue))).toEqual(["one", "two"]);

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(ids(read(client.queue))).toEqual(["gone", "one", "two"]);
    expect(heard[0]?.arrived).toEqual([]);
    stop();
  });

  it("puts an item it never held back on the queue when its delivery is given up on", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        after: [
          anAction("a1", "work-abandoned", "back", { record: "record-1" }),
          anAction("a0", "captured"),
        ],
        items: {
          back: anItem("back", { createdAt: "2026-08-17T09:00:00.000Z" }),
        },
      }),
    );
    await client.enter("queue");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["back", "one", "two"]);
    stop();
  });

  it("files a capture a trigger tag fired on the feed, and not on the queue", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        after: [
          anAction("a2", "template-fired", "filed"),
          anAction("a1", "captured", "filed"),
          anAction("a0", "captured"),
        ],
        feed: { values: [anItem("two"), anItem("one")] },
        items: { filed: fresh("filed", { routing: ROUTED }) },
      }),
    );
    await client.enter("feed");
    await client.enter("queue");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["one", "two"]);
    expect(ids(read(client.feed))).toEqual(["filed", "two", "one"]);
    stop();
  });

  it("forgets a held item the pool left out of its answer", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        after: [anAction("a1", "routed", "two"), anAction("a0", "captured")],
      }),
    );
    await client.enter("queue");

    const stop = watch(client);
    await turn();

    expect(read(client.held("two"))).toBeUndefined();
    expect(ids(read(client.queue))).toEqual(["one"]);
    stop();
  });

  it("says nothing arrived for a capture it made itself", async () => {
    vi.useFakeTimers();
    let mine = "";
    const over = poolWith({ items: {} });
    let turns = 0;
    const { client, transport } = clientOver(async (request) => {
      const route = routeOf(request);
      if (route === "POST /v1/captures") {
        const body = (await request.json()) as { id: string };
        mine = body.id;
        return json(201, {
          kind: "captured",
          item: fresh(mine),
          matchedOn: "id",
        });
      }
      if (route === "GET /v1/actions") {
        turns += 1;
        return json(200, {
          values:
            turns === 1
              ? [anAction("a0", "captured")]
              : [anAction("a1", "captured", mine), anAction("a0", "captured")],
        });
      }
      return over(request);
    });
    await client.enter("feed");

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await quiet();
    await client.capture({ channel: "web", text: "mine" });
    await turn();

    expect(heard[0]?.arrived).toEqual([]);
    expect(itemsAsked(transport.sent)).toEqual([]);
    stop();
  });

  it("reads no revision of an item with an edit still to send", async () => {
    vi.useFakeTimers();
    let answer: (response: Response) => void = () => undefined;
    const answered = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const revised = poolWith({
      after: [
        anAction("a1", "revised", "one", { revision: "one-again" }),
        anAction("a0", "captured"),
      ],
      items: { "one-again": fresh("one-again") },
    });
    const { client, transport } = clientOver((request) =>
      routeOf(request) === "POST /v1/items/one/edit"
        ? answered
        : revised(request),
    );
    await client.enter("queue");
    await client.edit(
      "one",
      { type: "note", content: { text: "again" }, metadata: {}, assets: [] },
      "test",
    );

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(itemsAsked(transport.sent)).toEqual([]);
    expect(heard[0]?.arrived).toEqual([]);

    answer(json(500, {}));
    stop();
  });

  it("keeps the optimistic copy of an item tagged while its read was out", async () => {
    vi.useFakeTimers();
    let answer: (response: Response) => void = () => undefined;
    const reading = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    let tagging: (response: Response) => void = () => undefined;
    const tagged = new Promise<Response>((resolve) => {
      tagging = resolve;
    });
    const over = poolWith({
      after: [anAction("a1", "unarchived", "one"), anAction("a0", "captured")],
    });
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/items") return reading;
      if (route === "POST /v1/items/one/tag") return tagged;
      return over(request);
    });
    await client.enter("queue");

    const stop = watch(client);
    await turn();
    await client.tag("one", "art");
    answer(json(200, { values: [anItem("one", { tags: [] })] }));
    await quiet();

    expect(read(client.held("one"))?.tags?.map((tag) => tag.name)).toEqual([
      "art",
    ]);
    tagging(json(200, anItem("one")));
    stop();
  });

  it("keeps a newer copy over an answer read before it", async () => {
    vi.useFakeTimers();
    let answer: (response: Response) => void = () => undefined;
    const reading = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const over = poolWith({
      after: [anAction("a1", "unarchived", "one"), anAction("a0", "captured")],
    });
    const { client } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/items") return reading;
      if (route === "POST /v1/items/one/tag")
        return json(
          200,
          anItem("one", {
            modifiedAt: "2026-09-08T10:00:01.000Z",
            tags: [{ name: "art", by: { kind: "person" }, addedAt: LATER }],
          }),
        );
      return over(request);
    });
    await client.enter("queue");

    const stop = watch(client);
    await turn();
    await client.tag("one", "art");
    await quiet();
    answer(json(200, { values: [anItem("one", { tags: [] })] }));
    await quiet();

    expect(read(client.held("one"))?.tags?.map((tag) => tag.name)).toEqual([
      "art",
    ]);
    stop();
  });

  it("reads a revision made elsewhere of an item it has only a tag to send for", async () => {
    vi.useFakeTimers();
    const over = poolWith({
      after: [
        anAction("a1", "revised", "one", { revision: "one-again" }),
        anAction("a0", "captured"),
      ],
      items: { "one-again": fresh("one-again", { revisionOf: "one" }) },
    });
    const { client, transport } = clientOver((request) =>
      routeOf(request) === "POST /v1/items/one/tag"
        ? new Promise<Response>(() => undefined)
        : over(request),
    );
    await client.enter("queue");
    await client.tag("one", "art");

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(itemsAsked(transport.sent)).toEqual([["one-again"]]);
    expect(heard[0]?.arrived).toEqual(["one-again"]);
    stop();
  });

  it("lands a capture at the head of a queue read newest first", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        queue: { values: [anItem("two"), anItem("one")], next: MORE },
        after: [anAction("a1", "captured", "new"), anAction("a0", "captured")],
        items: { new: fresh("new") },
      }),
    );
    await client.enter("queue", "newest-first");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.queue))).toEqual(["new", "two", "one"]);
    stop();
  });

  it("leaves a capture to the next page of a feed read oldest first", async () => {
    vi.useFakeTimers();
    const { client } = clientOver(
      poolWith({
        feed: { values: [anItem("one"), anItem("two")], next: MORE },
        after: [anAction("a1", "captured", "new"), anAction("a0", "captured")],
        items: { new: fresh("new") },
      }),
    );
    await client.enter("feed", "oldest-first");

    const stop = watch(client);
    await turn();

    expect(ids(read(client.feed))).toEqual(["one", "two"]);
    stop();
  });
});

describe("an operation another process over the store sends", () => {
  /**
   * Two processes over one store and one pool. The first sends a tag the pool
   * routes `one` by, and its request waits until released.
   */
  function sharing() {
    const store = createMemoryStore();
    let routed = false;
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));

    const answering: Handler = async (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, {
          values: routed ? [anItem("two")] : [anItem("one"), anItem("two")],
        });
      if (route === "POST /v1/items/one/tag") {
        await gate;
        routed = true;
        return json(200, anItem("one", { routing: ROUTED }));
      }
      if (route === "GET /v1/items/one")
        return json(200, anItem("one", { routing: ROUTED }));
      if (route === "GET /v1/items") {
        const asked = new URL(request.url).searchParams.getAll("id");
        return json(200, {
          values: asked.includes("one")
            ? [anItem("one", { routing: ROUTED })]
            : [],
        });
      }
      return json(200, { values: [] });
    };

    const first = clientOver(answering, store);
    const second = clientOver(answering, store);
    return { first, second, release };
  }

  it("is read back when it leaves this outbox, so the row it processed leaves this queue", async () => {
    const { first, second, release } = sharing();
    await second.client.enter("queue");
    expect(ids(read(second.client.queue))).toEqual(["one", "two"]);

    await first.client.tag("one", "route/vault");
    await vi.waitFor(() => {
      expect(
        first.transport.sent.some(
          (one) => routeOf(one) === "POST /v1/items/one/tag",
        ),
      ).toBe(true);
    });

    // Read back from the store while the first process holds its lease.
    await second.client.drain();
    expect(read(second.client.outbox)).toHaveLength(1);

    release();
    await first.client.drain();
    await second.client.drain();

    expect(read(second.client.outbox)).toEqual([]);
    expect(
      second.transport.sent.some((one) =>
        routeOf(one).startsWith("GET /v1/items"),
      ),
    ).toBe(true);
    expect(ids(read(second.client.queue))).toEqual(["two"]);
  });
});

describe("an operation another process over the store sees refused", () => {
  it("is taken off what this process drew once it is refused", async () => {
    const store = createMemoryStore();
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const one = anItem("one", {
      tags: [
        {
          name: "mine",
          by: { kind: "person" },
          addedAt: "2026-08-17T10:00:00.000Z",
        },
      ],
    });

    const answering: Handler = async (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, { values: [anItem("one"), anItem("two")] });
      if (route === "POST /v1/items/one/tag") {
        const body = (await request.clone().json()) as { tag: string };
        if (body.tag === "mine") return json(200, one);
        await gate;
        return json(422, { error: { code: "no-such-tag" } });
      }
      if (route === "GET /v1/items") return json(200, { values: [one] });
      return json(200, { values: [] });
    };
    const first = clientOver(answering, store);
    const second = clientOver(answering, store);
    const tagsOfOne = () =>
      read(second.client.queue)
        .items.find((item) => item.id === "one")
        ?.tags.map((tag) => tag.name);

    await second.client.enter("queue");
    await first.client.tag("one", "theirs");
    await vi.waitFor(() => {
      expect(
        first.transport.sent.some(
          (one) => routeOf(one) === "POST /v1/items/one/tag",
        ),
      ).toBe(true);
    });
    await second.client.drain();
    await second.client.tag("one", "mine");
    await second.client.drain();
    expect(tagsOfOne()).toEqual(["mine", "theirs"]);

    release();
    await first.client.drain();
    await second.client.drain();

    expect(tagsOfOne()).toEqual(["mine"]);
  });
});

describe("a batch another process over the store sends", () => {
  it("is read back in as few reads as the pool allows when it leaves", async () => {
    const store = createMemoryStore();
    const items = Array.from({ length: 150 }, (_, at) => `item-${String(at)}`);
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const answering: Handler = async (request) => {
      const route = routeOf(request);
      if (route === "POST /v1/batches") {
        await gate;
        const body = (await request.clone().json()) as { batch: string };
        return json(200, { batch: body.batch, values: [] });
      }
      if (route === "GET /v1/items") {
        const asked = new URL(request.url).searchParams.getAll("id");
        return json(200, { values: asked.map((id) => anItem(id)) });
      }
      return json(200, { values: [] });
    };
    const first = clientOver(answering, store);
    const second = clientOver(answering, store);

    await first.client.batch(items, { kind: "archive" });
    await vi.waitFor(() => {
      expect(
        first.transport.sent.some((one) => routeOf(one) === "POST /v1/batches"),
      ).toBe(true);
    });
    await second.client.drain();
    expect(read(second.client.outbox)).toHaveLength(1);

    release();
    await first.client.drain();
    await second.client.drain();

    expect(itemsAsked(second.transport.sent).map((ids) => ids.length)).toEqual([
      100, 50,
    ]);
  });
});

describe("a read of many items another process left behind", () => {
  it("changes nothing where any part of it fails", async () => {
    const store = createMemoryStore();
    const items = Array.from({ length: 150 }, (_, at) => `item-${String(at)}`);
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    let landed = false;
    const answering: Handler = async (request) => {
      const route = routeOf(request);
      if (route === "POST /v1/batches") {
        await gate;
        landed = true;
        const body = (await request.clone().json()) as { batch: string };
        return json(200, { batch: body.batch, values: [] });
      }
      if (route === "GET /v1/items") {
        const asked = new URL(request.url).searchParams.getAll("id");
        if (landed && asked.includes("item-120"))
          return json(500, { error: { code: "internal" } });
        return json(200, {
          values: asked.map((id) =>
            anItem(
              id,
              landed
                ? {
                    modifiedAt: "2026-09-08T11:00:00.000Z",
                    archived: { archivedAt: "2026-09-08T11:00:00.000Z" },
                  }
                : {},
            ),
          ),
        });
      }
      return json(200, { values: [] });
    };
    const first = clientOver(answering, store);
    const second = clientOver(answering, store);
    await second.client.hold(items);

    await first.client.batch(items, { kind: "archive" });
    await vi.waitFor(() => {
      expect(
        first.transport.sent.some((one) => routeOf(one) === "POST /v1/batches"),
      ).toBe(true);
    });
    await second.client.drain();

    release();
    await first.client.drain();
    await second.client.drain();

    expect(read(second.client.outbox)).toEqual([]);
    expect(
      items.filter(
        (id) => read(second.client.held(id))?.archived !== undefined,
      ),
    ).toEqual([]);
  });
});

describe("a catch-up longer than one page", () => {
  it("reads the queue again, so a row an action older than the page processed leaves", async () => {
    vi.useFakeTimers();
    const newest = Array.from({ length: 25 }, (_, at) =>
      anAction(`b${String(29 - at)}`, "tagged", "two", {
        tag: `t${String(at)}`,
      }),
    );
    let turns = 0;
    let routed = false;
    const { client, transport } = clientOver((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue")
        return json(200, {
          values: routed ? [anItem("two")] : [anItem("one"), anItem("two")],
        });
      if (route === "GET /v1/actions") {
        turns += 1;
        if (turns === 1)
          return json(200, { values: [anAction("a0", "captured")] });
        routed = true;
        return json(200, {
          values: newest,
          next: "/v1/actions?after=2026-09-08T10:00:00.000Z,b5",
        });
      }
      return json(200, { values: [] });
    });
    await client.enter("queue");
    expect(ids(read(client.queue))).toEqual(["one", "two"]);
    const queueReads = () =>
      transport.sent.filter((request) => routeOf(request) === "GET /v1/queue")
        .length;
    const before = queueReads();

    const heard: ActionsSince[] = [];
    const stop = watch(client, heard);
    await turn();

    expect(heard.at(-1)?.more).toBe(true);
    expect(queueReads()).toBe(before + 1);
    expect(ids(read(client.queue))).toEqual(["two"]);
    stop();
  });

  it("reads nothing again where the read reached its mark", async () => {
    vi.useFakeTimers();
    const { client, transport } = clientOver(
      pool(
        anAction("a1", "tagged", "two", { tag: "idea" }),
        anAction("a0", "captured"),
      ),
    );
    await client.enter("queue");
    const queueReads = () =>
      transport.sent.filter((request) => routeOf(request) === "GET /v1/queue")
        .length;
    const before = queueReads();

    const stop = watch(client);
    await turn();

    expect(queueReads()).toBe(before);
    stop();
  });
});

describe("a catch-up longer than one page, over a queue walked deep", () => {
  const minute = (at: number) =>
    `2026-08-17T${String(10 + Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}:00.000Z`;
  const row = (at: number) =>
    anItem(`row-${String(at).padStart(2, "0")}`, { createdAt: minute(at) });

  /**
   * A queue of `held()` rows read oldest first, 25 to a page, and a log whose
   * second read misses the mark. `slow` holds a read of the page after the
   * named row until released.
   */
  function deep(held: () => readonly Item[], slow?: string) {
    let turns = 0;
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const newest = Array.from({ length: 25 }, (_, at) =>
      anAction(`b${String(at)}`, "tagged", "elsewhere", { tag: "t" }),
    );
    const handler: Handler = async (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/actions") {
        turns += 1;
        return json(
          200,
          turns === 1
            ? { values: [anAction("a0", "captured")] }
            : {
                values: newest,
                next: "/v1/actions?after=2026-09-08T10:00:00.000Z,b24",
              },
        );
      }
      if (route === "GET /v1/queue") {
        const url = new URL(request.url);
        const after = url.searchParams.get("after");
        const tag = url.searchParams.getAll("tag");
        if (slow !== undefined && after?.endsWith(`,${slow}`)) await gate;
        const kept = held().filter((item) =>
          tag.every((name) => item.tags?.some((one) => one.name === name)),
        );
        const from =
          after === null
            ? 0
            : kept.findIndex((item) => after.endsWith(`,${item.id}`)) + 1;
        const values = kept.slice(from, from + 25);
        const last = values.at(-1);
        return json(200, {
          values,
          ...(from + 25 < kept.length && last !== undefined
            ? { next: `/v1/queue?after=${last.createdAt},${last.id}` }
            : {}),
        });
      }
      return json(200, { values: [] });
    };
    return { handler, release };
  }

  it("keeps the rows walked below the fresh first page", async () => {
    vi.useFakeTimers();
    let rows = Array.from({ length: 60 }, (_, at) => row(at));
    const { handler } = deep(() => rows);
    const { client } = clientOver(handler);
    await client.enter("queue");
    await client.loadQueue();
    await client.loadQueue();
    expect(read(client.queue).items).toHaveLength(60);

    const stop = watch(client);
    rows = rows.filter((item) => item.id !== "row-03");
    await turn();

    const after = ids(read(client.queue));
    expect(after).toHaveLength(59);
    expect(after).not.toContain("row-03");
    expect(after.at(-1)).toBe("row-59");
    stop();
  });

  it("leaves no gap where a page was still being read as the head was read again", async () => {
    vi.useFakeTimers();
    const rows = Array.from({ length: 60 }, (_, at) => row(at));
    const { handler, release } = deep(() => rows, "row-49");
    const { client } = clientOver(handler);
    await client.enter("queue");
    await client.loadQueue();
    const third = client.loadQueue();
    await quiet();

    const stop = watch(client);
    await turn();
    release();
    await third;
    await quiet();

    expect(ids(read(client.queue))).toEqual(rows.map((item) => item.id));
    stop();
  });

  it("reads the whole feed kept beside a filtered one again", async () => {
    vi.useFakeTimers();
    const tagged = {
      name: "idea",
      by: { kind: "person" },
      addedAt: minute(0),
    } as const;
    let rows = Array.from({ length: 30 }, (_, at) =>
      at % 2 === 0 ? { ...row(at), tags: [tagged] } : row(at),
    );
    const { handler: queue } = deep(() => rows);
    const { client } = clientOver(async (request) => {
      if (routeOf(request) !== "GET /v1/feed") return queue(request);
      const tag = new URL(request.url).searchParams.getAll("tag");
      const kept = [...rows]
        .reverse()
        .filter((item) =>
          tag.every((name) => item.tags?.some((one) => one.name === name)),
        );
      return json(200, {
        values: kept.slice(0, 25),
        next: "/v1/feed?after=x,y",
      });
    });
    await client.enter("feed");
    expect(ids(read(client.feed))).toContain("row-29");
    await client.enter("feed", undefined, { tags: ["idea"] });

    const stop = watch(client);
    rows = rows.filter((item) => item.id !== "row-29");
    await turn();
    await client.enter("feed", undefined, {});

    expect(ids(read(client.feed))).not.toContain("row-29");
    stop();
  });
});

describe("a page read on across a catch-up longer than one page", () => {
  const minute = (at: number) =>
    `2026-08-17T${String(10 + Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}:00.000Z`;
  const row = (at: number, id = `row-${String(at).padStart(2, "0")}`) =>
    anItem(id, { createdAt: minute(at), processedAt: minute(at) });

  type Gates = Map<string, Promise<void>>;

  /**
   * A surface of `held()` rows, 25 to a page, ordered by `rank`. A read whose
   * position ends in a key of `gates`, or the head under "head", waits for it.
   * The log's second read misses the mark.
   */
  function gated(
    route: "GET /v1/queue" | "GET /v1/feed",
    held: () => readonly Item[],
    gates: Gates,
  ): Handler {
    let turns = 0;
    const newest = Array.from({ length: 25 }, (_, at) =>
      anAction(`b${String(at)}`, "tagged", "elsewhere", { tag: "t" }),
    );
    return async (request) => {
      const asked = routeOf(request);
      if (asked === "GET /v1/actions") {
        turns += 1;
        return json(
          200,
          turns === 1
            ? { values: [anAction("a0", "captured")] }
            : {
                values: newest,
                next: "/v1/actions?after=2026-09-08T10:00:00.000Z,b24",
              },
        );
      }
      if (asked !== route) return json(200, { values: [] });
      const after = new URL(request.url).searchParams.get("after");
      const key = after === null ? "head" : after.slice(after.indexOf(",") + 1);
      await gates.get(key);
      const kept = held();
      const from =
        after === null
          ? 0
          : kept.findIndex((item) => after.endsWith(`,${item.id}`)) + 1;
      const values = kept.slice(from, from + 25);
      const last = values.at(-1);
      return json(200, {
        values,
        ...(from + 25 < kept.length && last !== undefined
          ? {
              next: `${route.slice(4)}?after=${route === "GET /v1/feed" ? last.processedAt : last.createdAt},${last.id}`,
            }
          : {}),
      });
    };
  }

  function gate(gates: Gates, key: string): () => void {
    let open = () => {};
    gates.set(key, new Promise<void>((done) => (open = done)));
    return () => {
      gates.delete(key);
      open();
    };
  }

  it("keeps a row new on the first page when a page read before it lands after", async () => {
    vi.useFakeTimers();
    let rows = Array.from({ length: 60 }, (_, at) => row(at));
    const gates: Gates = new Map();
    const { client } = clientOver(gated("GET /v1/queue", () => rows, gates));
    await client.enter("queue");
    await client.loadQueue();
    const third = gate(gates, "row-49");
    const reading = client.loadQueue();
    await quiet();

    const fresh = {
      ...row(2),
      id: "row-02b",
      createdAt: "2026-08-17T10:02:30.000Z",
    };
    rows = [...rows.slice(0, 3), fresh, ...rows.slice(3)];
    const stop = watch(client);
    await turn();
    expect(ids(read(client.queue))).toContain("row-02b");

    third();
    await reading;
    await quiet();

    expect(ids(read(client.queue))).toEqual(rows.map((item) => item.id));
    stop();
  });

  it("keeps a row the first page moved in its new place when a page read before it lands after", async () => {
    vi.useFakeTimers();
    let rows = Array.from({ length: 60 }, (_, at) => row(59 - at));
    const gates: Gates = new Map();
    const { client } = clientOver(gated("GET /v1/feed", () => rows, gates));
    await client.enter("feed", "newest-first", {}, "processed");
    await client.loadFeed();
    const third = gate(gates, "row-10");
    const reading = client.loadFeed();
    await quiet();

    const moved = { ...row(40), processedAt: "2026-08-17T12:00:00.000Z" };
    rows = [moved, ...rows.filter((item) => item.id !== "row-40")];
    const stop = watch(client);
    await turn();
    expect(ids(read(client.feed))[0]).toBe("row-40");

    third();
    await reading;
    await quiet();

    const after = ids(read(client.feed));
    expect(after[0]).toBe("row-40");
    expect(after.filter((id) => id === "row-40")).toHaveLength(1);
    expect(after).toHaveLength(60);
    stop();
  });

  it("drops nothing from a page read on after a late page lands, while the head is still being read", async () => {
    vi.useFakeTimers();
    let rows = Array.from({ length: 80 }, (_, at) => row(at));
    const gates: Gates = new Map();
    const { client } = clientOver(gated("GET /v1/queue", () => rows, gates));
    await client.enter("queue");
    await client.loadQueue();
    const third = gate(gates, "row-49");
    const reading = client.loadQueue();
    await quiet();

    const fresh = {
      ...row(2),
      id: "row-02b",
      createdAt: "2026-08-17T10:02:30.000Z",
    };
    rows = [...rows.slice(0, 3), fresh, ...rows.slice(3)];
    const head = gate(gates, "head");
    const stop = watch(client);
    await turn();

    third();
    await reading;
    await quiet();
    const fourth = gate(gates, "row-74");
    const scrolled = client.loadQueue();
    await quiet();

    head();
    await quiet();
    fourth();
    await scrolled;
    await quiet();

    expect(ids(read(client.queue))).toEqual(rows.map((item) => item.id));
    stop();
  });
});
