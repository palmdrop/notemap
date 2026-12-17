import { capturedLog } from "@notemap/log/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { polling } from "./polling";
import { sleep } from "./sleep";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const INTERVAL = 1_000;

describe("polling once", () => {
  it("polls exactly once and answers whether that poll was clean", async () => {
    for (const clean of [true, false]) {
      const log = capturedLog();
      let polls = 0;

      const answered = await polling({
        once: true,
        intervalMs: INTERVAL,
        log: log.log,
        signal: new AbortController().signal,
        poll: () => {
          polls += 1;
          return Promise.resolve(clean);
        },
      });

      expect(answered).toBe(clean);
      expect(polls).toBe(1);
      expect(log.lines()).toEqual([]);
    }
  });

  it("lets a poll that throws end the run", async () => {
    const broken = new Error("no config");

    await expect(
      polling({
        once: true,
        intervalMs: INTERVAL,
        log: capturedLog().log,
        signal: new AbortController().signal,
        poll: () => Promise.reject(broken),
      }),
    ).rejects.toBe(broken);
  });
});

describe("polling on the timer", () => {
  it("polls again an interval after each poll is done, until stopped", async () => {
    const log = capturedLog();
    const stopping = new AbortController();
    const at: number[] = [];

    const running = polling({
      once: false,
      intervalMs: INTERVAL,
      log: log.log,
      signal: stopping.signal,
      poll: async () => {
        at.push(Date.now());
        await sleep(300);
        return false;
      },
    });

    await vi.advanceTimersByTimeAsync(2 * (INTERVAL + 300) + 100);
    stopping.abort();
    await vi.advanceTimersByTimeAsync(300);

    expect(await running).toBe(true);
    const start = at[0] ?? 0;
    expect(at.map((each) => each - start)).toEqual([0, 1_300, 2_600]);
    expect(log.lines()).toEqual(["INFO polling everyMs=1000", "INFO stopping"]);
  });

  it("logs a poll that failed and tries again at the next one", async () => {
    const log = capturedLog();
    const stopping = new AbortController();
    let polls = 0;

    const running = polling({
      once: false,
      intervalMs: INTERVAL,
      log: log.log,
      signal: stopping.signal,
      poll: () => {
        polls += 1;
        return polls === 1
          ? Promise.reject(new Error("upstream is down"))
          : Promise.resolve(true);
      },
    });

    await vi.advanceTimersByTimeAsync(INTERVAL + 1);
    stopping.abort();
    await running;

    expect(polls).toBe(2);
    expect(log.lines().filter((line) => line.startsWith("ERROR"))).toHaveLength(
      1,
    );
    expect(log.said()).toContain("the poll could not be finished");
    expect(log.said()).toContain("upstream is down");
  });

  it("stops the wait at once when stopped, and says nothing of a poll it stopped", async () => {
    const log = capturedLog();
    const stopping = new AbortController();
    let polls = 0;

    const running = polling({
      once: false,
      intervalMs: 60 * INTERVAL,
      log: log.log,
      signal: stopping.signal,
      poll: (signal) => {
        polls += 1;
        return new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("cut")));
        });
      },
    });

    await vi.advanceTimersByTimeAsync(10);
    stopping.abort();

    expect(await running).toBe(true);
    expect(polls).toBe(1);
    expect(log.lines()).toEqual([
      "INFO polling everyMs=60000",
      "INFO stopping",
    ]);
  });
});

describe("sleeping", () => {
  it("resolves after its length, or at once when stopped", async () => {
    let woke = false;
    void sleep(INTERVAL).then(() => (woke = true));
    await vi.advanceTimersByTimeAsync(INTERVAL - 1);
    expect(woke).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(woke).toBe(true);

    const stopping = new AbortController();
    let cut = false;
    void sleep(60 * INTERVAL, stopping.signal).then(() => (cut = true));
    stopping.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(cut).toBe(true);

    let already = false;
    void sleep(60 * INTERVAL, stopping.signal).then(() => (already = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(already).toBe(true);
  });
});
