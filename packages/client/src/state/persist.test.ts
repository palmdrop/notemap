import { beforeEach, describe, expect, it } from "vitest";

import type { PendingOperation } from "#outbox/operations";
import { clientsOver } from "#testing/client";
import { stoppedClock } from "#testing/pool";
import { json } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("the store", () => {
  it("follows the cache and the outbox into it as they change", async () => {
    const { client, store, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "held",
    });
    await client.drain();

    const held: readonly PendingOperation[] = await store.readOutbox();
    expect(held).toHaveLength(1);
    expect(held[0]?.operation.kind).toBe("capture");
    expect((await store.readItems()).map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
  });
});
