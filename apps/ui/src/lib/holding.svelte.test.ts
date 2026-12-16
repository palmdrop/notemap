import { flushSync } from "svelte";
import { afterEach, expect, test, vi } from "vitest";

import { Holding } from "./holding.svelte";

afterEach(() => {
  vi.useRealTimers();
});

const touch = { pointerType: "touch" } as PointerEvent;

/** Made inside a component's life and mounted, as the rows make it; `end` is the unmount. */
function made(onheld: () => void): { holding: Holding; end: () => void } {
  let holding!: Holding;
  const end = $effect.root(() => {
    holding = new Holding({ holds: () => true, onheld });
  });
  flushSync();
  return { holding, end };
}

test("a finger held long enough is a hold, and spends the tap that ends it", () => {
  vi.useFakeTimers();
  const onheld = vi.fn();
  const { holding, end } = made(onheld);

  holding.start(touch);
  vi.advanceTimersByTime(500);

  expect(onheld).toHaveBeenCalledOnce();
  expect(holding.spent()).toBe(true);
  expect(holding.spent()).toBe(false);
  end();
});

test("a hold begun on a row that goes away says nothing", () => {
  vi.useFakeTimers();
  const onheld = vi.fn();
  const { holding, end } = made(onheld);

  holding.start(touch);
  end();
  vi.advanceTimersByTime(500);

  expect(onheld).not.toHaveBeenCalled();
});
