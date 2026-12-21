import { describe, expect, it } from "vitest";

import type { Item, ItemId } from "#api/types";
import { anItem } from "#testing/pool";
import {
  arrived,
  cached,
  emptyState,
  forget,
  settle,
  type ClientState,
} from "./cache";
import { filterOf } from "./filters";
import {
  drawnFrom,
  emptyPage,
  placed,
  rejoined,
  resorted,
  withIds,
  type ListPage,
} from "./pages";
import { processedLater } from "./summaries";

/**
 * Both surfaces read one key, so where an arrival lands is the order's answer
 * rather than the surface's. Reading oldest-first it is past the far end of
 * every page but the last.
 */
describe("where an arrival lands", () => {
  const OLD = "2026-08-17T09:00:00.000Z";
  const NEW = "2026-08-17T18:00:00.000Z";

  function feed(
    order: "newest-first" | "oldest-first",
    read: Partial<ClientState["feed"]>,
  ): ClientState {
    const empty = emptyState();
    const held = anItem("held", { createdAt: OLD });
    return {
      ...empty,
      items: cached(empty, [held]),
      feed: {
        ...withIds({ ...empty.feed, order }, ["held" as ItemId]),
        ...read,
      },
    };
  }

  const arriving = () => anItem("new", { createdAt: NEW });

  it("goes to the head reading newest-first", () => {
    const state = arrived(
      feed("newest-first", { after: `${OLD},held` }),
      arriving(),
    );
    expect(state.feed.ids).toEqual(["new", "held"]);
  });

  it("waits for the pool reading oldest-first, being past what was read", () => {
    const state = arrived(
      feed("oldest-first", { after: `${OLD},held` }),
      arriving(),
    );
    expect(state.feed.ids).toEqual(["held"]);
  });

  it("goes to the far end reading oldest-first once the page is exhausted", () => {
    const state = arrived(
      feed("oldest-first", { exhausted: true }),
      arriving(),
    );
    expect(state.feed.ids).toEqual(["held", "new"]);
  });
});

describe("a page read by when items were processed", () => {
  const minute = (m: number) =>
    `2026-08-17T10:${String(m).padStart(2, "0")}:00.000Z`;
  const ONE = anItem("one", { createdAt: minute(1), processedAt: minute(9) });
  const TWO = anItem("two", { createdAt: minute(2) });

  function holding(by: "capture" | "processed"): ClientState {
    const empty = emptyState();
    const page = {
      ...emptyPage("newest-first", undefined, by),
      exhausted: true,
    };
    return {
      ...empty,
      items: cached(empty, [ONE, TWO]),
      feed: { ...page, answered: false },
    };
  }

  it("is drawn from the cache by when each copy says it was processed", () => {
    expect(
      drawnFrom(holding("processed"), "feed").map((item) => item.id),
    ).toEqual(["one", "two"]);
    expect(
      drawnFrom(holding("capture"), "feed").map((item) => item.id),
    ).toEqual(["two", "one"]);
  });

  it("moves a held row where its key now sorts, and only on a page read by it", () => {
    const answered = (by: "capture" | "processed"): ClientState => {
      const state = holding(by);
      return {
        ...state,
        feed: { ...state.feed, ids: ["one", "two"], answered: true },
      };
    };
    const moved = (state: ClientState) =>
      resorted(
        { ...state, items: cached(state, [processedLater(TWO, minute(30))]) },
        TWO.id,
      ).feed.ids;

    expect(moved(answered("processed"))).toEqual(["two", "one"]);
    expect(moved(answered("capture"))).toEqual(["one", "two"]);
  });

  it("puts a row the pool answered for where its key now sorts, on a page read by it alone", () => {
    const answered = (by: "capture" | "processed"): ClientState => {
      const state = holding(by);
      return {
        ...state,
        feed: { ...state.feed, ids: ["one", "two"], answered: true },
      };
    };
    const settled = (state: ClientState) =>
      placed(
        { ...state, items: cached(state, [processedLater(TWO, minute(30))]) },
        [TWO.id],
      ).feed.ids;

    expect(settled(answered("processed"))).toEqual(["two", "one"]);
    expect(settled(answered("capture"))).toEqual(["one", "two"]);
  });

  it("never moves the key back for a guess", () => {
    expect(processedLater(ONE, minute(5)).processedAt).toBe(minute(9));
    expect(processedLater(ONE, minute(10)).processedAt).toBe(minute(10));
  });
});

describe("a surface drawn again from the same cache", () => {
  const minute = (m: number) =>
    `2026-08-17T10:${String(m).padStart(2, "0")}:00.000Z`;
  const quote = (id: string, m: number, text: string) =>
    anItem(id, {
      createdAt: minute(m),
      processedAt: minute(60 - m),
      payload: { type: "note", content: { text }, metadata: {}, assets: [] },
    });
  const held = [
    quote("one", 1, "a bike rack"),
    quote("two", 2, "a book"),
    quote("three", 3, "a bike"),
  ];

  function drawing(feed: Partial<ClientState["feed"]> = {}): ClientState {
    const empty = emptyState();
    return {
      ...empty,
      items: cached(empty, held),
      feed: { ...empty.feed, ...feed },
    };
  }

  const drawn = (state: ClientState) =>
    drawnFrom(state, "feed").map((item) => item.id);

  it("follows the filter, the order and the key it is read by", () => {
    const state = drawing();
    expect(drawn(state)).toEqual(["three", "two", "one"]);

    const bike = {
      ...state,
      filtered: {
        feed: emptyPage("newest-first", filterOf({ words: ["bike"] })),
      },
    };
    expect(drawn(bike)).toEqual(["three", "one"]);

    const oldest = {
      ...state,
      feed: { ...state.feed, order: "oldest-first" as const },
    };
    expect(drawn(oldest)).toEqual(["one", "two", "three"]);

    const processed = {
      ...state,
      feed: { ...state.feed, by: "processed" as const },
    };
    expect(drawn(processed)).toEqual(["one", "two", "three"]);
  });

  it("follows a copy that changed its words or its key", () => {
    const state = drawing();
    const bike = (current: ClientState) =>
      drawn({
        ...current,
        filtered: {
          feed: emptyPage("newest-first", filterOf({ words: ["bike"] })),
        },
      });
    expect(bike(state)).toEqual(["three", "one"]);

    const reworded = {
      ...state,
      items: cached(state, [quote("two", 2, "a bike bell")]),
    };
    expect(bike(reworded)).toEqual(["three", "two", "one"]);

    const moved = {
      ...state,
      items: cached(state, [quote("one", 9, "a bike rack")]),
    };
    expect(drawn(moved)).toEqual(["one", "three", "two"]);
  });
});

describe("several items placed at once", () => {
  const minute = (m: number) =>
    `2026-08-17T10:${String(m).padStart(2, "0")}:00.000Z`;
  const at = (id: string, m: number, overrides: Partial<Item> = {}) =>
    anItem(id, { createdAt: minute(m), ...overrides });

  /** A queue read to `four` and a feed exhausted, both drawn from what the pool answered. */
  function reading(): ClientState {
    const empty = emptyState();
    const items = [at("one", 1), at("two", 2), at("four", 4)];
    return {
      ...empty,
      items: cached(empty, items),
      queue: {
        ...withIds(empty.queue, ["one", "two", "four"]),
        after: `${minute(4)},four`,
        answered: true,
      },
      feed: {
        ...withIds(empty.feed, ["four", "two", "one"]),
        exhausted: true,
        answered: true,
      },
    };
  }

  const ARCHIVED = { archived: { archivedAt: minute(30) } };
  const arriving = [
    at("two", 2, ARCHIVED),
    at("three", 3),
    at("nine", 9),
    at("one", 1, { tags: [] }),
  ];

  it("lands as each one placed in turn would", () => {
    const state = reading();
    const together = settle(state, arriving);
    const inTurn = arriving.reduce(
      (current, item) => settle(current, [item]),
      state,
    );

    expect(together.queue.ids).toEqual(["one", "three", "four"]);
    expect(together.feed.ids).toEqual(["nine", "four", "three", "two", "one"]);
    expect(together.queue.ids).toEqual(inTurn.queue.ids);
    expect(together.feed.ids).toEqual(inTurn.feed.ids);
  });

  it("lands on a page read by when items were processed as each one placed in turn would", () => {
    const empty = emptyState();
    const by = (id: string, m: number) => at(id, 1, { processedAt: minute(m) });
    const state: ClientState = {
      ...empty,
      items: cached(empty, [
        by("x", 50),
        by("b", 40),
        by("z", 35),
        by("y", 30),
      ]),
      feed: {
        ...withIds({ ...empty.feed, by: "processed" }, ["x", "b", "z", "y"]),
        exhausted: true,
        answered: true,
      },
    };
    const moving = [by("a", 34), by("b", 20)];

    const together = settle(state, moving);
    const inTurn = moving.reduce(
      (current, item) => settle(current, [item]),
      state,
    );

    expect(inTurn.feed.ids).toEqual(["x", "z", "a", "y", "b"]);
    expect(together.feed.ids).toEqual(inTurn.feed.ids);
  });

  it("forgets every one named, off every page", () => {
    const gone = forget(reading(), ["one", "four"]);
    expect([...gone.items.keys()]).toEqual(["two"]);
    expect(gone.queue.ids).toEqual(["two"]);
    expect(gone.feed.ids).toEqual(["two"]);
  });

  it("lands an item named twice once", () => {
    const state = reading();
    const twice = settle(state, [at("three", 3), at("three", 3)]);
    expect(twice.queue.ids).toEqual(["one", "two", "three", "four"]);
  });

  it("copies nothing when there is nothing to write", () => {
    const state = reading();
    expect(settle(state, [])).toBe(state);
    expect(forget(state, [])).toBe(state);
  });
});

describe("a fresh head rejoined to the tail already walked", () => {
  const minute = (m: number) =>
    `2026-08-17T10:${String(m).padStart(2, "0")}:00.000Z`;
  const items = cached(
    emptyState(),
    [5, 4, 3, 2, 1].map((m) =>
      anItem(`m${String(m)}`, { createdAt: minute(m) }),
    ),
  );
  const walked: ListPage = {
    ...withIds(emptyPage("newest-first"), ["m5", "m4", "m3", "m2", "m1"]),
    after: `${minute(1)},m1`,
    answered: true,
  };
  const head = (ids: readonly string[]): ListPage => ({
    ...withIds(emptyPage("newest-first"), ids),
    after: `${minute(4)},m4`,
    answered: true,
  });

  it("keeps the tail below its window, drops what left inside it, and reaches as far as it did", () => {
    const joined = rejoined(head(["m5", "m3"]), walked, items);
    expect(joined.ids).toEqual(["m5", "m3", "m2", "m1"]);
    expect(joined.after).toBe(walked.after);
  });

  it("answers alone when it holds nothing", () => {
    const empty = head([]);
    expect(rejoined(empty, walked, items)).toBe(empty);
  });
});
