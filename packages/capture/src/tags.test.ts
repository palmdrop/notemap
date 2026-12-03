import { describe, expect, it } from "vitest";

import { chosen } from "./tags";

describe("the tags a capture carries", () => {
  it("are those picked and those typed, in that order", () => {
    expect(chosen(["reading"], "later, unsorted")).toEqual([
      "reading",
      "later",
      "unsorted",
    ]);
  });

  it("drop the whitespace and the gaps a comma leaves", () => {
    expect(chosen([], "  spaced  , , also  ")).toEqual(["spaced", "also"]);
  });

  it("name a tag once, however it was given", () => {
    expect(chosen(["reading"], "reading, later")).toEqual(["reading", "later"]);
  });

  it("are none at all where nothing was picked or typed", () => {
    expect(chosen([], "   ")).toEqual([]);
  });
});
