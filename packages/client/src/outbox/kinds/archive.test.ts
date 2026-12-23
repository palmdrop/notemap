import { describe, expect, it } from "vitest";

import type { Item } from "#api/types";
import { cached, emptyState, forget, type ClientState } from "#state/cache";
import { withIds } from "#state/pages";
import { anItem } from "#testing/pool";
import { archive as archiveKind } from "./archive";
import { unarchive } from "./unarchive";

const AT = "2026-08-17T12:00:00.000Z";
const LATER = "2026-08-17T13:00:00.000Z";

const archiving = archiveKind.apply;

const unarchiving = (state: ClientState, change: { readonly item: string }) =>
  unarchive.apply(state, { kind: "unarchive", ...change }, AT);

function queued(item: Item): ClientState {
  const empty = emptyState();
  return {
    ...empty,
    items: cached(empty, [item]),
    queue: { ...withIds(empty.queue, [item.id]), exhausted: true },
  };
}

const rewritten = (state: ClientState, change: Partial<Item>): ClientState => {
  const held = state.items.get("one") as Item;
  return { ...state, items: cached(state, [{ ...held, ...change }]) };
};

describe("an archive undone", () => {
  const archive = { kind: "archive", item: "one" } as const;

  it("takes back its archive and the processed time it drew", () => {
    const one = anItem("one");
    const applied = archiving(queued(one), archive, AT);

    const back = applied.undo(applied.state).items.get("one");

    expect(back !== undefined && "archived" in back).toBe(false);
    expect(back?.processedAt).toBe(one.processedAt);
  });

  it("leaves an archive drawn since in place of its own", () => {
    const applied = archiving(queued(anItem("one")), archive, AT);
    const since = rewritten(applied.state, { archived: { archivedAt: LATER } });

    expect(applied.undo(since).items.get("one")?.archived).toEqual({
      archivedAt: LATER,
    });
  });

  it("leaves a processed time moved on since", () => {
    const applied = archiving(queued(anItem("one")), archive, AT);
    const since = rewritten(applied.state, { processedAt: LATER });

    expect(applied.undo(since).items.get("one")?.processedAt).toBe(LATER);
  });

  it("of an item archived before puts the earlier archive back", () => {
    const before = { archivedAt: "2026-08-17T09:00:00.000Z" };
    const applied = archiving(
      queued(anItem("one", { archived: before })),
      archive,
      AT,
    );

    expect(applied.undo(applied.state).items.get("one")?.archived).toEqual(
      before,
    );
  });

  it("after the item was forgotten draws it as it was", () => {
    const one = anItem("one");
    const applied = archiving(queued(one), archive, AT);

    expect(applied.undo(forget(applied.state, ["one"])).items.get("one")).toBe(
      one,
    );
  });
});

describe("an unarchive undone", () => {
  const ARCHIVED = { archivedAt: AT };

  it("puts the archive back and keeps what was drawn since", () => {
    const applied = unarchiving(queued(anItem("one", { archived: ARCHIVED })), {
      item: "one",
    });
    const since = rewritten(applied.state, { tags: [] });

    const back = applied.undo(since).items.get("one");

    expect(back?.archived).toEqual(ARCHIVED);
    expect(back?.tags).toBe(since.items.get("one")?.tags);
  });

  it("leaves an archive drawn since in place of the one it took off", () => {
    const applied = unarchiving(queued(anItem("one", { archived: ARCHIVED })), {
      item: "one",
    });
    const since = rewritten(applied.state, { archived: { archivedAt: LATER } });

    expect(applied.undo(since).items.get("one")?.archived).toEqual({
      archivedAt: LATER,
    });
  });

  it("of an item that was not archived archives nothing", () => {
    const applied = unarchiving(queued(anItem("one")), { item: "one" });

    expect(applied.undo(applied.state).items.get("one")?.archived).toBe(
      undefined,
    );
    expect(
      "archived" in (applied.undo(applied.state).items.get("one") ?? {}),
    ).toBe(false);
  });

  it("after the item was forgotten draws it as it was", () => {
    const one = anItem("one", { archived: ARCHIVED });
    const applied = unarchiving(queued(one), { item: "one" });

    expect(applied.undo(forget(applied.state, ["one"])).items.get("one")).toBe(
      one,
    );
  });
});
