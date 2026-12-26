import { describe, expect, it } from "vitest";

import type { ItemId, RoutingRecord } from "#api/types";
import { anItem } from "#testing/pool";
import { cached, emptyState, type ClientState } from "./cache";
import { holding as holdingRecords, processed, summarise } from "./summaries";

const ITEM = "one" as ItemId;

function holding(...records: readonly RoutingRecord[]): ClientState {
  const empty = emptyState();
  const state = { ...empty, items: cached(empty, [anItem(ITEM)]) };
  return records.reduce((held, record) => processed(held, ITEM, record), state);
}

function toUser(id: string, state: RoutingRecord["state"]): RoutingRecord {
  return { id, item: ITEM, target: { kind: "user" }, state, at: "now" };
}

function toVault(
  id: string,
  destination: string,
  state: RoutingRecord["state"],
): RoutingRecord {
  return {
    id,
    item: ITEM,
    target: {
      kind: "destination",
      destination,
      capability: "create",
      arguments: {},
    },
    state,
    at: "now",
  };
}

function markedTo(id: string, destination: string): RoutingRecord {
  return {
    id,
    item: ITEM,
    target: { kind: "user", place: { destination } },
    state: "delivered",
    at: "now",
  };
}

const viaResearch = { template: "tpl-research", firedByTag: true };

/**
 * The fold and `summarise` are two implementations of one answer — one built a
 * record at a time from what the pool returned, one built from the records
 * themselves — and a surface cannot tell which produced what it draws. So each
 * case is checked against the other rather than against a written-out expectation.
 */
describe("folding a routing decision matches summarising the records", () => {
  const cases: Record<string, readonly RoutingRecord[]> = {
    "one record onto an item that has been nowhere": [
      toVault("r1", "vault", "pending"),
    ],
    "a second record onto a summary already held": [
      toVault("r1", "vault", "delivered"),
      toUser("r2", "delivered"),
    ],
    "the same destination twice, which names it once": [
      toVault("r1", "vault", "delivered"),
      toVault("r2", "vault", "pending"),
    ],
    "two destinations, in the order the records were made": [
      toVault("r1", "vault", "delivered"),
      toVault("r2", "board", "delivered"),
    ],
    "pending crossing more than one record": [
      toVault("r1", "vault", "pending"),
      toVault("r2", "board", "pending"),
      toUser("r3", "delivered"),
    ],
    "a Manual mark naming a destination, apart from a delivery there and a mark by hand":
      [
        toVault("r1", "vault", "delivered"),
        markedTo("r2", "vault"),
        markedTo("r3", "vault"),
        toUser("r4", "delivered"),
      ],
    "the same template twice, which names it once": [
      { ...toVault("r1", "vault", "delivered"), applied: viaResearch },
      { ...toVault("r2", "vault", "delivered"), applied: viaResearch },
      toVault("r3", "vault", "delivered"),
    ],
  };

  for (const [name, records] of Object.entries(cases)) {
    it(name, () => {
      expect(holding(...records).items.get(ITEM)?.routing).toEqual(
        summarise(records),
      );
    });
  }

  it("names the destination a Manual mark names, once", () => {
    const records =
      cases[
        "a Manual mark naming a destination, apart from a delivery there and a mark by hand"
      ] ?? [];
    expect(summarise(records)?.to).toEqual([
      { kind: "destination", destination: "vault" },
      { kind: "user", destination: "vault" },
      { kind: "user" },
    ]);
  });

  it("names the templates whose records stand, once each", () => {
    const records = cases["the same template twice, which names it once"] ?? [];
    expect(summarise(records)?.templates).toEqual(["tpl-research"]);
  });
});

describe("a decision cancelled", () => {
  it("returns an item holding no record that stands to a queue read to its end", () => {
    const state = holding(toVault("r1", "vault", "pending"));
    const read = {
      ...state,
      queue: { ...state.queue, exhausted: true, answered: true },
    };
    expect(read.queue.ids).toEqual([]);

    const back = holdingRecords(read, ITEM, [
      { ...toVault("r1", "vault", "pending"), withdrawnAt: "now" },
    ]);
    expect(back.items.get(ITEM)?.routing).toBeUndefined();
    expect(back.queue.ids).toEqual([ITEM]);
  });
});
