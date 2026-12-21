import { answered, type Api } from "#api/http";
import type { Item, ItemId } from "#api/types";
import { undrained } from "#outbox/undrained";
import { cached, type ClientState } from "#state/cache";
import { readBack } from "#state/read-back";
import { Refused, saidBy, Unreachable } from "../errors";
import type { Writable } from "../observable/observable";
import type { ItemState } from "../types";

/** What one read of several items may name. */
const MOST_IDS = 100;

export type ItemsDeps = {
  readonly api: Api;
  readonly state: Writable<ClientState>;
  /** Runs once the cache is hydrated. */
  readonly after: <T>(work: () => T | Promise<T>) => Promise<T>;
};

/** Items read by id, and what the pool answered folded into the cache. */
export type ItemReads = {
  /** The pool's copy, which the cache takes where nothing still to send stands over it. */
  item(id: ItemId): Promise<ItemState>;
  /** Of `ids`, those not held read into the cache; answers with the ones the pool has nothing for. */
  hold(ids: readonly ItemId[]): Promise<readonly ItemId[]>;
  reread(id: ItemId): Promise<void>;
  /**
   * In as few requests as the pool allows, read back together once every one
   * has answered: one that fails leaves the cache as it stands.
   */
  rereadAll(ids: readonly ItemId[]): Promise<void>;
  /** As `reread`, and a read that fails leaves the cache as it stands. */
  rereadAnswered(id: ItemId): Promise<void>;
};

function chunked(ids: readonly ItemId[]): (readonly ItemId[])[] {
  const chunks: (readonly ItemId[])[] = [];
  for (let from = 0; from < ids.length; from += MOST_IDS) {
    chunks.push(ids.slice(from, from + MOST_IDS));
  }
  return chunks;
}

export function createItemReads({ api, state, after }: ItemsDeps): ItemReads {
  async function fetched(id: ItemId): Promise<Item | undefined> {
    try {
      return await answered(
        api.GET("/v1/items/{id}", { params: { path: { id } } }),
      );
    } catch (error) {
      if (error instanceof Refused && error.code === "no-such-item") {
        return undefined;
      }
      throw error;
    }
  }

  async function many(ids: readonly ItemId[]): Promise<readonly Item[]> {
    const { values } = await answered(
      api.GET("/v1/items", { params: { query: { id: [...ids] } } }),
    );
    return values;
  }

  /** The read-back of `ids`, against what is still to send as it lands. */
  function readBackOf(ids: readonly ItemId[], answered: readonly Item[]): void {
    state.update((current) =>
      readBack(current, ids, answered, undrained(current.outbox)),
    );
  }

  async function reread(id: ItemId): Promise<void> {
    const item = await fetched(id);
    readBackOf([id], item === undefined ? [] : [item]);
  }

  return {
    item: (id) =>
      after(async () => {
        try {
          const item = await fetched(id);
          // The pool's copy is what was asked for, even where the cache keeps
          // its own over it.
          readBackOf([id], item === undefined ? [] : [item]);
          return { fromCache: false, ...(item === undefined ? {} : { item }) };
        } catch (error) {
          // The cached copy is kept rather than dropped: nothing the pool
          // refused to answer says anything about what the client holds.
          const held = state.get().items.get(id);
          return {
            fromCache: held !== undefined,
            ...(held === undefined ? {} : { item: held }),
            failure: {
              said: saidBy(error),
              refused: !(error instanceof Unreachable),
            },
          };
        }
      }),

    hold: (ids) =>
      after(async () => {
        const wanted = [...new Set(ids)].filter(
          (id) => !state.get().items.has(id),
        );
        const found = new Set<ItemId>();
        for (const asked of chunked(wanted)) {
          const values = await many(asked);
          for (const item of values) found.add(item.id);
          // One held since it was asked for is newer than this answer.
          state.update((current) => ({
            ...current,
            items: cached(
              current,
              values.filter((item) => !current.items.has(item.id)),
            ),
          }));
        }
        return wanted.filter((id) => !found.has(id));
      }),

    reread,

    async rereadAll(ids) {
      const answers = await Promise.all(chunked(ids).map(many));
      readBackOf(ids, answers.flat());
    },

    async rereadAnswered(id) {
      const held = await fetched(id).catch(() => null);
      if (held === null) return;
      await after(() => {
        readBackOf([id], held === undefined ? [] : [held]);
      });
    },
  };
}
