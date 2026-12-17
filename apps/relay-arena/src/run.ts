import { reasonOf, type Logger } from "@notemap/log";
import {
  notThisItem,
  relayCounted,
  zeroTally,
  type Relay,
  type Tally,
} from "@notemap/relay";

import { ArenaRateLimited, type Arena } from "./arena/read";
import { relayedFrom } from "./arena/relayed";
import type { WatchedChannel } from "./config/load";

export type ChannelTarget = WatchedChannel & { readonly relay: Relay };

/** One channel's outcome: its tally, and whether the channel itself could be read at all. */
export type ChannelReport = {
  readonly source: string;
  readonly tally: Tally;
  readonly readFailed: boolean;
};

export type Scan = {
  /** Read every page, rather than stopping at the first page the pool knows. */
  readonly full: boolean;
  /** Whether a foot of `#tags` on a block is read as tags and taken off the prose. */
  readonly hashtags: boolean;
  readonly signal?: AbortSignal;
};

/**
 * Every watched channel, newest connection first. Nothing is remembered
 * between runs: the pool answers `already-captured` for what it has, and the
 * first page holding such a block is where a scan that is not `full` stops —
 * everything below it was connected earlier and read by an earlier poll.
 *
 * A block that could not be relayed is logged and the scan of that channel
 * carries on. A channel that could not be *read* — are.na refused it, most
 * often a private channel the token lost access to — ends that channel and
 * lets the next one run: the other channels are other upstreams, and one
 * dead one should not stop the rest. A failure that was the *pool's*, or
 * are.na's rate limit, ends the whole run instead, since every channel after
 * it would fail the identical way.
 */
export async function relayEverything(
  from: Arena,
  channels: readonly ChannelTarget[],
  log: Logger,
  { full, hashtags, signal }: Scan,
): Promise<readonly ChannelReport[]> {
  const reports: ChannelReport[] = [];

  for (const channel of channels) {
    const tally = zeroTally();
    let readFailed = false;

    try {
      for await (const page of from.pages(channel.handle, signal)) {
        let known = false;

        for (const block of page) {
          const landed = await relayCounted(
            channel.relay,
            () =>
              relayedFrom(block, from.open, { tags: channel.tags, hashtags }),
            {
              tally,
              log,
              what: "block",
              about: { block: block.id, source: channel.source },
              signal,
            },
          );
          if (landed !== undefined && landed.kind !== "captured") known = true;
        }

        if (known && !full) break;
      }
    } catch (cause) {
      if (
        notThisItem(cause) ||
        cause instanceof ArenaRateLimited ||
        signal?.aborted === true
      ) {
        throw cause;
      }
      readFailed = true;
      log.warn(
        { source: channel.source, because: reasonOf(cause) },
        "could not read a channel",
      );
    }

    reports.push({ source: channel.source, tally, readFailed });
  }

  return reports;
}
