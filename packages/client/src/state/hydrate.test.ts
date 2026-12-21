import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { saidBy } from "../errors";
import type { Item } from "#api/types";
import { createClient } from "../client";
import { envelopeFor } from "#capture/envelope";
import type { PendingOperation } from "#outbox/operations";
import type { ClientStore } from "#ports/store";
import type { Client } from "../types";
import { read, until } from "#testing/observing";
import { anItem, asked, routeOf, stoppedClock } from "#testing/pool";
import { json, mockTransport, refusal, type Handler } from "#testing/transport";

const clock = stoppedClock();

const built: Client[] = [];

afterEach(() => {
  for (const client of built.splice(0)) client.close();
});

function clientOver(store: ClientStore, handler: Handler) {
  const transport = mockTransport(handler);
  const reported: unknown[] = [];
  const client = createClient({
    transport,
    store,
    now: clock.now,
    onError: (error) => reported.push(error),
  });
  built.push(client);
  return { client, transport, reported };
}

const unreachable = () => json(200, {});

function anOperation(
  id: string,
  operation: PendingOperation["operation"],
  state: PendingOperation["state"] = "pending",
): PendingOperation {
  return { id, operation, at: "2026-08-17T11:00:00.000Z", state };
}

function archived(item: Item): Item {
  return { ...item, archived: { archivedAt: "2026-08-17T11:00:00.000Z" } };
}

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("the bytes a store was left holding", () => {
  const AT = "2026-08-17T12:00:00.000Z";
  const LONG_AGO = "2026-08-17T11:00:00.000Z";

  function held(at: () => string) {
    return createMemoryStore({ now: at });
  }

  function aFile(name: string) {
    return new File(["bytes"], name, { type: "image/png" });
  }

  it("lets go of what no operation names, once it is past the grace window", async () => {
    let written = LONG_AGO;
    const store = held(() => written);
    await store.writeBlob("asset-left", aFile("left.png"));

    written = AT;
    await store.writeBlob("asset-just-now", aFile("fresh.png"));

    await store.writeBlob("asset-named", aFile("named.png"));
    await store.writeOperation(
      anOperation("op-1", {
        kind: "capture",
        envelope: envelopeFor(
          { channel: "web", text: "words", assets: ["asset-named"] },
          "one",
          AT,
        ),
      }),
    );

    const { client, transport } = clientOver(store, unreachable);
    // Left unreachable, so the operation stays in the outbox naming its bytes.
    transport.unreachable(true);
    await client.askSession().catch(() => undefined);

    // The one nothing names and nothing is about to name.
    await until(async () => (await store.readBlob("asset-left")) === undefined);
    expect(await store.readBlob("asset-named")).toBeDefined();
    expect(await store.readBlob("asset-just-now")).toBeDefined();
  });

  it("stays a working client where the store cannot say what it holds", async () => {
    const store = held(() => AT);
    const refused = {
      ...store,
      blobs: () => Promise.reject(new Error("no answer")),
    };

    const { client, reported } = clientOver(refused, unreachable);

    await until(() => reported.length > 0);
    expect(saidBy(reported[0])).toContain("no answer");
    // Still a client: it answers for the outbox it read.
    expect(read(client.outbox)).toEqual([]);
  });
});

describe("hydration", () => {
  it("comes up holding the outbox and the items the store was left with", async () => {
    const store = createMemoryStore();
    await store.writeItems([anItem("one")]);
    await store.writeOperation(
      anOperation("op-1", { kind: "unarchive", item: "one" }),
    );

    const { client, transport } = clientOver(store, unreachable);
    transport.unreachable(true);
    await until(() => read(client.outbox).length > 0);

    expect(read(client.outbox)[0]?.id).toBe("op-1");

    // The item is in the cache, which is why archiving it changes anything.
    await client.archive("one");
    expect((await store.readItems())[0]?.archived).toBeDefined();
  });

  it("completes a tag it saw last session with no transport to ask", async () => {
    const store = createMemoryStore();
    await store.writeTags([{ name: "reading", items: 3, unprocessed: 1 }]);

    const { client, transport } = clientOver(store, unreachable);
    transport.unreachable(true);
    await until(() => read(client.tags.inUse).length > 0);

    expect(read(client.tags.inUse).map((use) => use.name)).toEqual(["reading"]);
    expect(asked(transport)).toEqual([]);
  });

  it("counts a tag held before unprocessed was counted as unprocessed throughout", async () => {
    const store = createMemoryStore();
    await store.writeTags([{ name: "reading", items: 3 } as never]);

    const { client, transport } = clientOver(store, unreachable);
    transport.unreachable(true);
    await until(() => read(client.tags.inUse).length > 0);

    expect(read(client.tags.inUse)).toEqual([
      { name: "reading", items: 3, unprocessed: 3 },
    ]);
  });

  it("drains a capture made in a previous session, exactly once, unprompted", async () => {
    const store = createMemoryStore();

    const first = clientOver(store, unreachable);
    first.transport.unreachable(true);
    const optimistic = await first.client.capture({
      channel: "web",
      text: "written with the pool down",
    });
    await first.client.drain();

    expect(read(first.client.outbox)).toHaveLength(1);

    const captures: string[] = [];
    const { client, transport } = clientOver(store, async (request) => {
      const body = (await request.json()) as { id: string };
      captures.push(body.id);
      return json(201, { kind: "captured", item: anItem(body.id) });
    });

    await until(() => captures.length > 0);

    expect(captures).toEqual([optimistic.id]);
    expect(read(client.outbox)).toEqual([]);
    expect(asked(transport).map(routeOf)).toEqual(["POST /v1/captures"]);
  });

  it("settles a rehydrated operation the pool refuses from the pool itself", async () => {
    const store = createMemoryStore();
    await store.writeItems([archived(anItem("one"))]);
    await store.writeOperation(
      anOperation("op-1", { kind: "archive", item: "one" }),
    );

    const { client } = clientOver(store, (request) =>
      routeOf(request) === "GET /v1/items/one"
        ? json(200, anItem("one"))
        : refusal(409, "already-processed"),
    );

    await until(() => read(client.outbox)[0]?.state === "refused");

    expect(read(client.outbox)[0]?.failure).toBeDefined();
    // Nothing rolled it back — the pool was asked what the item is now.
    expect((await store.readItems())[0]?.archived).toBeUndefined();
  });

  it("forgets an item whose rehydrated capture the pool refuses", async () => {
    const store = createMemoryStore();
    await store.writeItems([anItem("two")]);
    await store.writeOperation(
      anOperation("op-1", {
        kind: "capture",
        envelope: {
          id: "two",
          source: "web",
          sourceItemId: "two",
          capturedAt: "2026-08-17T11:00:00.000Z",
          payload: { type: "text", content: {}, metadata: {}, assets: [] },
        },
      }),
    );

    const { client } = clientOver(store, (request) =>
      routeOf(request) === "GET /v1/items/two"
        ? refusal(404, "no-such-item")
        : refusal(422, "unsupported-payload"),
    );

    await until(() => read(client.outbox)[0]?.state === "refused");

    expect(await store.readItems()).toEqual([]);
  });

  it("sends an operation the last session was interrupted mid-send, exactly once", async () => {
    const store = createMemoryStore();
    await store.writeItems([anItem("one")]);
    // What the store holds when the tab is closed while the request is away.
    await store.writeOperation({
      ...anOperation("op-1", { kind: "archive", item: "one" }, "sending"),
      until: "2026-08-17T11:59:00.000Z",
    });

    const sent: string[] = [];
    const { client } = clientOver(store, (request) => {
      sent.push(routeOf(request));
      return json(200, anItem("one"));
    });

    await until(() => sent.length > 0);

    expect(sent).toEqual(["POST /v1/items/one/archive"]);
    expect(read(client.outbox)).toEqual([]);
    expect(await store.readOutbox()).toEqual([]);
  });

  it("leaves an operation another process is sending alone until its lease lapses", async () => {
    const store = createMemoryStore();
    await store.writeItems([anItem("one")]);
    await store.writeOperation({
      ...anOperation("op-1", { kind: "archive", item: "one" }, "sending"),
      until: "2026-08-17T12:00:30.000Z",
    });

    const sent: string[] = [];
    const { client } = clientOver(store, (request) => {
      sent.push(routeOf(request));
      return json(200, anItem("one"));
    });

    await client.drain();
    expect(sent).toEqual([]);
    expect(read(client.outbox)[0]?.state).toBe("sending");

    clock.set("2026-08-17T12:00:30.000Z");
    await client.drain();
    expect(sent).toEqual(["POST /v1/items/one/archive"]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("reports a store it cannot read, and keeps the collections it could", async () => {
    const store = createMemoryStore();
    await store.writeTags([{ name: "reading", items: 3, unprocessed: 1 }]);
    const broken: ClientStore = {
      ...store,
      readItems: () => Promise.reject(new Error("the database is gone")),
    };

    const { client, reported } = clientOver(broken, unreachable);
    await until(() => reported.length > 0);

    expect(saidBy(reported[0])).toContain("items");
    // The read that failed is the only one lost.
    expect(read(client.tags.inUse).map((use) => use.name)).toEqual(["reading"]);
  });

  it("leaves a rehydrated refusal alone: it is not re-sent and it waits for a person", async () => {
    const store = createMemoryStore();
    await store.writeItems([anItem("one")]);
    await store.writeOperation(
      anOperation("op-1", { kind: "archive", item: "one" }, "refused"),
    );

    const { client, transport } = clientOver(store, unreachable);
    await client.drain();

    expect(asked(transport)).toEqual([]);
    expect(read(client.outbox)[0]?.state).toBe("refused");
  });
});

describe("the store a closed client follows", () => {
  /** A store whose item writes wait until released. */
  function slowToWriteItems() {
    const base = createMemoryStore();
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const store: ClientStore = {
      ...base,
      async writeItems(items) {
        await gate;
        return base.writeItems(items);
      },
    };
    return { base, store, release };
  }

  it("holds every write queued before the close once the close answers", async () => {
    const { base, store, release } = slowToWriteItems();
    const { client } = clientOver(store, (request) =>
      routeOf(request) === "GET /v1/queue"
        ? json(200, { values: [anItem("one")] })
        : json(200, { values: [] }),
    );
    await client.loadQueue();

    setTimeout(release, 20);
    await client.close();

    expect((await base.readItems()).map((item) => item.id)).toEqual(["one"]);
  });

  it("writes nothing once closed", async () => {
    const store = createMemoryStore();
    const { client } = clientOver(store, (request) =>
      routeOf(request) === "GET /v1/queue"
        ? json(200, { values: [anItem("one")] })
        : json(200, { values: [] }),
    );
    await client.loadQueue();
    await until(async () => (await store.readItems()).length === 1);

    await client.close();
    await client.logout().catch(() => undefined);
    await new Promise((settle) => setTimeout(settle, 0));

    expect(read(client.queue).items).toEqual([]);
    expect((await store.readItems()).map((item) => item.id)).toEqual(["one"]);
  });
});

describe("an operation landed while the store would not let go of it", () => {
  it("is removed before its lease lapses once the store recovers, and what waits behind it is sent, with nothing asked", async () => {
    vi.useFakeTimers();
    try {
      const base = createMemoryStore();
      const recovers = Date.now() + 5_000;
      const store: ClientStore = {
        ...base,
        removeOperation(id) {
          if (Date.now() < recovers)
            return Promise.reject(new Error("the disk is gone"));
          return base.removeOperation(id);
        },
      };
      const { client, transport } = clientOver(store, (request) => {
        const route = routeOf(request);
        if (route === "POST /v1/items/one/edit")
          return json(200, { kind: "amended", item: anItem("one") });
        if (route === "POST /v1/items/one/tag") return json(200, anItem("one"));
        return json(200, { values: [] });
      });
      const tagged = () =>
        transport.sent.filter(
          (request) => routeOf(request) === "POST /v1/items/one/tag",
        );

      await client.hold(["one"]).catch(() => undefined);
      await client.edit(
        "one",
        { type: "note", content: { text: "new" }, metadata: {}, assets: [] },
        "web",
        ["idea"],
      );
      for (let turn = 0; turn < 20; turn += 1)
        await vi.advanceTimersByTimeAsync(0);

      expect(await base.readOutbox()).toHaveLength(2);
      expect(tagged()).toEqual([]);

      await vi.advanceTimersByTimeAsync(15_000);

      expect(await base.readOutbox()).toEqual([]);
      expect(tagged()).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("is out of the store once the close answers, so a restart does not send it again", async () => {
    const base = createMemoryStore();
    let failing = true;
    const store: ClientStore = {
      ...base,
      removeOperation(id) {
        if (failing) return Promise.reject(new Error("the disk is gone"));
        return base.removeOperation(id);
      },
    };
    const { client, reported } = clientOver(store, (request) =>
      routeOf(request) === "POST /v1/items/one/archive"
        ? json(200, anItem("one", { archived: { archivedAt: "now" } }))
        : json(200, { values: [] }),
    );

    await client.probe();
    await client.drain();
    await client.archive("one");
    await client.drain();
    expect(await base.readOutbox()).toHaveLength(1);
    expect(reported.length).toBeGreaterThan(0);

    failing = false;
    await client.close();

    expect(await base.readOutbox()).toEqual([]);
  });
});
