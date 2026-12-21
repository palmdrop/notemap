import { of } from "rxjs";
import { bench, describe } from "vitest";

import { createApi } from "#api/http";
import type { Item, ItemId } from "#api/types";
import { readBack } from "#state/read-back";
import { emptyState, settle, type ClientState } from "#state/cache";
import { filterOf } from "#state/filters";
import { emptyPage, rejoined, withIds, type ListPage } from "#state/pages";
import { retainedState } from "#state/retained";
import { anItem } from "#testing/pool";
import { json, mockTransport } from "#testing/transport";
import { listed } from "./lists";
import { loadMore } from "./reads";

const SIZE = 5_000;
const BASE = Date.parse("2026-01-01T00:00:00.000Z");

/** Newest first: item 0 is the newest. */
function itemAt(at: number, modified = 0): Item {
  const created = new Date(BASE - at * 60_000).toISOString();
  return anItem(`item-${String(at).padStart(6, "0")}`, {
    createdAt: created,
    modifiedAt: new Date(BASE + modified).toISOString(),
    payload: {
      type: "note",
      content: {
        text: `note ${String(at)} ${at % 7 === 0 ? "Seven" : "other"}`,
      },
      metadata: {},
      assets: [],
    },
  });
}

const ITEMS = Array.from({ length: SIZE }, (_, at) => itemAt(at));
const IDS = ITEMS.map((item) => item.id);
const LAST = ITEMS.at(-1) as Item;

function holding(items: readonly Item[], change: Partial<ClientState> = {}) {
  const empty = emptyState();
  return {
    ...empty,
    items: new Map(items.map((item) => [item.id, item])),
    ...change,
  };
}

/** The feed walked to its five-thousandth row, as the pool answered it. */
const walked: ListPage = {
  ...withIds(emptyPage("newest-first"), IDS),
  after: `${LAST.createdAt},${LAST.id}`,
  answered: true,
};

describe("an emission, over 5,000 items drawn from the cache through a filter", () => {
  const state = retainedState();
  const filtered = emptyPage("newest-first", filterOf({ words: ["seven"] }));
  state.set(holding(ITEMS, { filtered: { feed: filtered } }));
  listed(state.changes, of(true), "feed").subscribe(() => undefined);

  bench("a write that touches no item", () => {
    state.update((current) => ({
      ...current,
      queue: { ...current.queue, loading: !current.queue.loading },
    }));
  });

  let version = 0;
  bench("a write that settles one item", () => {
    version += 1;
    state.update((current) => settle(current, [itemAt(3, version)]));
  });
});

describe("a page merged into a surface holding 5,000 rows", () => {
  const next = Array.from({ length: 25 }, (_, at) => itemAt(SIZE + at));
  const api = createApi(
    mockTransport(() => json(200, { values: next, next: undefined })),
  );
  const state = retainedState();
  const start = holding(ITEMS, { feed: walked });

  bench("the next page walked, from the walked surface set again", async () => {
    state.set(start);
    await loadMore(state, api, "feed");
  });

  const fresh: ListPage = {
    ...withIds(emptyPage("newest-first"), IDS.slice(0, 25)),
    answered: true,
  };
  bench("a fresh head rejoined to the walked tail", () => {
    rejoined(fresh, walked, start.items);
  });
});

describe("a page written to a cache of 5,000 items", () => {
  const start = holding(ITEMS, { feed: walked });
  let version = 0;

  for (const size of [25, 500]) {
    bench(`${String(size)} items read back`, () => {
      version += 1;
      const answered = ITEMS.slice(0, size).map((_, at) => itemAt(at, version));
      readBack(
        start,
        answered.map((item) => item.id as ItemId),
        answered,
        new Set(),
      );
    });
  }
});
