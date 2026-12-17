import { describe, expect, it } from "vitest";

import { Refused } from "./errors";
import {
  assetNames,
  besideTaken,
  insideTheDestination,
  missingFolder,
} from "./naming";
import { bytes, deliveredAsset } from "./testing/builders";

describe("whether a derived name can take a delivery's note", () => {
  it("is free where nothing holds it", () => {
    expect(besideTaken(undefined, "a thought\n", 1)).toBe("free");
    expect(besideTaken(undefined, "a thought\n", 3)).toBe("free");
  });

  it("is this delivery's own on a retry finding exactly what it writes", () => {
    expect(besideTaken("a thought\n", "a thought\n", 2)).toBe("ours");
  });

  it("is taken on a first attempt, however alike, and on a retry finding anything else", () => {
    expect(besideTaken("a thought\n", "a thought\n", 1)).toBe("taken");
    expect(besideTaken("theirs\n", "a thought\n", 2)).toBe("taken");
  });
});

describe("a path inside the destination", () => {
  it("refuses one naming the destination itself, and names what was asked", () => {
    expect(() => insideTheDestination("", ".")).toThrow(
      new Refused(". names the destination itself"),
    );
    expect(() => insideTheDestination("", ".")).toThrow(Refused);
    expect(() => insideTheDestination("a.md", "a.md")).not.toThrow();
  });
});

describe("a folder a delivery requires", () => {
  it("names the folder, or the destination's own where it is the root", () => {
    expect(missingFolder("research/2026")).toBe("research/2026/ is missing");
    expect(missingFolder("")).toBe("the destination's own folder is missing");
  });
});

describe("the names assets land under", () => {
  it("are by slot, from the upload's name and what is in it", () => {
    const names = assetNames([
      deliveredAsset("one", "photo.png", bytes("x"), "a".repeat(64)),
      deliveredAsset("two", "../../keys", bytes("y"), "b".repeat(64)),
    ]);

    expect([...names]).toEqual([
      ["one", "photo-aaaaaaaa.png"],
      ["two", "keys-bbbbbbbb"],
    ]);
  });
});
