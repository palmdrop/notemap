import type { Logger } from "@notemap/log";

import { sleep } from "./sleep";

export type Polling = {
  /** One poll and out, for a run by hand or from cron. */
  readonly once: boolean;
  readonly intervalMs: number;
  readonly log: Logger;
  /** What ends the polling: the poll in flight stops, and the next never starts. */
  readonly signal: AbortSignal;
  /** One poll, answering whether all of it went through. */
  readonly poll: (signal: AbortSignal) => Promise<boolean>;
};

/**
 * Polls until stopped, or once. Answers whether to exit clean: with `once`,
 * whether that poll was; on the timer, always, since a poll that failed is
 * logged and tried again at the next one.
 *
 * One poll at a time, and the next is due when this one is done: a scan that
 * outlasts the interval is a large backlog, not a reason to start a second.
 */
export async function polling({
  once,
  intervalMs,
  log,
  signal,
  poll,
}: Polling): Promise<boolean> {
  if (once) return poll(signal);

  log.info({ everyMs: intervalMs }, "polling");

  while (!signal.aborted) {
    try {
      await poll(signal);
    } catch (cause) {
      if (signal.aborted) break;
      log.error({ err: cause }, "the poll could not be finished");
    }

    await sleep(intervalMs, signal);
  }

  log.info("stopping");
  return true;
}

/** Aborted by `SIGINT` or `SIGTERM`. */
export function stoppedBySignals(): AbortSignal {
  const stopping = new AbortController();
  const stop = () => {
    stopping.abort();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  return stopping.signal;
}
