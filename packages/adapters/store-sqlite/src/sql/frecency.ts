import type { Ranking } from "@notemap/core";

import { toMillis } from "./values";

/**
 * One use's weight in a frecency, binding `now` and the half-life in that
 * order. A use stamped after `now` weighs as one made now.
 */
export function decayed(at: string): string {
  return `pow(0.5, MAX(0, ? - ${at}) * 1.0 / ?)`;
}

/** Binds what `decayed` asks for, once per use of it in a statement. */
export function decay(ranking: Ranking & { by: "frecency" }): [number, number] {
  return [toMillis(ranking.now), ranking.halfLifeMs];
}
