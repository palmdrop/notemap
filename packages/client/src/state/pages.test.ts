import { describe, expect, it } from "vitest";

import type { ItemId } from "#api/types";
import { anItem } from "#testing/pool";
import { arrived, cached, emptyState, type ClientState } from "./cache";
import { drawnFrom, emptyPage, placed, resorted, withIds } from "./pages";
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
        TWO.id,
      ).feed.ids;

    expect(settled(answered("processed"))).toEqual(["two", "one"]);
    expect(settled(answered("capture"))).toEqual(["one", "two"]);
  });

  it("never moves the key back for a guess", () => {
    expect(processedLater(ONE, minute(5)).processedAt).toBe(minute(9));
    expect(processedLater(ONE, minute(10)).processedAt).toBe(minute(10));
  });
});
