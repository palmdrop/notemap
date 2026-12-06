import { describe, expect, it } from "vitest";

import { heads, match, search } from "./matching";

describe("how a name answers what is typed", () => {
  it("is at the head where the name begins with it, whatever the case", () => {
    expect(match("Reading", "read")).toBe("prefix");
  });

  it("is within where it falls anywhere else in the name", () => {
    expect(match("Field recordings", "cord")).toBe("within");
  });

  it("is scattered where its letters fall in the name in order, with gaps between", () => {
    expect(match("project-ideas", "prid")).toBe("scattered");
    expect(match("Field recordings", "frec")).toBe("scattered");
  });

  it("is not where the name holds none of it", () => {
    expect(match("Reading", "xyz")).toBeUndefined();
  });

  it("is not where the letters are all there but out of order", () => {
    expect(match("project-ideas", "dip")).toBeUndefined();
  });

  it("takes a letter typed twice only where the name has it twice", () => {
    expect(match("routing", "rr")).toBeUndefined();
    expect(match("route/router", "rr")).toBe("scattered");
  });
});

describe("searching a list", () => {
  const names = ["Reading", "Field recordings", "Read later", "Proofreading"];
  const each = (name: string) => [name];

  it("keeps everything where nothing has been typed", () => {
    expect(search(names, "", each)).toEqual(names);
  });

  it("puts head matches ahead of the rest, each in the order given", () => {
    expect(search(names, "read", each)).toEqual([
      "Reading",
      "Read later",
      "Proofreading",
    ]);
  });

  it("matches under any of an item's names", () => {
    const channels = [
      { label: "Reading", value: "reading-4" },
      { label: "Notes", value: "notes-2" },
    ];
    expect(
      search(channels, "ing-4", (one) => [one.label, one.value]).map(
        (one) => one.label,
      ),
    ).toEqual(["Reading"]);
  });

  it("puts what is whole inside a name ahead of what is only scattered through one", () => {
    const tags = ["o-u-t", "no-outline", "outer", "routes"];
    expect(search(tags, "out", each)).toEqual([
      "outer",
      "no-outline",
      "routes",
      "o-u-t",
    ]);
  });

  it("drops what matches under no name", () => {
    expect(search(names, "zzz", each)).toEqual([]);
  });
});

describe("what begins with the line", () => {
  const names = ["Reading", "Field recordings", "Read later", "Proofreading"];
  const each = (name: string) => [name];

  it("keeps the head matches alone, in the order given", () => {
    expect(heads(names, "read", each)).toEqual(["Reading", "Read later"]);
  });

  it("is empty where every match is in the middle", () => {
    expect(heads(names, "cord", each)).toEqual([]);
  });

  it("keeps what begins with the line under any one of its names", () => {
    const channels = [
      { label: "Reading", value: "notes-4" },
      { label: "Notes", value: "reading-2" },
      { label: "Field notes", value: "field-1" },
    ];
    expect(
      heads(channels, "read", (one) => [one.label, one.value]).map(
        (one) => one.label,
      ),
    ).toEqual(["Reading", "Notes"]);
  });

  it("leaves out what is only scattered", () => {
    expect(heads(names, "rdg", each)).toEqual([]);
  });
});
