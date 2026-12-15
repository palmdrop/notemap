/** An upstream or pool that has said nothing for this long is not going to. */
export const REQUEST_DEADLINE_MS = 30_000;

/** Long enough for an attachment's bytes over a slow link. */
export const TRANSFER_DEADLINE_MS = 300_000;

/**
 * A request's own deadline, joined to whatever already stops it. Without one,
 * a server that accepts a connection and never answers holds the poll forever.
 */
export function deadline(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
}
