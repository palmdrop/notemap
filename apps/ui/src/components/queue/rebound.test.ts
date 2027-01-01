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

/** Two rows carrying a tag, "one" selected and "two" under the pointer, with Tag on `key`. */
async function taggingOn(key: string | null) {
  const carrying = (id: string) =>
    anItem(id, {
      tags: [
        {
          name: "reading",
          by: { kind: "person" },
          addedAt: "2026-08-17T07:15:00.000Z",
        },
      ],
    });
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: [carrying("one"), carrying("two")] });
    }
    return json(200, {
      values:
        route === "GET /v1/settings"
          ? [{ name: "keys", value: { tag: key } }]
          : [],
    });
  });
  await client.settings.load();
  render(Listed);
  await screen.findByText("two");
  const row = (id: string) =>
    document.querySelector(`[data-row='${id}']`) as HTMLElement;
  await fireEvent.click(
    within(row("one")).getByRole("button", { expanded: false }),
  );
  await fireEvent.pointerDown(row("two"));
  await fireEvent.pointerEnter(row("two"));
  const off = await within(row("two")).findByRole("button", {
    name: "remove reading",
  });
  off.focus();
  return { row: row("two"), off };
}

const line = () => screen.queryByRole("combobox", { name: "Add a tag" });

test("Tag on another key opens the line of the tags with the focus on that key", async () => {
  const { row, off } = await taggingOn("x");

  await fireEvent.keyDown(off, { key: "x" });
  await vi.waitFor(() => expect(row.contains(line())).toBe(true));
});

test.each(["x", null])("t opens no line once Tag is on %s", async (key) => {
  const { off } = await taggingOn(key);

  await fireEvent.keyDown(off, { key: "t" });
  expect(line()).toBeNull();
});

test("Tag on enter leaves enter on a × to the ×", async () => {
  const { off } = await taggingOn("enter");

  // `fireEvent` answers whether the press was left to the button.
  expect(await fireEvent.keyDown(off, { key: "Enter" })).toBe(true);
  expect(line()).toBeNull();
});
