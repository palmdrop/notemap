import { fireEvent, render, screen } from "@testing-library/svelte";
import type { BeforeNavigate } from "@sveltejs/kit";
import { afterEach, expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { client, pool } from "$testing/pool";
import { address } from "$testing/address.svelte";
import { keyboard, viewport } from "$testing/dom";
import { held } from "$lib/frame/leaving.svelte";
import Item from "./Item.svelte";
import ItemHead from "./ItemHead.svelte";

keyboard();

/** Every navigation passes the guard the layout installs, as it does in the app. */
const went = vi.hoisted(() => ({
  to: [] as string[],
  with: [] as unknown[],
  guard: undefined as ((navigation: BeforeNavigate) => unknown) | undefined,
}));
vi.mock("$app/navigation", async () => {
  const router = await import("$testing/router");
  return {
    ...router,
    goto: (url: string, options?: { state?: App.PageState }) => {
      let cancelled = false;
      went.guard?.({
        type: "goto",
        from: null,
        to: {
          url: new URL(url, "http://localhost"),
          params: null,
          route: { id: null },
          scroll: null,
        },
        willUnload: false,
        cancel: () => (cancelled = true),
        complete: Promise.resolve(),
      } as BeforeNavigate);
      if (cancelled) return Promise.resolve();
      went.to.push(url);
      went.with.push(options);
      return router.goto(url, options);
    },
  };
});
vi.mock("$app/state", () => import("$testing/address.svelte"));

afterEach(() => {
  went.to = [];
  went.with = [];
  went.guard = undefined;
  address.state = {};
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const QUEUED = ["one", "two", "three"].map((id, at) =>
  anItem(id, { createdAt: `2026-11-0${String(at + 1)}T10:00:00.000Z` }),
);

function queued() {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: QUEUED });
    const one = QUEUED.find((item) => route === `GET /v1/items/${item.id}`);
    return one === undefined ? json(200, { values: [] }) : json(200, one);
  });
}

test("says where the item stands in its list, and steps through it with Previous and Next", async () => {
  queued();
  await client.loadQueue();
  render(ItemHead, { id: "two" });

  expect(await screen.findByText("2/3")).toBeDefined();
  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(went.to).toEqual(["/items/three"]);

  await fireEvent.keyDown(window, { key: "[" });
  expect(went.to).toEqual(["/items/three", "/items/one"]);
});

test("the first item has no Previous to take", async () => {
  queued();
  await client.loadQueue();
  render(ItemHead, { id: "one" });

  await screen.findByText("1/3");
  expect(
    (screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

test("is back on a phone and close when wide", async () => {
  queued();
  viewport(390);
  const phone = render(ItemHead, { id: "one" });
  expect(screen.getByRole("button", { name: "Back" })).toBeDefined();
  phone.unmount();

  viewport(1440);
  render(ItemHead, { id: "one" });
  expect(screen.getByRole("button", { name: "Close" })).toBeDefined();
});

test("its ⋯ menu holds Edit and History, which the item publishes", async () => {
  queued();
  await client.loadQueue();
  render(ItemHead, { id: "one" });
  render(Item, { id: "one" });
  await screen.findByText("1/3");

  await fireEvent.click(screen.getByRole("button", { name: "More" }));
  const items = screen
    .getAllByRole("menuitem")
    .map((one) => one.textContent?.trim());
  expect(items).toContain("Edit");
  expect(items).toContain("History");

  await fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
  expect(await screen.findByLabelText("What it says")).toBeDefined();
});

test("each step is an entry of its own, and closing goes back past all of them", async () => {
  queued();
  await client.loadQueue();
  address.state = { trail: { within: true, steps: 0 } };
  const go = vi.spyOn(history, "go").mockImplementation(() => undefined);
  render(ItemHead, { id: "one" });
  await screen.findByText("1/3");

  await fireEvent.keyDown(window, { key: "]" });
  await fireEvent.keyDown(window, { key: "]" });
  expect(address.state.trail).toEqual({ within: true, steps: 2 });

  await fireEvent.click(screen.getByRole("button", { name: /Back|Close/ }));
  expect(go).toHaveBeenCalledWith(-3);
});

test("opened at its address, closing goes to its list", async () => {
  queued();
  await client.loadQueue();
  const go = vi.spyOn(history, "go").mockImplementation(() => undefined);
  render(ItemHead, { id: "one" });
  await screen.findByText("1/3");

  await fireEvent.keyDown(window, { key: "]" });
  await fireEvent.click(screen.getByRole("button", { name: /Back|Close/ }));
  expect(go).not.toHaveBeenCalled();
  expect(went.to.at(-1)).toBe("/");
});

test("Esc closes the ⋯ menu rather than the item, and so does a press outside it", async () => {
  queued();
  await client.loadQueue();
  render(ItemHead, { id: "one" });
  render(Item, { id: "one" });
  await screen.findByText("1/3");

  await fireEvent.click(screen.getByRole("button", { name: "More" }));
  const first = screen.getAllByRole("menuitem")[0];
  expect(document.activeElement).toBe(first);
  await fireEvent.keyDown(first as HTMLElement, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(went.to).toEqual([]);

  await fireEvent.click(screen.getByRole("button", { name: "More" }));
  await fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
});

/**
 * An edit with changes asks before the header leaves it, and Lose changes goes
 * the way that was taken: closing replaces the abandoned entry, a step carries
 * its count.
 */
for (const [way, take, then] of [
  [
    "closing",
    () => fireEvent.click(screen.getByRole("button", { name: /Back|Close/ })),
    { to: "/", with: { replaceState: true } },
  ],
  [
    "]",
    () => fireEvent.keyDown(window, { key: "]" }),
    {
      to: "/items/three",
      with: { state: { trail: { within: false, steps: 1 } } },
    },
  ],
] as const) {
  test(`${way} with an edit changed asks, and Lose changes goes the way taken`, async () => {
    queued();
    await client.loadQueue();
    went.guard = held;
    render(Item, { id: "two" });
    render(ItemHead, { id: "two" });
    await screen.findByText("2/3");

    await fireEvent.keyDown(window, { key: "e" });
    const field = await screen.findByLabelText("What it says");
    await fireEvent.input(field, { target: { value: "rewritten" } });
    field.blur();

    await take();
    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(went.to).toEqual([]);

    await fireEvent.click(screen.getByRole("button", { name: "Lose changes" }));
    await vi.waitFor(() => expect(went.to).toEqual([then.to]));
    expect(went.with).toEqual([then.with]);
  });
}

/** Captured on the reader's own calendar, as the header reads it. */
const CAPTURED = anItem("two", {
  createdAt: new Date(2026, 10, 2, 10, 0).toISOString(),
});

function capturedOnTheSecond() {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: [CAPTURED] });
    if (route === "GET /v1/items/two") return json(200, CAPTURED);
    return json(200, { values: [] });
  });
}

const header = (container: HTMLElement) =>
  container.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim();

test.each([
  [new Date(2026, 10, 5, 12), "monday 10:00"],
  [new Date(2026, 11, 23, 12), "Nov 02 10:00"],
  [new Date(2027, 0, 9, 12), "Nov 02 2026 10:00"],
  [new Date(2027, 11, 23, 12), "Nov 02 2026 10:00"],
])("says the item's day as a band would: %s", async (now, said) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  capturedOnTheSecond();
  await client.loadQueue();
  const { container } = render(ItemHead, { id: "two" });

  expect(header(container)).toBe(said);
});

test("at midnight, a day a week old turns into its date, with no reload", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date(2026, 10, 8, 23, 59, 30));
  capturedOnTheSecond();
  await client.loadQueue();
  const { container } = render(ItemHead, { id: "two" });
  expect(header(container)).toBe("monday 10:00");

  vi.advanceTimersByTime(60_000);

  await vi.waitFor(() => {
    expect(header(container)).toBe("Nov 02 10:00");
  });
});
