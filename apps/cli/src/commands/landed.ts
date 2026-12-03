import type { Client, ItemId, PendingOperation } from "@notemap/client";

export type Landed =
  | { readonly kind: "landed" }
  | { readonly kind: "refused"; readonly failure?: string }
  | { readonly kind: "waiting" };

function held(client: Client): readonly PendingOperation[] {
  let outbox: readonly PendingOperation[] = [];
  client.outbox.subscribe((now) => (outbox = now)).unsubscribe();
  return outbox;
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, Math.max(ms, 0)));

/**
 * Drains until the capture of `item` has left the outbox, the pool has
 * refused it, or `ms` has passed, asking again every `every`.
 */
export async function landedWithin(
  client: Client,
  item: ItemId,
  ms: number,
  every = 1_000,
  now: () => number = Date.now,
): Promise<Landed> {
  const until = now() + ms;
  for (;;) {
    await Promise.race([
      client.drain().catch(() => undefined),
      pause(until - now()),
    ]);
    const entry = held(client).find(
      (one) =>
        one.operation.kind === "capture" && one.operation.envelope.id === item,
    );
    if (entry === undefined) return { kind: "landed" };
    if (entry.state === "refused") {
      return {
        kind: "refused",
        ...(entry.failure === undefined ? {} : { failure: entry.failure }),
      };
    }
    if (now() >= until) return { kind: "waiting" };
    await pause(Math.min(every, until - now()));
  }
}
