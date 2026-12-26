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
    ).toStrictEqual({ path: "a.md", heading: "Notes", at: "last" });
    expect(
      appendTarget(
        delivery({ capability: "append", arguments: { path: "a.md" } }),
      ),
    ).toStrictEqual({ path: "a.md", at: "last" });
  });

  it("is first or last, last where the arguments say nothing", () => {
    expect(
      appendTarget(
        delivery({
          capability: "append",
          arguments: { path: "a.md", heading: "Notes", at: "first" },
        }),
      ),
    ).toStrictEqual({ path: "a.md", heading: "Notes", at: "first" });
  });

  it("is refused for arguments of another shape", () => {
    expect(() =>
      appendTarget(delivery({ capability: "append", arguments: { path: 5 } })),
    ).toThrow(new Refused("that is not an append argument set"));
    expect(() =>
      appendTarget(
        delivery({
          capability: "append",
          arguments: { path: "a.md", at: "middle" },
        }),
      ),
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
      at: "last",
    });
    expect(asked("notes/")).toStrictEqual({ directory: "notes", at: "last" });
  });

  it("carries first, and refuses what is neither first nor last", () => {
    const at = (value: string) =>
      createOrAppendTarget(
        delivery({
          capability: "create-or-append",
          arguments: { path: "a.md", at: value },
        }),
      );

    expect(at("first")).toMatchObject({ at: "first" });
    expect(() => at("middle")).toThrow(
      new Refused("that is not a create-or-append argument set"),
    );
  });

  it("is refused for arguments of another shape", () => {
    expect(() =>
      createOrAppendTarget(
        delivery({ capability: "create-or-append", arguments: { path: 5 } }),
      ),
    ).toThrow(new Refused("that is not a create-or-append argument set"));
  });
});
