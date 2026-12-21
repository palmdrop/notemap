import { describe, expect, it } from "vitest";

import type { ItemId } from "#api/types";
import { withBatch } from "./batches";
import { emptyState, rebuilt } from "./cache";

const ITEM = "one" as ItemId;

describe("a pool rebuilt", () => {
  it("keeps the batches made here, one of which may still be in the outbox", () => {
    const state = withBatch(emptyState(), {
      id: "b1",
      action: { kind: "archive" },
      items: [ITEM],
    });

    expect(rebuilt(state, "the-pool-that-is").batches.has("b1")).toBe(true);
  });
});
