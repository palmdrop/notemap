import { beforeEach, describe, expect, it } from "vitest";

import { captured, clientsOver } from "#testing/client";
import { read } from "#testing/observing";
import { anItem, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("a pool that did not decide", () => {
  it("keeps a 5xx out of the refusal grammar and drains again", async () => {
    let broken = true;
    const { client } = clientOver(async (request) => {
      if (broken) return json(500, { error: { code: "internal" } });

      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "held",
    });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("unreachable");
    expect(read(client.outbox)[0]?.failure).toBe(
      "the daemon is having trouble; this will be tried again",
    );
    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);

    broken = false;
    await client.drain();
    expect(read(client.outbox)).toEqual([]);
  });

  it("keeps the pool reached through a 503 it wrote itself, and sends again", async () => {
    let reclaimed = true;
    const { client } = clientOver(async (request) => {
      if (reclaimed) return json(503, { error: { code: "blob-reclaimed" } });

      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });
    const reaches: boolean[] = [];
    const watched = client.reachable.subscribe((reach) =>
      reaches.push(reach.yes),
    );

    await client.capture({ channel: "web", text: "held" });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("unreachable");
    expect(read(client.outbox)[0]?.failure).toBe(
      "the file was cleared away as it arrived; it will be sent again",
    );
    expect(reaches).not.toContain(false);

    reclaimed = false;
    await client.drain();
    expect(read(client.outbox)).toEqual([]);
    watched.unsubscribe();
  });

  it("reads a 503 nobody wrote in its grammar as the pool out of reach", async () => {
    const { client } = clientOver(
      async () => new Response("Service Unavailable", { status: 503 }),
    );
    const reaches: boolean[] = [];
    const watched = client.reachable.subscribe((reach) =>
      reaches.push(reach.yes),
    );

    await client.capture({ channel: "web", text: "held" });
    await client.drain();

    expect(reaches.at(-1)).toBe(false);
    watched.unsubscribe();
  });

  it("still rolls back a 4xx, which is the pool saying no", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.feed).items).toEqual([]);
    expect(read(client.outbox)[0]?.state).toBe("refused");
  });
});
