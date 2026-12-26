import { acknowledged, answered, type Api } from "#api/http";
import type {
  CancelManyAnswer,
  Item,
  ItemId,
  ManualMark,
  MarkWords,
  Presence,
  RoutedRecord,
  RouteRequest,
  RoutingPreview,
  RoutingRecord,
} from "#api/types";
import { Refused } from "../errors";

/**
 * Routing reaches the pool directly and is never an outbox operation: a
 * decision to deliver cannot be replayed from a client that was offline when it
 * was made. A shell disables these rather than queuing them.
 */
export interface RoutingApi {
  /** Pending until it lands, which the log says: nothing is attempted before `until`. */
  route(item: ItemId, request: RouteRequest): Promise<RoutedRecord>;
  /**
   * Indicative rather than binding: the delivery converts again when it runs.
   * Not an outbox operation and not cached.
   */
  preview(item: ItemId, request: RouteRequest): Promise<RoutingPreview>;
  /** A mark saying nothing is a mark by hand. */
  markProcessed(item: ItemId, mark?: ManualMark): Promise<RoutingRecord>;
  /** Replaces what a Manual mark says, whole; the log keeps what it said before. */
  amend(
    record: RoutingRecord["id"],
    item: ItemId,
    mark: ManualMark,
  ): Promise<RoutingRecord>;
  /** The words earlier marks went to, by frecency. Not cached: a picker reads it as it opens. */
  markWords(): Promise<MarkWords>;
  recordsFor(item: ItemId): Promise<readonly RoutingRecord[]>;
  /**
   * Withdraws a decision whose delivery has not happened yet. Takes the item as
   * well as the record, because whether it is work again depends on the records
   * it still holds and the pool answers nothing on a cancel.
   */
  cancel(record: RoutingRecord["id"], item: ItemId): Promise<void>;
  /**
   * Many at once, as a batch is called off: each record answered on its own,
   * with the item it gave back, which is what the client then holds.
   */
  cancelMany(
    records: readonly RoutingRecord["id"][],
  ): Promise<CancelManyAnswer>;
  /**
   * Says a delivery no longer stands. The record stays and stops counting, so
   * the item may be work again, and a trigger tag that made it comes off.
   */
  withdraw(record: RoutingRecord["id"], item: ItemId): Promise<RoutingRecord>;
  /** Undoes a withdrawal, putting the trigger tag back without firing it. */
  reinstate(record: RoutingRecord["id"], item: ItemId): Promise<RoutingRecord>;
  /** Asks the destination, every time. Not cached: the answer is about now. */
  presence(record: RoutingRecord["id"]): Promise<Presence>;
  /** As text; the record says what the bytes are, and one carrying none refuses. */
  output(record: RoutingRecord["id"]): Promise<string>;
}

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
