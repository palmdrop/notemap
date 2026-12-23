import { beforeEach, describe, expect, it } from "vitest";

import { captured, clientsOver } from "#testing/client";
import { read } from "#testing/observing";
import { anItem, asked, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("capturing", () => {
  it("shows the capture before the pool answers, and settles on what it recorded", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    const { client } = clientOver(async (request) => {
      await held;
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id, { source: "web-manual" }));
    });

    const { item: optimistic } = await client.capture({
      channel: "web-manual",
      text: "before any round trip",
    });

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.feed).items[0]?.payload.content).toEqual({
      text: "before any round trip",
    });

    release();
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("stamps the channel it was given as the source", async () => {
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    await client.capture({ channel: "web", text: "", assets: ["asset-1"] });
    await client.drain();

    const sent = (await asked(transport)[0]!.json()) as {
      source: string;
      sourceItemId: string;
      id: string;
    };
    expect(sent.source).toBe("web");
    expect(sent.sourceItemId).toBe(sent.id);
  });

  it("takes an already-captured answer as agreement, not as a refusal", async () => {
    const { client } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id), "already-captured");
    });

    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "again",
    });
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("rolls a refused capture back out of the feed and says why", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.feed).items).toEqual([]);

    const outbox = read(client.outbox);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.state).toBe("refused");
    expect(outbox[0]?.failure).toBe(
      "that capture already exists, with different content",
    );
  });

  it("keeps an unreachable capture in the outbox, applied to the local view", async () => {
    const { client, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "offline",
    });
    await client.drain();

    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      optimistic.id,
    ]);
    expect(read(client.outbox)[0]?.state).toBe("unreachable");
  });

  it("sends an unreachable capture on the next drain, under the id it was given", async () => {
    const sent: string[] = [];
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      sent.push(body.id);
      return captured(anItem(body.id));
    });

    transport.unreachable(true);
    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "later",
    });
    await client.drain();

    transport.unreachable(false);
    await client.drain();

    expect(sent).toEqual([optimistic.id]);
    expect(read(client.outbox)).toEqual([]);
  });

  it("forgets a refusal once it has been dismissed", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();
    await client.dismiss(read(client.outbox)[0]!.id);

    expect(read(client.outbox)).toEqual([]);
  });
});
