import { afterEach, beforeEach, expect, test, vi } from "vitest";

import {
  firings,
  left,
  LOOKS_AFTER,
  offerOf,
  phaseOf,
  type Firing,
} from "./firings.svelte";

const research: Firing = {
  record: "r1",
  item: "one",
  name: "Research",
  href: "/items/one",
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-09-30T10:00:00.000Z"));
  firings.clear();
});

afterEach(() => {
  firings.asks(undefined);
  firings.clear();
  vi.useRealTimers();
});

test("opens once however many times it is heard of, keeping what either knew", () => {
  const until = Date.parse("2026-09-30T10:00:15.000Z");

  firings.opened({ ...research, until });
  firings.opened(research);

  expect(firings.open).toEqual([{ ...research, until }]);
});

test("closes when the pool says how it ended", () => {
  firings.opened(research);
  firings.opened({ ...research, record: "r2" });

  firings.closed("r1");

  expect(firings.open.map((one) => one.record)).toEqual(["r2"]);
});

/** The log can say it landed before the tag's own look comes back. */
test("stays closed when it is opened again after", () => {
  firings.closed("r1");
  firings.opened(research);

  expect(firings.open).toEqual([]);
});

test("counts down to the window closing, and then says nothing", () => {
  const firing = {
    ...research,
    until: Date.parse("2026-09-30T10:00:15.000Z"),
  };

  expect(left(firing, Date.parse("2026-09-30T10:00:00.000Z"))).toBe(15);
  expect(left(firing, Date.parse("2026-09-30T10:00:14.200Z"))).toBe(1);
  expect(left(firing, Date.parse("2026-09-30T10:00:15.000Z"))).toBeUndefined();
  expect(left(research, Date.now())).toBeUndefined();
});

test("its clock ticks while anything is open, and stops when nothing is", () => {
  firings.opened(research);
  const from = firings.now;

  vi.advanceTimersByTime(3_000);
  expect(firings.now - from).toBe(3_000);

  firings.closed("r1");
  const stopped = firings.now;
  vi.advanceTimersByTime(3_000);
  expect(firings.now).toBe(stopped);
});

/**
 * The delivery is attempted as the window closes, and the watcher's tempo is
 * far longer than the window: the corner would say `routing` for seconds after
 * the note was filed.
 */
test("asks the pool how it went just after the window closes, a few times and no more", async () => {
  const ask = vi.fn();
  firings.asks(ask);
  firings.opened({ ...research, until: Date.now() + 15_000 });

  await vi.advanceTimersByTimeAsync(15_000);
  expect(ask).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(LOOKS_AFTER.at(-1) ?? 0);
  expect(ask).toHaveBeenCalledTimes(LOOKS_AFTER.length);

  await vi.advanceTimersByTimeAsync(60_000);
  expect(ask).toHaveBeenCalledTimes(LOOKS_AFTER.length);
});

test("stops asking once the pool has said how it ended", async () => {
  const ask = vi.fn();
  firings.asks(ask);
  firings.opened({ ...research, until: Date.now() + 1_000 });

  await vi.advanceTimersByTimeAsync(1_000 + (LOOKS_AFTER[0] ?? 0) + 1_000);
  expect(ask).toHaveBeenCalledTimes(1);

  firings.closed("r1");
  await vi.advanceTimersByTimeAsync(60_000);
  expect(ask).toHaveBeenCalledTimes(1);
});

/** The countdown ticks by the second; the looks are not held to it. */
test("asks at each look's own moment rather than on the next tick", async () => {
  const ask = vi.fn();
  firings.asks(ask);
  firings.opened({ ...research, until: Date.now() + 1_000 });

  await vi.advanceTimersByTimeAsync(1_000 + LOOKS_AFTER[0] - 1);
  expect(ask).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(ask).toHaveBeenCalledOnce();
});

test("looks only ahead for a firing first heard of after its window closed", async () => {
  const ask = vi.fn();
  firings.asks(ask);
  firings.opened({ ...research, until: Date.now() - LOOKS_AFTER[1] - 1 });

  await vi.advanceTimersByTimeAsync(60_000);
  expect(ask).toHaveBeenCalledTimes(LOOKS_AFTER.length - 2);
});

test("offers cancel in the window, nothing while it is attempted, and cancel once retrying", () => {
  const until = Date.parse("2026-09-30T10:00:05.000Z");
  const at = Date.parse("2026-09-30T10:00:00.000Z");

  expect(offerOf({ ...research, until }, at)).toBe("cancel");
  expect(offerOf({ ...research, until }, until)).toBeUndefined();
  expect(offerOf({ ...research, until, retrying: true }, until)).toBe("cancel");
  // A window nobody said the end of may still be open.
  expect(offerOf(research, until)).toBe("cancel");
});

test("stays retrying however many times it is heard of again", () => {
  const until = Date.parse("2026-09-30T10:00:05.000Z");

  firings.opened({ ...research, until });
  firings.retrying("r1");
  firings.opened({ ...research, until });

  expect(firings.open).toEqual([{ ...research, until, retrying: true }]);
});

test("a pending record offers what its route in flight offers, and nothing once that has ended", () => {
  const until = Date.parse("2026-09-30T10:00:05.000Z");

  // Never heard of here: a reservation from before, which the pool may be retrying.
  expect(firings.offer("r1")).toBe("cancel");

  firings.opened({ ...research, until });
  expect(firings.offer("r1")).toBe("cancel");

  vi.setSystemTime(until);
  vi.advanceTimersByTime(1_000);
  expect(firings.offer("r1")).toBeUndefined();

  firings.retrying("r1");
  expect(firings.offer("r1")).toBe("cancel");

  firings.closed("r1");
  expect(firings.offer("r1")).toBeUndefined();
});

test("says which of its three steps a route in flight is on", () => {
  const until = Date.parse("2026-09-30T10:00:05.000Z");
  const at = Date.parse("2026-09-30T10:00:00.000Z");

  expect(phaseOf({ ...research, until }, at)).toBe("window");
  expect(phaseOf({ ...research, until }, until)).toBe("sending");
  expect(phaseOf({ ...research, until, retrying: true }, until)).toBe(
    "retrying",
  );
  expect(phaseOf(research, until)).toBe("window");
});

test("an item stays awaited until every trigger tag sent for it is looked up", () => {
  const first = firings.awaiting("one");
  const second = firings.awaiting("one");
  expect(firings.awaited).toEqual(["one"]);

  first();
  first();
  expect(firings.awaited).toEqual(["one"]);

  second();
  expect(firings.awaited).toEqual([]);
});
