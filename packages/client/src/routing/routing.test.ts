import { beforeEach, describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { Refused, Unreachable } from "../errors";
import { clientsOver } from "#testing/client";
import { read, until } from "#testing/observing";
import { anItem, asked, routeOf, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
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

  it("says where a mark went, and sends nothing for one by hand", async () => {
    const { client, transport } = clientOver(() =>
      json(200, {
        id: "record-1",
        item: "one",
        target: { kind: "user" },
        state: "delivered",
        at: "now",
      }),
    );

    await client.routing.markProcessed("one", {
      place: { words: "Apple Notes" },
      note: "the long one",
    });
    await client.routing.markProcessed("one");

    const bodies = await Promise.all(
      asked(transport).map((request) => request.clone().json()),
    );
    expect(bodies).toEqual([
      { place: { words: "Apple Notes" }, note: "the long one" },
      {},
    ]);
  });

  it("amends a mark and reads the item again, since where it names may have changed", async () => {
    const { client, transport } = clientOver((request) =>
      routeOf(request) === "GET /v1/items/one"
        ? json(200, anItem("one"))
        : json(200, {
            id: "record-1",
            item: "one",
            target: { kind: "user", place: { words: "obsidian" } },
            state: "delivered",
            at: "now",
          }),
    );

    await expect(
      client.routing.amend("record-1", "one", { place: { words: "obsidian" } }),
    ).resolves.toMatchObject({ target: { place: { words: "obsidian" } } });

    expect(asked(transport).map(routeOf)).toEqual([
      "POST /v1/routing/record-1/amend",
      "GET /v1/items/one",
    ]);
  });

  it("refused as already marked, reads the item again for the mark it holds", async () => {
    const { client, transport } = clientOver((request) =>
      routeOf(request) === "GET /v1/items/one"
        ? json(200, anItem("one"))
        : refusal(409, "already-marked", { item: "one" }),
    );

    await expect(client.routing.markProcessed("one")).rejects.toBeInstanceOf(
      Refused,
    );

    expect(asked(transport).map(routeOf)).toEqual([
      "POST /v1/items/one/mark-processed",
      "GET /v1/items/one",
    ]);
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
