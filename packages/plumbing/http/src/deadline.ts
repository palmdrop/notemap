/** A body streamed where it can be, in hand where it cannot. */
export type Bytes = ReadableStream<Uint8Array> | Uint8Array;

/** A server that has said nothing for this long is not going to. */
export const REQUEST_DEADLINE_MS = 30_000;

/**
 * How long bytes may stop moving. A transfer has no deadline as a whole: a
 * large file over a slow link is still arriving, and one that took too long
 * once would take too long on every poll after.
 */
export const TRANSFER_IDLE_MS = 60_000;

/**
 * A request's own deadline, joined to whatever already stops it. Without one,
 * a server that accepts a connection and never answers holds its caller forever.
 */
export function deadline(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
}

export type Idle = {
  readonly signal: AbortSignal;
  /** The same bytes, each chunk that passes putting the deadline off again. */
  watched(bytes: Bytes): Bytes;
};

/** A deadline that starts again whenever bytes move, joined to whatever already stops the transfer. */
export function idleDeadline(ms: number, signal?: AbortSignal): Idle {
  const lapsed = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const arm = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      lapsed.abort(
        new DOMException(`no bytes moved for ${String(ms)}ms`, "TimeoutError"),
      );
    }, ms);
    timer.unref?.();
  };
  arm();

  return {
    signal:
      signal === undefined
        ? lapsed.signal
        : AbortSignal.any([signal, lapsed.signal]),
    watched: (bytes) =>
      bytes instanceof Uint8Array
        ? bytes
        : bytes.pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
              transform: (chunk, into) => {
                arm();
                into.enqueue(chunk);
              },
              // The answer still has to come once the last byte has gone.
              flush: arm,
            }),
          ),
  };
}
