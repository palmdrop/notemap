import { describe, expect, test } from "vitest";

import {
  GLIDE_LONGEST,
  GLIDE_SHORTEST,
  flickOf,
  glideMs,
  readingOf,
  speedOf,
  type Sample,
} from "./swipe";

const at = (x: number, y: number, t = 0): Sample => ({ x, y, t });

describe("what a touch is", () => {
  test("nothing is decided inside the slop", () => {
    expect(readingOf(at(100, 100), at(106, 104))).toBe("undecided");
  });

  test("a mostly vertical move that drifts sideways is a scroll", () => {
    expect(readingOf(at(100, 100), at(108, 130))).toBe("scroll");
  });

  test("a move more up or down than sideways is a scroll, and one more sideways a swipe", () => {
    expect(readingOf(at(100, 100), at(112, 116))).toBe("scroll");
    expect(readingOf(at(100, 100), at(116, 112))).toBe("swipe");
  });

  test("a clearly sideways move is a swipe, either way", () => {
    expect(readingOf(at(100, 100), at(130, 108))).toBe("swipe");
    expect(readingOf(at(100, 100), at(70, 92))).toBe("swipe");
  });
});

describe("a flick", () => {
  test("a short, fast, straight move is flicked its way", () => {
    expect(flickOf([at(100, 0, 0), at(130, 0, 20), at(150, 0, 40)])).toBe(1);
    expect(flickOf([at(150, 0, 0), at(120, 0, 20), at(100, 0, 40)])).toBe(-1);
  });

  test("a fast move under the travel is no flick", () => {
    expect(flickOf([at(100, 0, 0), at(125, 0, 10)])).toBe(0);
  });

  test("a slow move is no flick, however far it goes", () => {
    expect(flickOf([at(100, 0, 0), at(150, 0, 200), at(160, 0, 400)])).toBe(0);
  });

  test("a fast start that slows before release is no flick", () => {
    expect(
      flickOf([
        at(100, 0, 0),
        at(160, 0, 30),
        at(165, 0, 200),
        at(168, 0, 290),
      ]),
    ).toBe(0);
  });

  test("a swipe pulled back before release is not flung forward", () => {
    expect(flickOf([at(100, 0, 0), at(180, 0, 300), at(140, 0, 340)])).toBe(0);
  });

  test("a move whose time cannot be read is no flick", () => {
    expect(flickOf([at(100, 0, 5), at(200, 0, 5)])).toBe(0);
  });
});

describe("the speed a finger let go at", () => {
  test("is read from the last moments, signed", () => {
    expect(speedOf([at(100, 0, 0), at(110, 0, 200), at(150, 0, 240)])).toBe(1);
    expect(speedOf([at(150, 0, 0), at(110, 0, 40)])).toBe(-1);
  });

  test("is nothing where no time passed", () => {
    expect(speedOf([at(100, 0, 5), at(200, 0, 5)])).toBe(0);
    expect(speedOf([])).toBe(0);
  });
});

describe("a glide home", () => {
  test("sets out at the speed the finger left at", () => {
    // 100px at 2px/ms, setting out four times faster than it averages.
    expect(glideMs(100, 2)).toBe(200);
  });

  test("is never so short it snaps, nor so long it drags", () => {
    expect(glideMs(20, 5)).toBe(GLIDE_SHORTEST);
    expect(glideMs(170, 0.1)).toBe(GLIDE_LONGEST);
  });

  test("is unhurried where the finger stopped or went the other way", () => {
    expect(glideMs(100, 0)).toBe(glideMs(-100, 1));
    expect(glideMs(100, 0)).toBeGreaterThan(GLIDE_SHORTEST);
  });
});
