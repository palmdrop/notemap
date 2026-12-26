import { describe, expect, it } from "vitest";

import { begins, heads, match, search } from "./matching";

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

  it("is in words where every typed word is in the name, in any order", () => {
    expect(match("to-watch", "watch to")).toBe("words");
    expect(match("Field recordings", "rec field")).toBe("words");
  });

  it("is not in words where any one typed word is missing", () => {
    expect(match("to-watch", "watch later")).toBeUndefined();
  });

  it("reads a space, a dash and an underscore alike, on either side", () => {
    expect(match("to-watch", "to watch")).toBe("prefix");
    expect(match("to watch", "to-watch")).toBe("prefix");
    expect(match("things_to-watch", "to watch")).toBe("within");
    expect(match("re_route", "re-r")).toBe("prefix");
  });

  it("passes over a separator in the name that was not typed", () => {
    expect(match("and-so", "andso")).toBe("prefix");
    expect(match("and so on", "andso")).toBe("prefix");
    expect(match("andso", "and so")).toBe("words");
    expect(match("this and_so", "dso")).toBe("within");
  });

  it("asks for a typed space letter by letter", () => {
    expect(match("project ideas", "pr id")).toBe("scattered");
    expect(match("pride", "pr id")).toBe("words");
  });

  it("sets accents aside, on either side", () => {
    expect(match("Café", "cafe")).toBe("prefix");
    expect(match("cafe", "CAFÉ")).toBe("prefix");
    expect(match("Crème brûlée", "brulee")).toBe("within");
  });

  it("is not, for a line of only dashes and underscores", () => {
    expect(match("to-watch", "-")).toBeUndefined();
    expect(match("re_route", " _- ")).toBeUndefined();
  });

  it("keeps a slash and a dot as they are", () => {
    expect(match("notes/to-read.md", "notes to")).toBe("words");
    expect(match("notes/to-read.md", "notes/to read")).toBe("prefix");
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
    const tags = ["o-x-u-t", "no-outline", "outer", "routes"];
    expect(search(tags, "out", each)).toEqual([
      "outer",
      "no-outline",
      "routes",
      "o-x-u-t",
    ]);
  });

  it("puts what holds the words only out of order after every in-order match", () => {
    const tags = ["watch-to", "to watch later", "to-watch", "top watchers"];
    expect(search(tags, "to watch", each)).toEqual([
      "to watch later",
      "to-watch",
      "top watchers",
      "watch-to",
    ]);
  });

  it("keeps nothing where only separators have been typed", () => {
    expect(search(["to-watch", "re_route"], "-", each)).toEqual([]);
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

  it("keeps a head that only folds to the line", () => {
    expect(heads(["to-watch", "Café au lait"], "to w", each)).toEqual([
      "to-watch",
    ]);
    expect(heads(["to-watch", "Café au lait"], "cafe", each)).toEqual([
      "Café au lait",
    ]);
  });

  it("leaves out what holds the words only out of order", () => {
    expect(heads(["watch-to"], "to watch", each)).toEqual([]);
  });
});

describe("whether a name begins with what is typed", () => {
  it("passes over a separator in the name that was not typed", () => {
    expect(begins("and-so", "andso")).toBe(true);
    expect(begins("To-Watch", "to w")).toBe(true);
  });

  it("asks for a separator typed last", () => {
    expect(begins("today", "to ")).toBe(false);
    expect(begins("to-day", "to ")).toBe(true);
  });

  it("does not, for what only holds the line", () => {
    expect(begins("watch-to", "to")).toBe(false);
  });

  it("does not, for a line of only separators", () => {
    expect(begins("and-so", "-")).toBe(false);
  });
});
