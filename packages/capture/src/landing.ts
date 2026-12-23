import type { Client, Drained, OperationId } from "@notemap/client";

/** How a capture ended, or that it is still waiting once the shell stopped waiting. */
export type Landing = Drained | { readonly kind: "waiting" };

/**
 * Drains until the operation has left the outbox or been refused, or `ms` has
 * passed, asking again every `every`: the client's own drain on the pool's
 * return comes only as often as its probe. Every timer it starts is cleared
 * before it answers, so a process waiting on nothing else can end.
 */
export async function landingWithin(
  client: Client,
  operation: OperationId,
  ms: number,
  every = 1_000,
): Promise<Landing> {
  let answer: Drained | undefined;
  const drained = client.drained(operation).then((one) => (answer = one));

  let over = false;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const passed = new Promise<void>((resolve) => {
    deadline = setTimeout(resolve, Math.max(ms, 0));
  }).then(() => (over = true));

  let tick: ReturnType<typeof setTimeout> | undefined;
  const paused = () =>
    new Promise<void>((resolve) => {
      tick = setTimeout(resolve, every);
    });

  try {
    for (;;) {
      await Promise.race([
        client.drain().catch(() => undefined),
        drained,
        passed,
      ]);
      if (answer !== undefined) return answer;
      if (over) return { kind: "waiting" };
      await Promise.race([drained, passed, paused()]);
      clearTimeout(tick);
      if (answer !== undefined) return answer;
      if (over) return { kind: "waiting" };
    }
  } finally {
    clearTimeout(deadline);
    clearTimeout(tick);
  }
}
