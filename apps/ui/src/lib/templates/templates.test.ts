import type { RoutingTemplate } from "@notemap/client";
import { describe, expect, it, vi } from "vitest";

import { offerable, placeOf } from "./templates";

vi.mock("../client/client", () => import("$testing/pool"));

const template = (id: string, triggerTag?: string): RoutingTemplate =>
  ({
    id,
    name: id,
    destination: "vault",
    capability: "create",
    arguments: {},
    folder: "create",
    fired: { records: 0 },
    ...(triggerTag === undefined ? {} : { triggerTag }),
  }) as RoutingTemplate;

describe("the tags a chooser offers", () => {
  it("keeps what is in use in the pool's order, and adds unused trigger tags after it", () => {
    expect(
      offerable(
        ["kind/quote", "route/daily"],
        [
          template("research", "route/research"),
          template("daily", "route/daily"),
          template("plain"),
          template("reading", "route/reading"),
        ],
      ),
    ).toEqual(["kind/quote", "route/daily", "route/research", "route/reading"]);
  });
});

describe("where a template files", () => {
  const filing = (args: Record<string, string>, asked?: string) =>
    placeOf({
      ...template("t"),
      arguments: args,
      ...(asked === undefined ? {} : { asked: { [asked]: {} } }),
    });

  it("leaves first or last out", () => {
    expect(filing({ path: "projects/", at: "last" })).toBe("projects/");
    expect(
      filing({ path: "a.md", heading: "To do / later", at: "first" }),
    ).toBe("a.md, To do / later");
  });

  it("says nothing more than that it asks, or has no place, where at is all it holds", () => {
    expect(filing({ at: "last" })).toBe("—");
    expect(filing({ path: "a.md", at: "last" }, "path")).toBe("asks each time");
  });
});
