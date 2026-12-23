import { describe, expect, it } from "vitest";

import type { Item, Tag } from "#api/types";
import { cached, emptyState, forget, type ClientState } from "#state/cache";
import { filterOf } from "#state/filters";
import { emptyPage } from "#state/pages";
import { anItem } from "#testing/pool";
import { tag, untag } from "./tags";

const AT = "2026-08-17T12:00:00.000Z";

type Change = { readonly item: string; readonly tag: string };

const tagged = (state: ClientState, change: Change, at: string) =>
  tag.apply(state, { kind: "tag", ...change }, at);

const untagging = (state: ClientState, change: Change) =>
  untag.apply(state, { kind: "untag", ...change }, AT);

const aTag = (name: string): Tag => ({
  name,
  by: { kind: "person" },
  addedAt: "2026-08-17T10:00:00.000Z",
});

function holding(item: Item): ClientState {
  const empty = emptyState();
  return { ...empty, items: cached(empty, [item]) };
}

const namesIn = (state: ClientState) =>
  state.items.get("one")?.tags?.map((tag) => tag.name);

describe("a tag", () => {
  it("is drawn as the person's, at the time it was made", () => {
    const applied = tagged(
      holding(anItem("one")),
      { item: "one", tag: "a" },
      AT,
    );

    expect(applied.state.items.get("one")?.tags).toEqual([
      { name: "a", by: { kind: "person" }, addedAt: AT },
    ]);
  });

  it("the item already carries is drawn once, and its undo leaves it there", () => {
    const state = holding(anItem("one", { tags: [aTag("a")] }));
    const applied = tagged(state, { item: "one", tag: "a" }, AT);

    expect(namesIn(applied.state)).toEqual(["a"]);
    expect(namesIn(applied.undo(applied.state))).toEqual(["a"]);
  });

  it("undone takes off its own tag and nothing else", () => {
    const applied = tagged(
      holding(anItem("one", { tags: [aTag("b")] })),
      {
        item: "one",
        tag: "a",
      },
      AT,
    );

    expect(namesIn(applied.undo(applied.state))).toEqual(["b"]);
  });

  it("puts the row on a page read through it, and undone takes it off again", () => {
    const state = {
      ...holding(anItem("one")),
      filtered: {
        queue: {
          ...emptyPage("oldest-first", filterOf({ tags: ["a"] })),
          exhausted: true,
          answered: true,
        },
      },
    };
    const applied = tagged(state, { item: "one", tag: "a" }, AT);

    expect(applied.state.filtered.queue?.ids).toEqual(["one"]);
    expect(applied.undo(applied.state).filtered.queue?.ids).toEqual([]);
  });

  it("undone after the item was forgotten leaves it forgotten", () => {
    const applied = tagged(
      holding(anItem("one")),
      { item: "one", tag: "a" },
      AT,
    );

    const gone = forget(applied.state, ["one"]);

    expect(applied.undo(gone).items.has("one")).toBe(false);
  });
});

describe("an untag", () => {
  const ABC = anItem("one", { tags: [aTag("a"), aTag("b"), aTag("c")] });

  it("undone puts its tag back where it was", () => {
    const applied = untagging(holding(ABC), { item: "one", tag: "b" });

    expect(namesIn(applied.state)).toEqual(["a", "c"]);
    expect(namesIn(applied.undo(applied.state))).toEqual(["a", "b", "c"]);
  });

  it("undone puts its tag back as it was, not as one made now", () => {
    const applied = untagging(holding(ABC), { item: "one", tag: "b" });

    expect(applied.undo(applied.state).items.get("one")?.tags?.[1]).toBe(
      ABC.tags?.[1],
    );
  });

  it("undone where the tag is back already draws it once", () => {
    const applied = untagging(holding(ABC), { item: "one", tag: "b" });
    const again = tagged(applied.state, { item: "one", tag: "b" }, AT);

    expect(namesIn(applied.undo(again.state))).toEqual(["a", "c", "b"]);
  });

  it("of a tag the item does not carry undoes nothing", () => {
    const applied = untagging(holding(ABC), { item: "one", tag: "z" });

    expect(namesIn(applied.undo(applied.state))).toEqual(["a", "b", "c"]);
  });
});
