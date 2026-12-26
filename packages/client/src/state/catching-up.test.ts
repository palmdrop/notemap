import { describe, expect, it } from "vitest";

import { anItem } from "#testing/pool";
import { cached, emptyState, type ClientState } from "./cache";
import { heard } from "./catching-up";
import { filterOf } from "./filters";
import { emptyPage } from "./pages";

describe("what an archive leaves to read", () => {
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

  it("reads an archived item again only while the feed is read by it, and never for an amendment", () => {
    const amended = {
      id: "a-0",
      kind: "amended",
      subject: "one",
      by: { kind: "person" },
      at: minute(40),
      detail: {},
    } as const;
    expect(
      heard(holding("processed"), [amended], new Set(), new Set()).read,
    ).toEqual([]);

    const action = {
      id: "a-1",
      kind: "archived",
      subject: "one",
      by: { kind: "person" },
      at: minute(40),
      detail: {},
    } as const;

    const read = (by: "capture" | "processed") =>
      heard(holding(by), [action], new Set(), new Set()).read;
    expect(read("processed")).toEqual(["one"]);
    expect(read("capture")).toEqual([]);

    const filteredByProcessed: ClientState = {
      ...holding("capture"),
      filtered: {
        feed: emptyPage("newest-first", filterOf({ tags: ["a"] }), "processed"),
      },
    };
    expect(
      heard(filteredByProcessed, [action], new Set(), new Set()).read,
    ).toEqual(["one"]);
  });
});

describe("what a Manual mark amended elsewhere leaves to read", () => {
  it("reads a held item again, since where its summary names may have changed", () => {
    const empty = emptyState();
    const state = { ...empty, items: cached(empty, [anItem("one")]) };
    const amended = {
      id: "a-0",
      kind: "mark-amended",
      subject: "one",
      by: { kind: "person" },
      at: "2026-08-17T10:40:00.000Z",
      detail: { record: "r1", was: {} },
    } as const;

    expect(heard(state, [amended], new Set(), new Set()).read).toEqual(["one"]);
  });
});
