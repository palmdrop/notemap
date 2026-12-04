import type { RoutingTemplate, TagUse } from "@notemap/client";
import { describe, expect, it } from "vitest";

import { offered } from "./tags";

const used = (...names: string[]) =>
  names.map((name) => ({ name, count: 1 })) as unknown as TagUse[];

const triggered = (...tags: (string | undefined)[]) =>
  tags.map((triggerTag) => ({ triggerTag })) as unknown as RoutingTemplate[];

describe("the tags offered", () => {
  it("are those in use in the pool's order, then trigger tags nothing carries yet", () => {
    expect(
      offered(
        used("reading", "route/todo"),
        triggered("route/todo", undefined, "route/new"),
      ),
    ).toEqual(["reading", "route/todo", "route/new"]);
  });
});
