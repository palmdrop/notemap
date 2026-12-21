import { describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { cached, emptyState, type ClientState } from "#state/cache";
import { anItem } from "#testing/pool";
import type { Operation, PendingOperation } from "./operations";
import { redrawn } from "./redrawn";

const AT = "2026-08-17T12:00:00.000Z";

function holding(
  items: readonly Item[],
  ...operations: readonly Operation[]
): ClientState {
  const empty = emptyState();
  const outbox: PendingOperation[] = operations.map((operation, at) => ({
    id: `op-${String(at)}`,
    operation,
    at: AT,
    state: "pending",
  }));
  return { ...empty, items: cached(empty, items), outbox };
}

const tagsOf = (state: ClientState, id: string) =>
  state.items.get(id)?.tags?.map((tag) => tag.name);

describe("an answer drawn over again", () => {
  it("draws a batch still to send that names the item among others", () => {
    const state = holding([anItem("one"), anItem("two")], {
      kind: "batch",
      batch: "b1",
      items: ["one", "two"],
      action: { kind: "tag", tag: "idea" },
    });

    expect(tagsOf(redrawn(state, ["one"]).state, "one")).toEqual(["idea"]);
  });

  it("leaves another item's copy as it is", () => {
    const state = holding([anItem("one"), anItem("two")], {
      kind: "tag",
      item: "two",
      tag: "idea",
    });

    expect(redrawn(state, ["one"]).state.items.get("two")).toBe(
      state.items.get("two"),
    );
  });

  it("passes over a capture still to send", () => {
    const answered = anItem("one");
    const state = holding([answered], {
      kind: "capture",
      envelope: {
        id: "one",
        source: "web",
        sourceItemId: "one",
        capturedAt: AT,
        payload: { type: "note", content: {}, metadata: {}, assets: [] },
      },
    });

    expect(redrawn(state, ["one"]).state.items.get("one")).toBe(answered);
  });
});
