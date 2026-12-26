import { answered, type Api } from "#api/http";
import type { PoolSetting, UpdatePoolSettingsRequest } from "#api/types";
import type { Observable } from "rxjs";

/**
 * Not an outbox operation: a change checked against a cached list of names
 * would hand back an acceptance the pool may refuse.
 */
export interface PoolSettingsApi {
  /** What was last read, for a screen to render while the pool is unreachable. */
  readonly all: Observable<readonly PoolSetting[] | undefined>;
  /** The same cache, read now. Absent until read, never filled with a default. */
  readonly held: readonly PoolSetting[] | undefined;
  /**
   * One setting's value as last read, absent where it has not been — so a
   * caller that must fail closed writes `value(name) === true`.
   */
  value(name: string): boolean | undefined;

  /** Fills the cache `all` answers from, and answers the same list. */
  load(): Promise<readonly PoolSetting[]>;
  /** One setting at a time, on the wire's own terms. Answers every setting, as it now stands. */
  change(name: string, value: boolean): Promise<readonly PoolSetting[]>;
}

export type PoolSettingsDeps = {
  readonly api: Api;
  /** Absent until the first successful read: a cold client has no answer yet. */
  readonly all: Observable<readonly PoolSetting[] | undefined>;
  /** The same cache, read now. */
  readonly held: () => readonly PoolSetting[] | undefined;
  readonly cached: (settings: readonly PoolSetting[]) => Promise<void>;
};

export function createPoolSettings(deps: PoolSettingsDeps): PoolSettingsApi {
  const { api } = deps;

  return {
    all: deps.all,

    get held() {
      return deps.held();
    },

    value(name: string): boolean | undefined {
      return deps.held()?.find((setting) => setting.name === name)?.value;
    },

    async load(): Promise<readonly PoolSetting[]> {
      const answer = await answered(api.GET("/v1/settings"));
      await deps.cached(answer.values);
      return answer.values;
    },

    async change(
      name: string,
      value: boolean,
    ): Promise<readonly PoolSetting[]> {
      const body: UpdatePoolSettingsRequest = { [name]: value };
      const answer = await answered(api.PATCH("/v1/settings", { body }));
      await deps.cached(answer.values);
      return answer.values;
    },
  };
}
