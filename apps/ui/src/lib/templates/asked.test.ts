import { expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { client, pool } from "$testing/pool";
import { askAhead } from "./asked";

const template = (
  id: string,
  destination: string,
  more: Record<string, unknown>,
) => ({
  id,
  name: id,
  destination,
  capability: "append",
  arguments: {},
  fired: { records: 0 },
  ...more,
});

test("asking ahead describes each destination a trigger tag would ask about, once", async () => {
  const described: string[] = [];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          template("asks", "vault", {
            triggerTag: "route/a",
            asked: { heading: {} },
          }),
          template("asks too", "vault", {
            triggerTag: "route/b",
            asked: { heading: {} },
          }),
          template("asks nothing", "board", {
            triggerTag: "route/c",
            asked: {},
          }),
          template("by hand", "cloud", { asked: { heading: {} } }),
        ],
      });
    }
    if (route.endsWith("/description")) {
      described.push(new URL(request.url).pathname);
      return json(200, { kind: "described", capabilities: [] });
    }
    return json(200, { values: [] });
  });
  await client.templates.load();

  askAhead();
  await vi.waitFor(() => expect(described).toHaveLength(1));
  await new Promise((settle) => setTimeout(settle, 20));
  expect(described).toEqual([expect.stringContaining("/destinations/vault/")]);
});
