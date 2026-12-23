import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import Asking, { SHOWN_AFTER, SLOW_AFTER } from "./Asking.svelte";
import Pending from "./Pending.svelte";
import Stamp from "./Stamp.svelte";
import StateWord from "./StateWord.svelte";

test("writes an instant as a date over a time, and keeps it machine-readable", () => {
  const at = new Date(2026, 7, 14, 9, 31).toISOString();
  render(Stamp, { at });

  expect(screen.getByText("2026-08-14")).toHaveProperty("dateTime", at);
  expect(screen.getByText("09:31")).toBeDefined();
});

test("under a heading that says the day, draws the time alone and still names the whole instant", () => {
  const at = new Date(2026, 8, 13, 7, 2).toISOString();
  render(Stamp, { at, date: "none", onopen: () => {} });

  expect(screen.getByText("2026-09-13").className).toContain("sr-only");
  expect(screen.getByText("07:02")).toHaveProperty("dateTime", at);
  expect(
    screen.getByRole("button", { name: "2026-09-13 07:02" }),
  ).toBeDefined();
});

test("draws the time plain on a row and on the index alike", () => {
  const at = new Date(2026, 8, 13, 7, 2).toISOString();
  render(Stamp, { at, date: "none" });
  expect(screen.getByText("07:02").hasAttribute("data-marking")).toBe(false);
  cleanup();

  render(Stamp, { at, date: "none", inline: true });
  expect(screen.getByText("07:02").hasAttribute("data-marking")).toBe(false);
});

test("says the whole instant with the time alone drawn, where it is not a button", () => {
  const at = new Date(2026, 8, 13, 7, 2).toISOString();
  const { container } = render(Stamp, { at, date: "none" });

  expect(screen.getByText("2026-09-13").className).toContain("sr-only");
  expect(container.textContent?.replace(/\s+/g, " ").trim()).toBe(
    "2026-09-13 07:02",
  );
});

/**
 * jsdom applies no media query, so this pins the rule rather than its effect:
 * the day and the time are laid out to stack, not merely wrapped in a block —
 * a container alone leaves two inline children on one line.
 */
test("lays the day over the time below the breakpoint", () => {
  const at = new Date(2026, 8, 2, 11, 14).toISOString();
  const { container } = render(Stamp, { at });

  const written = container.querySelector("span");
  expect(written?.className).toContain("max-wide:flex-col");
  const [day, between, time] = [...(written?.children ?? [])];
  expect(day?.tagName).toBe("TIME");
  // The space between is a thing of its own, for no reader to read.
  expect(between?.getAttribute("aria-hidden")).toBe("true");
  expect(between?.textContent).toBe("");
  expect(time?.textContent).toBe("11:14");
});

test("under a month's heading, draws the day in letters, in the display face, over the time", () => {
  const at = new Date(2026, 8, 3, 7, 2).toISOString();
  render(Stamp, { at, date: "short", onopen: () => {} });

  const day = screen.getByText("Sep 03");
  expect(day).toHaveProperty("dateTime", at);
  expect(day.className).not.toContain("font-semibold");
  expect(day.className).toContain("font-display");
  // The display face's own figures descend, and a date beside a time is read as figures.
  expect(day.className).toContain("lining-nums");
  expect(day.className).toContain("uppercase");
  expect(screen.getByText("07:02").className).not.toContain("font-display");
  expect(day.parentElement?.className).toContain("flex-col");
  // Read aloud as the whole instant, as the time alone is.
  expect(
    screen.getByRole("button", { name: "2026-09-03 07:02" }),
  ).toBeDefined();
});

test("a marked row's day turns bold with its time", () => {
  const at = new Date(2026, 8, 3, 7, 2).toISOString();
  render(Stamp, { at, date: "short", marking: true, marked: true });

  expect(screen.getByText("Sep 03").parentElement?.dataset["marking"]).toBe(
    "marked",
  );
});

test("a stamp that opens its row is not underlined under the pointer", () => {
  const at = new Date(2026, 8, 3, 7, 2).toISOString();
  render(Stamp, { at, date: "none", onopen: () => {} });

  expect(screen.getByRole("button").className).not.toContain("underline");
});

test("on the index, the lettered day and the time share a line", () => {
  const at = new Date(2026, 8, 3, 7, 2).toISOString();
  render(Stamp, { at, date: "short", inline: true });

  const day = screen.getByText("Sep 03");
  expect(day.className).not.toContain("font-semibold");
  expect(day.parentElement?.className).not.toContain("flex-col");
});

test("says what became of an item, in one word", () => {
  render(StateWord, { word: "archived" });
  expect(screen.getByText("archived")).toBeDefined();
});

describe("the asking mark", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("holds its line hidden, so a quick answer draws nothing and a slow one moves nothing", async () => {
    render(Asking);
    const mark = screen.getByRole("status", { hidden: true });
    expect(mark.dataset["asking"]).toBe("hidden");

    await vi.advanceTimersByTimeAsync(SHOWN_AFTER - 1);
    expect(mark.dataset["asking"]).toBe("hidden");

    await vi.advanceTimersByTimeAsync(1);
    expect(mark.dataset["asking"]).toBe("shown");
  });

  test("says no word on screen, only to a reader that cannot see it", async () => {
    render(Asking);
    await vi.advanceTimersByTimeAsync(SLOW_AFTER);
    expect(screen.getByText("loading").className).toContain("sr-only");
  });

  test("names a subject that is slow to answer, and only once it is", async () => {
    render(Asking, { subject: "nas" });
    await vi.advanceTimersByTimeAsync(SLOW_AFTER - 1);
    expect(screen.queryByText("nas is slow to answer")).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(screen.getByText("nas is slow to answer")).toBeDefined();
  });

  test("stands still for a reader who asked for stillness", () => {
    const { container } = render(Asking);
    const spinner = container.querySelector("[data-spinner]");
    // The utility stills it under `prefers-reduced-motion`; the mark has nothing of its own that moves.
    expect(spinner?.className).toContain("spinner");
    expect(spinner?.className).not.toContain("animate-");
  });
});

describe("the pending mark", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("is not drawn for work that drains before the asking mark would show", async () => {
    render(Pending, { since: Date.now() });
    expect(screen.queryByRole("img", { name: "waiting to send" })).toBeNull();

    await vi.advanceTimersByTimeAsync(SHOWN_AFTER - 1);
    expect(screen.queryByRole("img", { name: "waiting to send" })).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(screen.getByRole("img", { name: "waiting to send" })).toBeDefined();
  });

  /** Drawn again on every visit, it would grow its row a line each time. */
  test("is drawn at once for work that has already waited that long", () => {
    render(Pending, { since: Date.now() - SHOWN_AFTER });
    expect(screen.getByRole("img", { name: "waiting to send" })).toBeDefined();
  });
});
