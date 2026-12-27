import { answered, type Api } from "#api/http";
import type { Reclaimed, Storage } from "#api/types";

/**
 * What the pool and its neighbours take on disk. Nothing here is cached and
 * none of it is an outbox operation: the cheap half is a fact about a disk this
 * moment, the daemon holds the measurement and says when it took it, and firing
 * a reclaim is a decision about now, which cannot be replayed later.
 */
export interface StorageApi {
  /** Read fresh every time. The daemon walks nothing answering this. */
  read(): Promise<Storage>;
  /**
   * Asks the daemon to walk the blob store and the mirror, and answers the same
   * reading with the fresh measurement in it. A walk already in flight there is
   * joined rather than started again.
   */
  measure(): Promise<Storage>;
  /**
   * Takes every blob nothing names past the grace window, and answers what it
   * took — exactly what the last measurement called reclaimable. The figures a
   * caller holds are stale afterwards until it measures again.
   */
  reclaim(): Promise<Reclaimed>;
}

/**
 * A plain read every time, holding nothing. The daemon already remembers the
 * measurement and says when it took it, so a copy here would be a third answer
 * to one question — and the rest is a fact about a disk this moment, which
 * nothing can be remembered about.
 */
export function createStorage(api: Api): StorageApi {
  return {
    async read() {
      return answered(api.GET("/v1/storage"));
    },

    async measure() {
      return answered(api.POST("/v1/storage/measure"));
    },

    async reclaim() {
      return answered(api.POST("/v1/reclaim"));
    },
  };
}
