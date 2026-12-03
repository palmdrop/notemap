import type { RoutingTemplate } from "@notemap/client";
import { describe, expect, it } from "vitest";

import {
  askedOffline,
  firstMissing,
  keyOf,
  suppliedFor,
  triggeredBy,
} from "./asking";

const TODO = {
  triggerTag: "route/todo",
  arguments: { path: "todo.md", heading: "Inbox", list: "" },
  asked: { heading: { label: "under" }, list: {} },
} as unknown as RoutingTemplate;

describe("what a trigger tag's template asks, from the cache", () => {
  it("is each asked field under the template's word, starting on its default", () => {
    expect(triggeredBy("route/todo", [TODO])).toBe(TODO);
    expect(askedOffline("route/todo", TODO)).toEqual([
      { tag: "route/todo", field: "heading", label: "under", default: "Inbox" },
      { tag: "route/todo", field: "list", label: "list" },
    ]);
  });
});

describe("what was given for it", () => {
  const fields = askedOffline("route/todo", TODO);

  it("is by tag and field, leaving out what was left empty", () => {
    const given = new Map([
      [keyOf({ tag: "route/todo", field: "heading" }), " Next "],
      [keyOf({ tag: "route/todo", field: "list" }), ""],
    ]);

    expect(suppliedFor(fields, given)).toEqual({
      "route/todo": { heading: "Next" },
    });
  });

  it("is missing a field with no default until it is given", () => {
    expect(firstMissing(fields, new Map())?.field).toBe("list");
    expect(
      firstMissing(
        fields,
        new Map([[keyOf({ tag: "route/todo", field: "list" }), "a"]]),
      ),
    ).toBeUndefined();
  });
});
