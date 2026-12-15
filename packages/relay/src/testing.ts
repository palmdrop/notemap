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
