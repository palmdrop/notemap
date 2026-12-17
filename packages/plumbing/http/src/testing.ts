import { vi } from "vitest";

/** A server that accepts the request and never answers, until its signal gives up. */
export const hanging = ((_input: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    signal?.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  })) as typeof globalThis.fetch;

/**
 * Every `AbortSignal.timeout` made while installed, lapsed by hand: real ones
 * cannot be advanced by fake timers.
 */
export function deadlines() {
  const made = new Map<number, AbortController[]>();
  const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    made.set(ms, [...(made.get(ms) ?? []), controller]);
    return controller.signal;
  });

  return {
    /** The lengths asked for, in the order first asked. */
    asked: (): number[] => [...made.keys()],
    lapse(ms: number): void {
      for (const controller of made.get(ms) ?? []) {
        controller.abort(new DOMException("timed out", "TimeoutError"));
      }
    },
    restore: () => spy.mockRestore(),
  };
}

/** `chunks` single bytes, each given `gapMs` after it is asked for. */
export function trickle(
  chunks: number,
  gapMs: number,
): ReadableStream<Uint8Array> {
  let given = 0;
  return new ReadableStream({
    pull: (into) =>
      new Promise((done) => {
        setTimeout(() => {
          if (given === chunks) into.close();
          else into.enqueue(new Uint8Array([given++]));
          done();
        }, gapMs);
      }),
  });
}

/** Every byte of a stream, counted. */
export async function drained(bytes: unknown): Promise<number> {
  let read = 0;
  for await (const chunk of bytes as ReadableStream<Uint8Array>) {
    read += chunk.length;
  }
  return read;
}

/** A body cut off when its request's signal gives up, as a real one is. */
export function cutBy(
  signal: AbortSignal | null | undefined,
  bytes: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const reader = bytes.getReader();
  let cut = false;
  return new ReadableStream({
    start: (into) => {
      signal?.addEventListener("abort", () => {
        cut = true;
        into.error(signal.reason);
      });
    },
    async pull(into) {
      const { done, value } = await reader.read();
      if (cut) return;
      if (done) into.close();
      else into.enqueue(value);
    },
  });
}
