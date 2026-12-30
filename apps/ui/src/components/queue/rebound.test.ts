import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, pool } from "$testing/pool";
import { keyboard } from "$testing/dom";
import Listed from "./Queue.fixture.svelte";

keyboard();

vi.mock("$lib/command/catalogue", async (actual) => {
  const held = await actual<typeof import("$lib/command/catalogue")>();
  Object.assign(held.CATALOGUE.discard, { chord: "x" });
  return held;
});

test("another key in the catalogue is another key on the row and in its tooltip", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [anItem("one")] })
      : json(200, { values: [] }),
  );
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.pointerEnter(row);
  expect(within(row).getByTitle("Discard (x)")).toBeDefined();

  await fireEvent.click(within(row).getByRole("button", { expanded: false }));
  await fireEvent.keyDown(window, { key: "D" });
  expect(asked()).not.toContain("POST /v1/items/one/archive");
  await fireEvent.keyDown(window, { key: "x" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
});
