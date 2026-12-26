import { describe, expect, it } from "vitest";

import { flattened, isCode } from "./actions";

describe("flattening a detail", () => {
  it("writes strings unquoted and everything else as it reads", () => {
    expect(
      flattened({ capability: "create", attempt: 5, giveUp: true }),
    ).toEqual([
      { key: "capability", value: "create" },
      { key: "attempt", value: "5" },
      { key: "giveUp", value: "true" },
    ]);
  });

  it("dots a nested object rather than stringifying it", () => {
    expect(
      flattened({ failure: { code: "unreachable", detail: "ENOENT" } }),
    ).toEqual([
      { key: "failure.code", value: "unreachable" },
      { key: "failure.detail", value: "ENOENT" },
    ]);
  });

  it("dots all the way down", () => {
    expect(flattened({ a: { b: { c: "deep" } } })).toEqual([
      { key: "a.b.c", value: "deep" },
    ]);
  });

  it("joins an array of scalars into one value", () => {
    expect(flattened({ tags: ["seedling", "kind/quote"] })).toEqual([
      { key: "tags", value: "seedling, kind/quote" },
    ]);
  });

  /** Joining these would read as one value; numbering them says there are two. */
  it("numbers an array that holds objects", () => {
    expect(
      flattened({ to: [{ destination: "one" }, { destination: "two" }] }),
    ).toEqual([
      { key: "to.0.destination", value: "one" },
      { key: "to.1.destination", value: "two" },
    ]);
  });

  it("yields no pair for a key with nothing under it", () => {
    expect(flattened({ tags: [], settings: {}, kept: "yes" })).toEqual([
      { key: "kept", value: "yes" },
    ]);
  });

  it("answers nothing at all for the empty detail most kinds carry", () => {
    expect(flattened({})).toEqual([]);
  });

  /** The point of flattening generically: nobody has to have written this kind. */
  it("reads a shape it has never seen", () => {
    expect(
      flattened({ whatever: { came: ["along", "later"], count: null } }),
    ).toEqual([
      { key: "whatever.came", value: "along, later" },
      { key: "whatever.count", value: "null" },
    ]);
  });
});

describe("the code", () => {
  it("finds the failure code wherever the flattening put it", () => {
    expect(isCode("code")).toBe(true);
    expect(isCode("failure.code")).toBe(true);
    expect(isCode("capability")).toBe(false);
    expect(isCode("codex")).toBe(false);
  });
});
