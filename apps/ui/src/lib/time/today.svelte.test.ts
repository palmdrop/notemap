import { flushSync } from "svelte";
import { afterEach, expect, test, vi } from "vitest";

import { today } from "./today.svelte";

afterEach(() => vi.useRealTimers());

test("a reader is woken when the day turns, and not by the minutes before it", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 23, 23, 57));
  const seen: number[] = [];
  const cleanup = $effect.root(() => {
    $effect(() => {
      seen.push(new Date(today.now).getDate());
    });
  });
  flushSync();

  vi.advanceTimersByTime(2 * 60_000);
  flushSync();
  expect(seen).toEqual([23]);

  vi.advanceTimersByTime(2 * 60_000);
  flushSync();
  expect(seen).toEqual([23, 24]);
  cleanup();
});
