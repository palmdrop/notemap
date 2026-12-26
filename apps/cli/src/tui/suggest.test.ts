import { describe, expect, it } from "vitest";

import { suggested } from "./suggest";

const TAGS = ["reading", "route/todo", "later", "bread", "Read-me"];

describe("what is offered", () => {
  it("is what starts with what was typed, then what holds it, then what holds its letters in order, whatever the case", () => {
    expect(suggested(TAGS, "rea")).toEqual(["reading", "Read-me", "bread"]);
    expect(suggested(TAGS, "rtd")).toEqual(["route/todo"]);
  });

  it("reads a space as a dash, and offers what holds the words out of order last", () => {
    expect(suggested(TAGS, "read me")).toEqual(["Read-me"]);
    expect(suggested(TAGS, "me read")).toEqual(["Read-me"]);
    expect(suggested([...TAGS, "me-reading"], "read me")).toEqual([
      "Read-me",
      "me-reading",
    ]);
  });

  it("leaves out what is already taken", () => {
    expect(suggested(TAGS, "rea", ["reading"])).toEqual(["Read-me", "bread"]);
  });

  it("is the first few where nothing was typed", () => {
    expect(suggested(TAGS, " ", [], 2)).toEqual(["reading", "route/todo"]);
  });
});
