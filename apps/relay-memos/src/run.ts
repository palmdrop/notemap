import {
  relayCounted,
  zeroTally,
  type Relay,
  type Tally,
} from "@notemap/relay";
import type { Logger } from "@notemap/log";

import { relayedFrom } from "./memos/relayed";
import type { Memos } from "./memos/read";

export type Scan = {
  /** Whether a foot of `#tags` on a memo is read as tags and taken off the prose. */
  readonly hashtags: boolean;
  readonly signal?: AbortSignal;
};

/**
 * Every memo, every poll. Nothing is remembered between runs: the pool answers
 * `already-captured` for what it has, which is what makes a full scan the whole
 * of the relay's correctness.
 */
export async function relayEverything(
  from: Memos,
  into: Relay,
  log: Logger,
  { hashtags, signal }: Scan,
): Promise<Tally> {
  const tally = zeroTally();

  for await (const memo of from.mine(signal)) {
    await relayCounted(into, () => relayedFrom(memo, from.open, { hashtags }), {
      tally,
      log,
      what: "memo",
      about: { memo: memo.name },
      signal,
    });
  }

  return tally;
}
