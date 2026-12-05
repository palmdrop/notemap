import type { PoolPorts } from "#types/api/ports";
import type { PickKey, Ranking } from "#types/result";

/** A use this old counts half as much as one made now. */
export const FRECENCY_HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;

export function ranking(
  ports: Pick<PoolPorts, "clock">,
  by: PickKey = "frecency",
): Ranking {
  return by === "name"
    ? { by }
    : { by, now: ports.clock.now(), halfLifeMs: FRECENCY_HALF_LIFE_MS };
}
