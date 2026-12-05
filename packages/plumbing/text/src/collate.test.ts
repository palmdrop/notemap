import { describe, expect, it } from "vitest";

import { collate } from "./collate";

const sorted = (...names: string[]) => [...names].sort(collate);

describe("collate", () => {
  it("sets case aside", () => {
    expect(sorted("b", "C", "a")).toEqual(["a", "b", "C"]);
  });

  it("sets accents aside", () => {
    expect(sorted("zeal", "Éclair", "eagle")).toEqual([
      "eagle",
      "Éclair",
      "zeal",
    ]);
  });

  it("breaks a tie by the names as written", () => {
    expect(sorted("b", "B")).toEqual(["B", "b"]);
    expect(collate("same", "same")).toBe(0);
  });
});
