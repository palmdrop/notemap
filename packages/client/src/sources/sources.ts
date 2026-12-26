import { answered, type Api } from "#api/http";
import type { SourceUse } from "#api/types";

/**
 * Not cached and not held: a settings screen reads this to notice a source that
 * has stopped capturing, and the answer to *has it stopped* is about now.
 */
export interface SourcesApi {
  /** Most recently captured first, whole and unnarrowed, as tags are. */
  inUse(): Promise<readonly SourceUse[]>;
}

/**
 * A plain read every time. Nothing caches it: what a settings screen asks this
 * for is whether a source has gone quiet, and a remembered answer cannot say.
 */
export function createSources(api: Api): SourcesApi {
  return {
    async inUse() {
      return (await answered(api.GET("/v1/sources"))).values;
    },
  };
}
