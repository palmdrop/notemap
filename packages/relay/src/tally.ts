import { reasonOf, type Logger } from "@notemap/log";

import { notThisItem } from "#pool/pool";
import type { Landed, Relay, Relayed } from "./types";

/** What one scan of an upstream came to. */
export type Tally = {
  read: number;
  captured: number;
  unchanged: number;
  amended: number;
  revised: number;
  /** Changed upstream and in the pool both, so captured again to continue it. */
  continued: number;
  /** Holding neither prose nor an attachment, so not captured. */
  empty: number;
  failed: number;
};

export function zeroTally(): Tally {
  return {
    read: 0,
    captured: 0,
    unchanged: 0,
    amended: 0,
    revised: 0,
    continued: 0,
    empty: 0,
    failed: 0,
  };
}

export type Counting = {
  readonly tally: Tally;
  readonly log: Logger;
  /** What one upstream thing is called in the log: a memo, a block. */
  readonly what: string;
  /** What says which one it was, in the log. */
  readonly about: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal | undefined;
};

/**
 * Reads one upstream thing, relays it and counts what it came to. One that
 * could not be relayed is logged, counted, and answered as `undefined`: the
 * recovery strategy is the next poll, which reads it again. A failure that was
 * the *pool's* is thrown instead, since everything after it would fail the
 * same way, and a thousand copies of one line is not a thousand things to know.
 */
export async function relayCounted(
  into: Relay,
  reading: () => Relayed | undefined,
  { tally, log, what, about, signal }: Counting,
): Promise<Landed | undefined> {
  tally.read += 1;

  try {
    const relaying = reading();
    if (relaying === undefined) {
      tally.empty += 1;
      return undefined;
    }

    const landed = await into.relay(relaying, signal);
    if (landed.kind === "already-captured") tally.unchanged += 1;
    else if (landed.kind === "captured") tally.captured += 1;
    else if (landed.kind === "amended") tally.amended += 1;
    else if (landed.kind === "continued") tally.continued += 1;
    else tally.revised += 1;

    log.debug(
      { ...about, item: landed.item, landed: landed.kind },
      `relayed a ${what}`,
    );
    return landed;
  } catch (cause) {
    if (notThisItem(cause)) throw cause;
    tally.failed += 1;
    log.warn(
      { ...about, because: reasonOf(cause) },
      `could not relay a ${what}`,
    );
    return undefined;
  }
}
