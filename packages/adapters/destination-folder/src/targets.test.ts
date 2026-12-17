import { describe, expect, it } from "vitest";

import { Refused } from "./errors";
import { appendTarget, createOrAppendTarget, createTarget } from "./targets";
import { delivery } from "./testing/builders";

describe("where a create goes", () => {
  it("is the folder and the name the arguments give", () => {
    expect(
      createTarget(
        delivery({ arguments: { directory: "inbox", filename: "a.md" } }),
      ),
    ).toStrictEqual({ directory: "inbox", filename: "a.md" });
  });

  it("derives the name where they give none", () => {
    expect(
      createTarget(delivery({ arguments: { directory: "" } })),
    ).toStrictEqual({
      directory: "",
      filename: "a-thought.md",
    });
  });

  it("is refused for arguments of another shape", () => {
    expect(() =>
      createTarget(delivery({ arguments: { directory: 5 } })),
    ).toThrow(new Refused("that is not a create argument set"));
  });
});

describe("where an append goes", () => {
  it("is the path, under the heading where one is named", () => {
    expect(
      appendTarget(
        delivery({
          capability: "append",
          arguments: { path: "a.md", heading: "Notes" },
        }),
      ),
    ).toStrictEqual({ path: "a.md", heading: "Notes" });
    expect(
      appendTarget(
        delivery({ capability: "append", arguments: { path: "a.md" } }),
      ),
    ).toStrictEqual({ path: "a.md" });
  });

  it("is refused for arguments of another shape", () => {
    expect(() =>
      appendTarget(delivery({ capability: "append", arguments: { path: 5 } })),
    ).toThrow(new Refused("that is not an append argument set"));
  });
});

describe("where a create-or-append goes", () => {
  it("is a named note, or a folder to derive one in", () => {
    const asked = (path: string, heading?: string) =>
      createOrAppendTarget(
        delivery({
          capability: "create-or-append",
          arguments: { path, ...(heading === undefined ? {} : { heading }) },
        }),
      );

    expect(asked("notes/a.md", "Notes")).toStrictEqual({
      directory: "notes",
      filename: "a.md",
      heading: "Notes",
    });
    expect(asked("notes/")).toStrictEqual({ directory: "notes" });
  });

  it("is refused for arguments of another shape", () => {
    expect(() =>
      createOrAppendTarget(
        delivery({ capability: "create-or-append", arguments: { path: 5 } }),
      ),
    ).toThrow(new Refused("that is not a create-or-append argument set"));
  });
});
