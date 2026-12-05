import type { RoutingTemplate, TagUse } from "@notemap/client";
import { describe, expect, it } from "vitest";

import { EXIT, UsageError } from "#system/exit";

import { standIn } from "./stand-in";
import { tags } from "./tags";

const used = (...names: string[]): TagUse[] =>
  names.map((name) => ({ name, items: 1, unprocessed: 1 }));

const triggered = (...tags: string[]) =>
  tags.map((triggerTag) => ({ triggerTag })) as unknown as RoutingTemplate[];

async function holding() {
  const held = standIn();
  await held.store.writeTags(used("zeal", "Beta", "route/todo"));
  await held.store.writeTemplates(triggered("route/todo", "route/new"));
  return held;
}

describe("the tags command", () => {
  it("prints the cached tags in the pool's order, then unused trigger tags", async () => {
    const held = await holding();

    expect(await tags([], held.context)).toBe(EXIT.done);
    expect(held.out).toEqual(["zeal", "Beta", "route/todo", "route/new"]);
  });

  it("prints them by name, ignoring case, when asked", async () => {
    const held = await holding();

    expect(await tags(["--by", "name"], held.context)).toBe(EXIT.done);
    expect(held.out).toEqual(["Beta", "route/new", "route/todo", "zeal"]);
  });

  it("refuses a key it does not know", async () => {
    const held = await holding();

    await expect(tags(["--by", "uses"], held.context)).rejects.toBeInstanceOf(
      UsageError,
    );
    await expect(tags(["--sorted"], held.context)).rejects.toBeInstanceOf(
      UsageError,
    );
  });
});
