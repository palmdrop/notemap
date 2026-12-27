import { answered, type Api } from "#api/http";
import type { TagUse } from "#api/types";
import type { Observable } from "rxjs";

/**
 * What a person is offered while they type, never a gate on what may be
 * written: classification is an outbox operation and tagging works offline.
 */
export interface TagsApi {
  /** By frecency, as the pool last read it. Empty until `load` has run. */
  readonly inUse: Observable<readonly TagUse[]>;
  /** Fills the set `inUse` answers from, and answers the same list. */
  load(): Promise<readonly TagUse[]>;
}

export type TagsDeps = {
  readonly api: Api;
  /** The set completion offers, for a shell to filter rather than re-ask. */
  readonly inUse: Observable<readonly TagUse[]>;
  /** Asynchronous because the client holds it until the store has been read back. */
  readonly cached: (tags: readonly TagUse[]) => Promise<void>;
};

/**
 * Held whole rather than asked per keystroke: the set is small, and filtering
 * it is the shell's.
 */
export function createTags(deps: TagsDeps): TagsApi {
  return {
    inUse: deps.inUse,

    async load(): Promise<readonly TagUse[]> {
      const answer = await answered(deps.api.GET("/v1/tags"));
      await deps.cached(answer.values);
      return answer.values;
    },
  };
}
