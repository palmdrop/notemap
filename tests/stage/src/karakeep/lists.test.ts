import { readFixture } from "@notemap/seed";
import { describe, expect, it } from "vitest";

import { listsIn } from "./lists";

const template = (destination: string, args: Record<string, string>) => ({
  name: `${destination} ${JSON.stringify(args)}`,
  destination,
  capability: "create",
  arguments: args,
  triggerTag: `route/${destination.toLowerCase()}`,
});

describe("the lists a fixture names", () => {
  it("are the Karakeep templates' lists, once each", () => {
    const fixture = readFixture({
      destinations: [
        { name: "Keep", kind: "karakeep", settings: { account: "karakeep" } },
        { name: "Board", kind: "arena", settings: { account: "arena" } },
      ],
      templates: [
        template("Keep", { list: "seeded" }),
        template("Keep", { list: "seeded" }),
        template("Keep", {}),
        template("Board", { list: "not-a-list" }),
      ],
    });

    expect(listsIn(fixture)).toEqual([{ id: "seeded", name: "seeded" }]);
  });
});
