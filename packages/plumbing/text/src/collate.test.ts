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

  it("sorts a dash and an underscore as a space", () => {
    expect(sorted("to c", "to-b", "to_a")).toEqual(["to_a", "to-b", "to c"]);
    expect(sorted("to-watch", "to watch")).toEqual(["to watch", "to-watch"]);
  });

  it("breaks a tie by the names as written", () => {
    expect(sorted("b", "B")).toEqual(["B", "b"]);
    expect(collate("same", "same")).toBe(0);
  });
});
