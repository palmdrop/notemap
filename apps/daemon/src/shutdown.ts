import type { Logger } from "@notemap/log";

export type Listening = {
  close(done: () => void): unknown;
  closeIdleConnections?: () => void;
  closeAllConnections?: () => void;
};

export type Stopping = {
  /** Stops what the daemon started, once, however many paths ask. */
  close(): Promise<void>;
  /** For a signal: a second one while the first is closing joins it. */
  shutdown(): void;
};

/**
 * `server.close()` waits for every connection, and a browser holds an idle
 * keep-alive socket long after it has finished asking for things. Idle
 * sockets go at once; work in flight gets a moment.
 */
export function stopping(
  server: Listening,
  stop: () => Promise<void>,
  options: {
    readonly log: Logger;
    readonly graceMs: number;
    readonly exit: (code: number) => void;
  },
): Stopping {
  let closing: Promise<void> | undefined;
  const close = () => (closing ??= stop());

  let asked = false;

  return {
    close,
    shutdown: () => {
      if (asked) return;
      asked = true;

      options.log.info("shutting down");
      server.close(() => {
        void close().then(() => options.exit(0));
      });
      server.closeIdleConnections?.();
      setTimeout(() => server.closeAllConnections?.(), options.graceMs).unref();
    },
  };
}
