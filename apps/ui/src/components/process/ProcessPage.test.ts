import { render } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import Reading from "$lib/command/reading.fixture.svelte";
import { address } from "$testing/address.svelte";
import { live } from "$testing/command";
import { viewport } from "$testing/dom";
import { client, pool } from "$testing/pool";

import ProcessPage from "./ProcessPage.fixture.svelte";

vi.mock("$app/navigation", () => import("$testing/router"));
vi.mock("$app/state", () => import("$testing/address.svelte"));

test("what the route page publishes can be read as its item goes", async () => {
  viewport(390);
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, anItem("one"));
    if (route === "GET /v1/items/two") {
      return json(404, { error: { code: "no-such-item" } });
    }
    return json(200, { values: [] });
  });
  await client.item("one");

  render(Reading);
  address.path = "/one";
  render(ProcessPage);
  await vi.waitFor(() => expect(live()).toContain("commit"));

  address.path = "/two";
  expect(() => live()).not.toThrow();
  await vi.waitFor(() => expect(live()).not.toContain("commit"));
});
