import { describe, expect, it } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import type { TagUse } from "#api/types";
import { createClient } from "../client";
import { Unreachable } from "../errors";
import { read } from "#testing/observing";
import { anItem, routeOf } from "#testing/pool";
import { json, mockTransport, type Handler } from "#testing/transport";

function clientOver(handler: Handler) {
  const transport = mockTransport(handler);
  const client = createClient({
    transport,
    store: createMemoryStore(),
  });
  return { client, transport };
}

const use = (name: string, items: number): TagUse => ({
  name,
  items,
  unprocessed: items,
});

const inUse = (...values: readonly TagUse[]) => json(200, { values });

describe("the tags in use", () => {
  it("is empty until it is loaded, and holds what the pool answered after", async () => {
    const { client } = clientOver(() => inUse(use("kind/quote", 2)));

    expect(read(client.tags.inUse)).toEqual([]);

    await expect(client.tags.load()).resolves.toEqual([use("kind/quote", 2)]);
    expect(read(client.tags.inUse)).toEqual([use("kind/quote", 2)]);
  });

  it("holds them in the order the pool answered, without sorting them again", async () => {
    const { client } = clientOver(() =>
      inUse(use("project/a", 1), use("kind/quote", 9), use("b", 3)),
    );

    await client.tags.load();

    expect(read(client.tags.inUse).map((one) => one.name)).toEqual([
      "project/a",
      "kind/quote",
      "b",
    ]);
  });

  it("goes on answering the last list it read when the pool is out of reach", async () => {
    const { client, transport } = clientOver(() => inUse(use("kind/quote", 1)));
    await client.tags.load();

    transport.unreachable(true);

    await expect(client.tags.load()).rejects.toBeInstanceOf(Unreachable);
    expect(read(client.tags.inUse)).toEqual([use("kind/quote", 1)]);
  });

  /** Completion offers what the person has just used, without waiting for a reload. */
  it("reads them again once classification of its own reaches the pool", async () => {
    let counted = 0;
    const { client } = clientOver((request) => {
      if (routeOf(request) === "GET /v1/tags") {
        counted += 1;
        return inUse(use("kind/quote", counted));
      }
      return json(200, anItem("one"));
    });

    await client.tag("one", "kind/quote");
    await client.drain();

    expect(counted).toBe(1);
    expect(read(client.tags.inUse)).toEqual([use("kind/quote", 1)]);
  });

  it("asks once for a backlog of classification, not once per operation", async () => {
    let counted = 0;
    const { client } = clientOver((request) => {
      if (routeOf(request) === "GET /v1/tags") {
        counted += 1;
        return inUse(use("kind/quote", 1));
      }
      return json(200, anItem("one"));
    });

    await client.tag("one", "kind/quote");
    await client.tag("two", "project/fiction-a");
    await client.untag("three", "kind/quote");
    await client.drain();

    expect(counted).toBe(1);
  });

  it("reads them again once a capture carrying a tag reaches the pool", async () => {
    let counted = 0;
    const { client } = clientOver(async (request) => {
      if (routeOf(request) === "GET /v1/tags") {
        counted += 1;
        return inUse(use("kind/quote", 1));
      }
      const body = (await request.json()) as { id: string };
      return json(201, { kind: "captured", item: anItem(body.id) });
    });

    await client.capture({ channel: "web", text: "one", tags: ["kind/quote"] });
    await client.drain();

    expect(counted).toBe(1);
    expect(read(client.tags.inUse)).toEqual([use("kind/quote", 1)]);
  });

  it("reads them again once a batch that tags reaches the pool", async () => {
    let counted = 0;
    const { client } = clientOver(async (request) => {
      if (routeOf(request) === "GET /v1/tags") {
        counted += 1;
        return inUse(use("kind/quote", 2));
      }
      const body = (await request.json()) as { batch: string };
      return json(200, { batch: body.batch, values: [] });
    });

    await client.batch(["one", "two"], { kind: "tag", tag: "kind/quote" });
    await client.drain();

    expect(counted).toBe(1);
  });

  it("leaves them be after a capture with no tags", async () => {
    let counted = 0;
    const { client } = clientOver(async (request) => {
      if (routeOf(request) === "GET /v1/tags") counted += 1;
      const body = (await request.json()) as { id: string };
      return json(201, { kind: "captured", item: anItem(body.id) });
    });

    await client.capture({ channel: "web", text: "one" });
    await client.drain();

    expect(counted).toBe(0);
  });

  it("survives a pool that answers the tag and then fails the read", async () => {
    const failures: unknown[] = [];
    const onUnhandled = (reason: unknown) => failures.push(reason);
    process.on("unhandledRejection", onUnhandled);

    const { client } = clientOver((request) =>
      routeOf(request) === "GET /v1/tags"
        ? json(500, { error: { code: "boom" } })
        : json(200, anItem("one")),
    );

    try {
      await client.tag("one", "kind/quote");
      await client.drain();
      // A rejection is reported a turn after it is dropped, so let one pass.
      await new Promise((resolve) => setTimeout(resolve, 0));
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }

    expect(failures).toEqual([]);
    expect(read(client.outbox)).toEqual([]);
    expect(read(client.tags.inUse)).toEqual([]);
  });
});
