import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, pool } from "$testing/pool";
import { keyboard } from "$testing/dom";
import { commandOf } from "$lib/command/stack.svelte";
import Headed from "./Queue.fixture.svelte";

keyboard();

/** Long enough that a press lands while the bar is still fading out. */
const animate = Element.prototype.animate;
beforeEach(() => {
  document.documentElement.style.setProperty("--duration-short", "60s");
  Element.prototype.animate = () =>
    ({ cancel: () => undefined, currentTime: 0 }) as unknown as Animation;
});
afterEach(() => {
  document.documentElement.style.removeProperty("--duration-short");
  Element.prototype.animate = animate;
});

/** The header is drawn too, which reads the published commands as they change. */
async function editing(): Promise<HTMLTextAreaElement> {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: [anItem("one"), anItem("two")] });
    }
    return route === "POST /v1/items/one/edit"
      ? json(200, { kind: "amended", item: anItem("one") })
      : json(200, { values: [] });
  });
  render(Headed);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  return screen.findByLabelText<HTMLTextAreaElement>("What it says");
}

test.each([
  [
    "Cancel",
    () => fireEvent.click(screen.getByRole("button", { name: "Cancel" })),
  ],
  ["esc", () => fireEvent.keyDown(window, { key: "Escape" })],
])("%s closes a row's edit under a drawn header", async (_, leave) => {
  await editing();

  await leave();

  await vi.waitFor(() =>
    expect(screen.queryByLabelText("What it says")).toBeNull(),
  );
  expect(commandOf("back")?.label).not.toBe("Cancel");
  expect(commandOf("edit")).toBeDefined();
});

test("Save closes a row's edit at once, and a second press while its bar fades sends nothing more", async () => {
  const field = await editing();
  await fireEvent.input(field, { target: { value: "said better" } });

  await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
  await vi.waitFor(() =>
    expect(screen.queryByLabelText("What it says")).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "Save" })).not.toBeNull();
  await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });

  await vi.waitFor(() => expect(asked()).toContain("POST /v1/items/one/edit"));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(
    asked().filter((route) => route === "POST /v1/items/one/edit"),
  ).toHaveLength(1);
});
