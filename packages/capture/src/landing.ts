import type { Client, Drained, OperationId } from "@notemap/client";

/** How a capture ended, or that it is still waiting once the shell stopped waiting. */
export type Landing = Drained | { readonly kind: "waiting" };

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, Math.max(ms, 0)));

/**
 * Drains until the operation has left the outbox or been refused, or `ms` has
 * passed, asking again every `every`: the client's own drain on the pool's
 * return comes only as often as its probe.
 */
export async function landingWithin(
  client: Client,
  operation: OperationId,
  ms: number,
  every = 1_000,
  now: () => number = Date.now,
): Promise<Landing> {
  const until = now() + ms;
  let answer: Drained | undefined;
  const drained = client.drained(operation).then((one) => (answer = one));

  for (;;) {
    await Promise.race([
      client.drain().catch(() => undefined),
      drained,
      pause(until - now()),
    ]);
    if (answer !== undefined) return answer;
    if (now() >= until) return { kind: "waiting" };
    await Promise.race([drained, pause(Math.min(every, until - now()))]);
    if (answer !== undefined) return answer;
  }
}
