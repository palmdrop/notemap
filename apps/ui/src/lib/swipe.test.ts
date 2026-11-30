import { describe, expect, test } from "vitest";

import { flickOf, readingOf, type Sample } from "./swipe";

const at = (x: number, y: number, t = 0): Sample => ({ x, y, t });

describe("what a touch is", () => {
  test("nothing is decided inside the slop", () => {
    expect(readingOf(at(100, 100), at(106, 104))).toBe("undecided");
  });

  test("a mostly vertical move that drifts sideways is a scroll", () => {
    expect(readingOf(at(100, 100), at(108, 130))).toBe("scroll");
  });

  test("a diagonal move is a scroll, not a swipe", () => {
    expect(readingOf(at(100, 100), at(120, 115))).toBe("scroll");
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
