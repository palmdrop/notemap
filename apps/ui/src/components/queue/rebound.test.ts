import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { keyboard } from "$testing/dom";
import Listed from "./Queue.fixture.svelte";

keyboard();

test("a key changed in the pool is another key on the row and in its tooltip, at once", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: [anItem("one")] });
    }
    return json(200, {
      values:
        route === "PATCH /v1/settings"
          ? [{ name: "keys", value: { discard: "x" } }]
          : [],
    });
  });
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.pointerEnter(row);
  expect(within(row).getByTitle("Discard (D)")).toBeDefined();

  await client.settings.change("keys", { command: "discard", key: "x" });
  await vi.waitFor(() => {
    expect(within(row).getByTitle("Discard (x)")).toBeDefined();
  });

  await fireEvent.click(within(row).getByRole("button", { expanded: false }));
  await fireEvent.keyDown(window, { key: "D" });
  expect(asked()).not.toContain("POST /v1/items/one/archive");
  await fireEvent.keyDown(window, { key: "x" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
});
