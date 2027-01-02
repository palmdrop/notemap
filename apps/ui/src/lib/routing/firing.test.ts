import { afterEach, expect, test, vi } from "vitest";

import { anItem, json, read, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { routeHere, sayItFired, tagged } from "./firing";
import { firings } from "./firings.svelte";

const RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
  name: "Research",
  destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
  capability: "create",
  arguments: {},
  folder: "create",
  triggerTag: "route/research",
  fired: { records: 0 },
};

afterEach(() => {
  vi.useRealTimers();
});

function pending(item: string) {
  return {
    id: "r1",
    item,
    at: new Date().toISOString(),
    state: "pending",
    until: new Date(Date.now() + 10_000).toISOString(),
    applied: { template: RESEARCH.id, firedByTag: true },
    target: {
      kind: "destination",
      destination: RESEARCH.destination,
      capability: "create",
      arguments: {},
    },
  };
}

test("a capture's route is looked for once the capture has reached the pool, its row held from the start", async () => {
  let arrive = (): void => {};
  const arrived = new Promise<void>((done) => (arrive = done));
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "POST /v1/captures") {
      const { id } = (await request.clone().json()) as { id: string };
      await arrived;
      return json(201, { kind: "captured", item: anItem(id) });
    }
    if (route.endsWith("/routing")) {
      const item = route.split("/")[3] ?? "";
      return json(200, { values: [pending(item)] });
    }
    return json(200, { values: [] });
  });
  await client.templates.load();

  const { item } = await client.capture({
    channel: "web",
    text: "a link",
    tags: ["route/research"],
  });
  const saying = sayItFired(item.id, "route/research");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/captures");
  });
  expect(firings.awaited).toEqual([item.id]);
  expect(asked().filter((route) => route.endsWith("/routing"))).toEqual([]);

  arrive();
  await saying;

  const routes = asked();
  expect(routes.indexOf(`GET /v1/items/${item.id}/routing`)).toBeGreaterThan(
    routes.indexOf("POST /v1/captures"),
  );
  expect(firings.open.map((firing) => firing.record)).toEqual(["r1"]);
  expect(firings.awaited).toEqual([]);
});

test("a capture that takes long to send still has its route said", async () => {
  vi.useFakeTimers();
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "POST /v1/captures") {
      const { id } = (await request.clone().json()) as { id: string };
      await new Promise((done) => setTimeout(done, 20_000));
      return json(201, { kind: "captured", item: anItem(id) });
    }
    if (route.endsWith("/routing")) {
      return json(200, { values: [pending(route.split("/")[3] ?? "")] });
    }
    return json(200, { values: [] });
  });
  await client.templates.load();

  const { item } = await client.capture({
    channel: "web",
    text: "a photo",
    tags: ["route/research"],
  });
  const saying = sayItFired(item.id, "route/research");
  await vi.advanceTimersByTimeAsync(25_000);
  await saying;

  expect(firings.open.map((firing) => firing.record)).toEqual(["r1"]);
});

test("a trigger tag made offline has its route said once the pool is back", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "POST /v1/items/one/tag") return json(200, anItem("one"));
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [pending("one")] });
    }
    return json(200, { values: [] });
  });
  await client.templates.load();

  transport.unreachable(true);
  await client.tag("one", "route/research");
  const saying = sayItFired("one", "route/research");
  await client.drain();
  expect(asked()).not.toContain("GET /v1/items/one/routing");

  transport.unreachable(false);
  await client.drain();
  await saying;

  expect(firings.open.map((firing) => firing.record)).toEqual(["r1"]);
  expect(firings.awaited).toEqual([]);
});

test("a trigger tag that fired nothing lets its item go", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/templates"
      ? json(200, { values: [RESEARCH] })
      : json(200, { values: [] }),
  );
  await client.templates.load();

  vi.useFakeTimers();
  const saying = sayItFired("one", "route/research");
  expect(firings.awaited).toEqual(["one"]);
  await vi.advanceTimersByTimeAsync(5_000);
  await saying;

  expect(firings.open).toEqual([]);
  expect(firings.awaited).toEqual([]);
});

test("a trigger tag that cancelled out against an untag waits for nothing and draws no older route", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/routing")
      return json(200, { values: [pending("one")] });
    return json(200, { values: [] });
  });
  await client.templates.load();
  transport.unreachable(true);
  await client.probe();
  await client.drain();

  await client.untag("one", "route/research");
  await client.drain();
  transport.unreachable(false);
  await tagged("one", "route/research");

  expect(read(client.outbox)).toEqual([]);
  expect(asked().filter((route) => route.endsWith("/routing"))).toEqual([]);
  expect(firings.open).toEqual([]);
  expect(firings.awaited).toEqual([]);
});

test("a trigger tag taken back before it was sent draws no older route", async () => {
  let release = (): void => {};
  const gate = new Promise<void>((done) => (release = done));
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "POST /v1/items/one/tag") {
      await gate;
      return json(200, anItem("one"));
    }
    if (route === "GET /v1/items/one/routing")
      return json(200, { values: [pending("one")] });
    return json(200, { values: [] });
  });
  await client.templates.load();

  await client.tag("one", "idea");
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  const operation = await client.tag("one", "route/research");
  const saying = sayItFired("one", "route/research", operation);
  const recalling = client.recall("one", "route/research");
  await saying;
  release();
  await recalling;

  expect(asked().filter((route) => route.endsWith("/routing"))).toEqual([]);
  expect(firings.open).toEqual([]);
  expect(firings.awaited).toEqual([]);
});

test.each([
  [{ path: "projects/", at: "last" }, "projects/"],
  [{ at: "last" }, undefined],
])("a route by hand of %o is said in flight at %s", async (args, where) => {
  const { applied: _, ...byHand } = pending("one");
  const target = {
    ...byHand.target,
    capability: "create-or-append",
    arguments: args,
  };
  pool((request) =>
    routeOf(request) === "POST /v1/items/one/route"
      ? json(201, { ...byHand, target })
      : json(200, { values: [] }),
  );

  await routeHere(
    "one",
    {
      destination: target.destination,
      capability: target.capability,
      arguments: args,
    },
    { settings: [], pathed: true, whole: "path" },
  );

  expect(firings.open.find((one) => one.record === "r1")?.where).toBe(where);
});
