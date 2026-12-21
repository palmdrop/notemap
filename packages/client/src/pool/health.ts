import { answered, type Api } from "#api/http";
import type { PoolIdentity } from "#api/types";
import type { Limits } from "#assets/limits";
import { rebuilt, type ClientState } from "#state/cache";
import { PoolChanged, Unreachable } from "../errors";
import type { Writable } from "../observable/observable";
import type { Probe } from "./reachability";

export type HealthDeps = {
  readonly api: Api;
  readonly state: Writable<ClientState>;
  readonly limits: Limits;
  readonly report: (error: unknown) => void;
  /** How long a quick probe waits for an answer. */
  readonly probeTimeout: number;
};

/** Whether the pool answers, and, where it says which pool it is, the cache kept to that pool. */
export function askingHealth({
  api,
  state,
  limits,
  report,
  probeTimeout,
}: HealthDeps): Probe {
  function isThePoolWeCached(identity: PoolIdentity | undefined): void {
    if (identity === undefined) return;

    const ours = state.get().pool;
    if (ours === identity) return;

    state.update((current) =>
      ours === undefined
        ? { ...current, pool: identity }
        : rebuilt(current, identity),
    );
    if (ours !== undefined) report(new PoolChanged(ours, identity));
  }

  return async (quick) => {
    try {
      const health = await answered(
        api.GET(
          "/v1/health",
          quick ? { signal: AbortSignal.timeout(probeTimeout) } : {},
        ),
      );
      const ours = state.get().pool;
      if (
        ours !== undefined &&
        health.pool !== undefined &&
        health.pool !== ours
      ) {
        limits.forget();
      }
      isThePoolWeCached(health.pool);
      void limits.ask();
      return { yes: true, version: health.version };
    } catch (error) {
      // A refusal is still the pool answering. Only silence is not.
      return { yes: !(error instanceof Unreachable) };
    }
  };
}
