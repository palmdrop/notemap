import { describe, expect, it } from "vitest";

import type { Item, ItemId } from "#api/types";
import { anItem } from "#testing/pool";
import { envelopeFor, optimisticItem } from "#capture/envelope";
import { readBack } from "./read-back";
import { cached, emptyState, type ClientState } from "./cache";
import { withIds } from "./pages";

const ONE = "one" as ItemId;
const NONE: ReadonlySet<ItemId> = new Set();

const EARLIER = "2026-08-17T10:00:00.000Z";
const LATER = "2026-08-17T11:00:00.000Z";

/** The whole queue read to its end, holding `items`. */
function queueOf(...items: readonly Item[]): ClientState {
  const empty = emptyState();
  return {
    ...empty,
    items: cached(empty, items),
    queue: {
      ...withIds(
        empty.queue,
        items.map((item) => item.id),
      ),
      exhausted: true,
      answered: true,
    },
    feed: { ...empty.feed, exhausted: true, answered: true },
  };
}

const tagged = (name: string, at = EARLIER): Item =>
  anItem(ONE, {
    modifiedAt: at,
    tags: [{ name, by: { kind: "person" }, addedAt: at }],
  });

describe("a read-back", () => {
  it("leaves the optimistic copy of an item with an operation still to send", () => {
    const drawn = tagged("unsent");
    const state = queueOf(drawn);

    const next = readBack(state, [ONE], [anItem(ONE)], new Set([ONE]));

    expect(next.items.get(ONE)).toBe(drawn);
  });

  it("leaves an item with an operation still to send that the pool does not have", () => {
    const state = queueOf(anItem(ONE));

    const next = readBack(state, [ONE], [], new Set([ONE]));

    expect(next.items.has(ONE)).toBe(true);
    expect(next.queue.ids).toEqual([ONE]);
  });

  it("keeps a held copy newer than the answer", () => {
    const newer = tagged("newer", LATER);
    const state = queueOf(newer);

    const next = readBack(state, [ONE], [tagged("older", EARLIER)], NONE);

    expect(next.items.get(ONE)).toBe(newer);
  });

  it("takes an answer as new as the held copy", () => {
    const state = queueOf(tagged("held", EARLIER));
    const answer = tagged("answered", EARLIER);

    const next = readBack(state, [ONE], [answer], NONE);

    expect(next.items.get(ONE)).toBe(answer);
  });

  it("takes an answer for an item it does not hold, even with an operation on it unsent", () => {
    const state = queueOf();
    const answer = anItem(ONE);

    const next = readBack(state, [ONE], [answer], new Set([ONE]));

    expect(next.items.get(ONE)).toBe(answer);
  });

  it("settles an answer that stands onto the pages it belongs on", () => {
    const state = queueOf(anItem(ONE));
    const answer = anItem(ONE, {
      modifiedAt: LATER,
      archived: { archivedAt: LATER },
    });

    const next = readBack(state, [ONE], [answer], NONE);

    expect(next.queue.ids).toEqual([]);
    expect(next.feed.ids).toEqual([ONE]);
  });

  it("forgets an item the pool does not have, off every page", () => {
    const state = queueOf(anItem(ONE), anItem("two"));

    const next = readBack(state, [ONE], [anItem("two")], NONE);

    expect(next.items.has(ONE)).toBe(false);
    expect(next.queue.ids).toEqual(["two"]);
  });

  it("takes the pool's answer over a capture's own copy on a device whose clock runs ahead", () => {
    const envelope = envelopeFor(
      { channel: "web", text: "ahead" },
      ONE,
      "2026-08-17T12:05:00.000Z",
      0,
    );
    const state = queueOf(optimisticItem(envelope));
    const answer = anItem(ONE, { modifiedAt: "2026-08-17T12:00:01.000Z" });

    const next = readBack(state, [ONE], [answer], NONE);

    expect(next.items.get(ONE)).toBe(answer);
  });

  it("touches nothing it was not asked about", () => {
    const two = anItem("two");
    const state = queueOf(two);

    const next = readBack(
      state,
      [],
      [anItem("two", { modifiedAt: LATER })],
      NONE,
    );

    expect(next).toBe(state);
  });
});
