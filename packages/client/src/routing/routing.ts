import { acknowledged, answered, type Api } from "#api/http";
import type { Item, ItemId, RoutingRecord } from "#api/types";
import type { RoutingApi } from "../types";
import { Refused } from "../errors";

export type RoutingDeps = {
  readonly api: Api;
  /** A recorded decision takes the item out of the queue; the pool decided it. */
  readonly processed: (item: ItemId, record: RoutingRecord) => Promise<void>;
  /** The records the item is left holding, which say whether it is work again. */
  readonly holding: (
    item: ItemId,
    records: readonly RoutingRecord[],
  ) => Promise<void>;
  /**
   * The item as the pool now has it. Cancelling a reservation a trigger tag
   * made takes that tag off with it, so what the client holds is stale in a way
   * the records alone do not say.
   */
  readonly reread: (item: ItemId) => Promise<void>;
  /**
   * The item as the pool now has it, put back where it belongs. A withdrawal
   * moves its routing, its tags and when it was processed at once, and the
   * pool's copy says all three. Never throws: the pool has already decided.
   */
  readonly rerouted: (item: ItemId) => Promise<void>;
  /** Items the pool answered with, put where each now belongs. */
  readonly landed: (items: readonly Item[]) => Promise<void>;
};

/**
 * None of this is an outbox operation. A delivery is a decision that has to
 * reach the pool to mean anything, so a client that cannot reach it says so
 * rather than promising what the outbox cannot keep.
 */
export function createRouting(deps: RoutingDeps): RoutingApi {
  const { api } = deps;

  function recordsFor(item: ItemId): Promise<readonly RoutingRecord[]> {
    return answered(
      api.GET("/v1/items/{id}/routing", { params: { path: { id: item } } }),
    ).then((answer) => answer.values);
  }

  return {
    async route(item, request) {
      const record = await answered(
        api.POST("/v1/items/{id}/route", {
          params: { path: { id: item } },
          body: request,
        }),
      );
      await deps.processed(item, record);
      return record;
    },

    /** Refused as already marked, the item is read again for the mark this copy has not seen. */
    async markProcessed(item, mark = {}) {
      const record = await answered(
        api.POST("/v1/items/{id}/mark-processed", {
          params: { path: { id: item } },
          body: mark,
        }),
      ).catch(async (error: unknown) => {
        if (error instanceof Refused && error.code === "already-marked") {
          await deps.rerouted(item);
        }
        throw error;
      });
      await deps.processed(item, record);
      return record;
    },

    /** What the item's summary names can change with it, so the item is read again. */
    async amend(record, item, mark) {
      const amended = await answered(
        api.POST("/v1/routing/{record}/amend", {
          params: { path: { record } },
          body: mark,
        }),
      );
      await deps.rerouted(item);
      return amended;
    },

    markWords() {
      return answered(api.GET("/v1/marks/words"));
    },

    recordsFor,

    /** Asked, never volunteered, and kept by nothing here. */
    preview(item, request) {
      return answered(
        api.POST("/v1/items/{id}/route/preview", {
          params: { path: { id: item } },
          body: request,
        }),
      );
    },

    /** Text, because that is what a shell draws; the record says what it is. */
    output(record) {
      return answered(
        api.GET("/v1/routing/{record}/output", {
          params: { path: { record } },
          parseAs: "text",
        }),
      );
    },

    async cancel(record, item) {
      await acknowledged(
        api.POST("/v1/routing/{record}/cancel", {
          params: { path: { record } },
        }),
      );

      // The pool deletes the record rather than marking it, and processed is
      // derived from holding none that stands — so an item routed twice is
      // still not work.
      await deps.holding(item, await recordsFor(item));
      await deps.reread(item);
    },

    async cancelMany(records) {
      const answer = await answered(
        api.POST("/v1/routing/cancel", { body: { records: [...records] } }),
      );
      await deps.landed(
        answer.values.flatMap((each) =>
          each.outcome === "cancelled" ? [each.item] : [],
        ),
      );
      return answer;
    },

    async withdraw(record, item) {
      const withdrawn = await answered(
        api.POST("/v1/routing/{record}/withdraw", {
          params: { path: { record } },
        }),
      );
      await deps.rerouted(item);
      return withdrawn;
    },

    async reinstate(record, item) {
      const reinstated = await answered(
        api.POST("/v1/routing/{record}/reinstate", {
          params: { path: { record } },
        }),
      );
      await deps.rerouted(item);
      return reinstated;
    },

    presence(record) {
      return answered(
        api.GET("/v1/routing/{record}/presence", {
          params: { path: { record } },
        }),
      );
    },
  };
}
