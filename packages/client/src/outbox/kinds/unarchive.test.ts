import { describe, expect, it } from "vitest";

import { cached, emptyState } from "#state/cache";
import { anItem } from "#testing/pool";
import { unarchiving } from "./unarchive";

describe("an unarchive", () => {
  it("puts the item back on a queue read to its end, and undone takes it off again", () => {
    const empty = emptyState();
    const state = {
      ...empty,
      items: cached(empty, [
        anItem("one", { archived: { archivedAt: "2026-08-17T11:00:00.000Z" } }),
      ]),
      queue: { ...empty.queue, exhausted: true, answered: true },
    };
    const applied = unarchiving(state, { item: "one" });

    expect(applied.state.queue.ids).toEqual(["one"]);
    expect(applied.undo(applied.state).queue.ids).toEqual([]);
  });
});
