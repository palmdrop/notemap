import { createClient, createMemoryStore } from "@notemap/client";
import {
  anItem,
  json,
  mockTransport,
  refusal,
  routeOf,
  type Handler,
} from "@notemap/client/testing";
import { describe, expect, it } from "vitest";

import { landingWithin } from "./landing";

const CAPTURE = "POST /v1/captures";

function over(handler: Handler) {
  const transport = mockTransport(handler);
  const client = createClient({ transport, store: createMemoryStore() });
  return { client, transport };
}

const taking: Handler = async (request) => {
  if (routeOf(request) !== CAPTURE) return json(200, { values: [] });
  const { id } = (await request.json()) as { id: string };
  return json(201, { kind: "captured", item: anItem(id) });
};

describe("waiting for a capture to land", () => {
  it("answers landed once the pool has it", async () => {
    const { client } = over(taking);
    const { operation } = await client.capture({ channel: "x", text: "y" });

    expect(await landingWithin(client, operation, 1_000)).toEqual({
      kind: "landed",
    });
    await client.close();
  });

  it("answers refused, with what the pool said", async () => {
    const { client } = over((request) =>
      routeOf(request) === CAPTURE
        ? refusal(422, "payload-invalid")
        : json(200, { values: [] }),
    );
    const { operation } = await client.capture({ channel: "x", text: "y" });

    expect(await landingWithin(client, operation, 1_000)).toEqual({
      kind: "refused",
      failure: expect.any(String),
    });
    await client.close();
  });

  it("answers dropped where it was dismissed before it was sent", async () => {
    const { client, transport } = over(taking);
    transport.unreachable(true);
    const { operation } = await client.capture({ channel: "x", text: "y" });

    const landing = landingWithin(client, operation, 1_000, 10);
    await client.dismiss(operation);

    expect(await landing).toEqual({ kind: "dropped" });
    await client.close();
  });

  it("leaves no timer behind once it has answered, so a process can end", async () => {
    const timers = () =>
      process.getActiveResourcesInfo().filter((one) => one === "Timeout")
        .length;
    const before = timers();
    const { client } = over(taking);
    const { operation } = await client.capture({ channel: "x", text: "y" });

    await landingWithin(client, operation, 60_000);
    await client.close();

    expect(timers()).toBe(before);
  });

  it("answers waiting where the pool does not answer in time", async () => {
    const { client, transport } = over(taking);
    transport.unreachable(true);
    const { operation } = await client.capture({ channel: "x", text: "y" });

    expect(await landingWithin(client, operation, 50, 10)).toEqual({
      kind: "waiting",
    });
    await client.close();
  });

  it("sends it again itself, where the pool comes back before the probe notices", async () => {
    let back = false;
    const { client } = over((request) => {
      if (!back || routeOf(request) === "GET /v1/health") {
        throw new TypeError("fetch failed");
      }
      return taking(request);
    });
    const { operation } = await client.capture({ channel: "x", text: "y" });

    const started = Date.now();
    const landing = landingWithin(client, operation, 2_000, 10);
    setTimeout(() => (back = true), 30);

    expect(await landing).toEqual({ kind: "landed" });
    // The client's own next attempt comes a second or more later.
    expect(Date.now() - started).toBeLessThan(500);
    await client.close();
  });

  it("answers landed for its own capture while something else is still to send", async () => {
    const { client } = over(async (request) => {
      if (routeOf(request).startsWith("POST /v1/items/")) {
        throw new TypeError("fetch failed");
      }
      return taking(request);
    });
    await client.tag("elsewhere", "later");
    const { operation } = await client.capture({ channel: "x", text: "y" });

    expect(await landingWithin(client, operation, 1_000, 10)).toEqual({
      kind: "landed",
    });
    await client.close();
  });
});
