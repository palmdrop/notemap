import { describe, expect, it } from "vitest";

import { UsageError } from "#system/exit";

import { captureArguments, suppliedFrom } from "./arguments";

describe("what capture is given", () => {
  it("joins the words, and gathers tags given once or comma separated, once each", () => {
    const given = captureArguments(
      ["buy", "milk", "-t", "a,b", "-t", "a", "--tag", " c "],
      true,
    );

    expect(given.words).toBe("buy milk");
    expect(given.tags).toEqual(["a", "b", "c"]);
  });

  it("keeps files in the order given, and the clipboard and wait flags", () => {
    const given = captureArguments(
      ["-f", "/a", "-c", "--file", "/b", "--wait"],
      true,
    );

    expect(given.files).toEqual(["/a", "/b"]);
    expect(given.clipboard).toBe(true);
    expect(given.wait).toBe(true);
  });

  it("reads the words from standard input for -, or for nothing given down a pipe", () => {
    expect(captureArguments(["-"], true).words).toBeUndefined();
    expect(captureArguments([], false).words).toBeUndefined();
    expect(captureArguments([], true).words).toBe("");
    expect(captureArguments(["typed"], false).words).toBe("typed");
  });

  it("starts the editor from the words given, never from standard input", () => {
    const given = captureArguments(["-e", "half"], true);

    expect(given.edit).toBe(true);
    expect(given.words).toBe("half");
    expect(captureArguments(["--edit"], true).words).toBe("");
  });

  it("says the editor needs a terminal", () => {
    expect(() => captureArguments(["-e"], false)).toThrow(UsageError);
  });

  it("reads standard input only where nothing else was given to capture", () => {
    expect(captureArguments(["-f", "/a"], false).words).toBe("");
    expect(captureArguments(["-c"], false).words).toBe("");
    expect(captureArguments(["-", "-f", "/a"], false).words).toBeUndefined();
  });

  it("says what a tag not tagged is given", () => {
    expect(() =>
      captureArguments(["-t", "todo", "-a", "tood.heading=x", "x"], true),
    ).toThrow("tood is not tagged with -t");
    expect(
      captureArguments(["-t", "todo", "-a", "todo.heading=x", "x"], true)
        .supplied,
    ).toEqual({ todo: { heading: "x" } });
  });

  it("says a flag it does not know", () => {
    expect(() => captureArguments(["--nope"], true)).toThrow(UsageError);
  });
});

describe("what a trigger tag's template is given", () => {
  it("is divided at the first = and the last dot before it", () => {
    expect(
      suppliedFrom(["route/todo.heading=Next", "a.b.c=x=y", "route/todo.x="]),
    ).toEqual({
      "route/todo": { heading: "Next", x: "" },
      "a.b": { c: "x=y" },
    });
  });

  it.each(["noequals.x", "nodot=x", ".field=x", "tag.=x"])(
    "refuses %s",
    (one) => {
      expect(() => suppliedFrom([one])).toThrow(UsageError);
    },
  );
});
