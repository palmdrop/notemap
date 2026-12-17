import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { idleDeadline } from "./deadline";
import { drained, trickle } from "./testing";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("an idle deadline", () => {
  it("lapses when nothing moves for its length", async () => {
    const idle = idleDeadline(1_000);

    await vi.advanceTimersByTimeAsync(999);
    expect(idle.signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(idle.signal.aborted).toBe(true);
    expect((idle.signal.reason as Error).name).toBe("TimeoutError");
  });

  it("is put off by every chunk, however long the whole takes", async () => {
    const idle = idleDeadline(1_000);
    const reading = drained(idle.watched(trickle(5, 800)));

    await vi.advanceTimersByTimeAsync(6 * 800);

    await expect(reading).resolves.toBe(5);
    expect(idle.signal.aborted).toBe(false);
  });

  it("stops with whatever already stops the transfer", () => {
    const stopping = new AbortController();
    const idle = idleDeadline(1_000, stopping.signal);

    stopping.abort();

    expect(idle.signal.aborted).toBe(true);
    expect((idle.signal.reason as Error).name).toBe("AbortError");
  });
});
