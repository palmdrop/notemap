import { describe, expect, it } from "vitest";

import type { CapabilityName } from "@notemap/core";

import {
  asAppendToFileArguments,
  browsedBy,
  capabilitiesFor,
  FIRST_OR_LAST,
  firstOrLastOf,
} from "./capabilities";

const named = (name: string) => name as CapabilityName;

describe("what browsing a field offers, read off the schema", () => {
  it("offers folders for a field holding folders", () => {
    expect(browsedBy(named("create"), "directory")).toBe("directory");
    expect(browsedBy(named("place-assets"), "directory")).toBe("directory");
  });

  it("offers folders and notes for a field holding a whole path", () => {
    expect(browsedBy(named("append"), "path")).toBe("file");
    expect(browsedBy(named("create-or-append"), "path")).toBe("file");
  });

  it("offers a note's headings for a heading", () => {
    expect(browsedBy(named("append"), "heading")).toBe("heading");
    expect(browsedBy(named("create-or-append"), "heading")).toBe("heading");
  });

  it("offers nothing for a field that is not askable, or not there", () => {
    expect(browsedBy(named("create"), "filename")).toBeUndefined();
    expect(browsedBy(named("nothing-declared"), "path")).toBeUndefined();
  });
});

describe("first or last", () => {
  const declared = capabilitiesFor({ accepts: [], browsable: false });
  const fieldsOf = (name: string) =>
    Object.keys(
      (declared.find((one) => one.name === name)?.argumentsSchema[
        "properties"
      ] ?? {}) as object,
    );

  it("is asked by both capabilities that take a heading, and by no other", () => {
    expect(fieldsOf("append")).toContain(FIRST_OR_LAST);
    expect(fieldsOf("create-or-append")).toContain(FIRST_OR_LAST);
    expect(fieldsOf("create")).not.toContain(FIRST_OR_LAST);
    expect(fieldsOf("place-assets")).not.toContain(FIRST_OR_LAST);
  });

  it("reads absent as last, and refuses anything but first or last", () => {
    expect(firstOrLastOf({})).toBe("last");
    expect(firstOrLastOf({ at: "first" })).toBe("first");
    expect(firstOrLastOf({ at: "last" })).toBe("last");
    expect(firstOrLastOf({ at: "top" })).toBeUndefined();
    expect(asAppendToFileArguments({ path: "a.md", at: 1 })).toBeUndefined();
  });
});
