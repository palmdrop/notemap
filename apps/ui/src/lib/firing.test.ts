import { expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { sayItFired } from "./firing";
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

test("a capture's route is looked for once the capture has reached the pool, its row held meanwhile", async () => {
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

  const item = await client.capture({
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
  vi.useRealTimers();

  expect(firings.open).toEqual([]);
  expect(firings.awaited).toEqual([]);
});
