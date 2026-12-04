import { describe, expect, it } from "vitest";

import { nextPause, REFRESH_MS, refreshDue } from "./backoff";

describe("the pause before the drain tries again", () => {
  it("starts at two seconds and doubles to a minute", () => {
    const pauses: number[] = [];
    let pause: number | undefined;
    for (let at = 0; at < 8; at += 1) {
      pause = nextPause(pause);
      pauses.push(pause);
    }

    expect(pauses).toEqual([
      2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000, 60_000,
    ]);
  });
});

describe("reading the tags and templates again", () => {
  it("is due at first, and again once five minutes have passed", () => {
    expect(refreshDue(undefined, 0)).toBe(true);
    expect(refreshDue(1_000, 1_000 + REFRESH_MS - 1)).toBe(false);
    expect(refreshDue(1_000, 1_000 + REFRESH_MS)).toBe(true);
  });
});
