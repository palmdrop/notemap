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

describe("what has not drained", () => {
  it("names the item a waiting capture is about", async () => {
    const { client, transport } = clientOver(() => json(201, {}));
    transport.unreachable(true);

    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "later",
    });
    await client.drain();

    expect([...read(client.undrained).keys()]).toEqual([optimistic.id]);
  });

  it("lets go of it once the pool has taken it", async () => {
    const { client, transport } = clientOver(async (request) => {
      const body = (await request.json()) as { id: string };
      return captured(anItem(body.id));
    });

    transport.unreachable(true);
    await client.capture({ channel: "web", text: "later" });
    await client.drain();

    transport.unreachable(false);
    await client.drain();

    expect(read(client.undrained).size).toBe(0);
  });

  it("holds nothing for a refusal, which is not waiting for anything", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("refused");
    expect(read(client.undrained).size).toBe(0);
  });

  it("names an item whose archive is waiting, alongside the capture's", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    await client.archive("one");
    const { item: optimistic } = await client.capture({
      channel: "web",
      text: "both",
    });
    await client.drain();

    expect([...read(client.undrained).keys()].sort()).toEqual(
      [optimistic.id, "one"].sort(),
    );
  });

  it("counts operations where it names items, the two marks being two questions", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    await client.tag("one", "reading");
    await client.archive("one");
    await client.drain();

    expect([...read(client.undrained).keys()]).toEqual(["one"]);
    expect(read(client.waiting)).toBe(2);
  });

  it("says since when its earliest operation still to send was made", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    clock.set("2026-08-17T12:01:00.000Z");
    await client.tag("one", "reading");
    clock.set("2026-08-17T12:05:00.000Z");
    await client.archive("one");
    await client.drain();

    expect(read(client.undrained).get("one")).toBe("2026-08-17T12:01:00.000Z");
  });

  it("says since when the one still to send was made, once an earlier one leaves", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    transport.unreachable(true);

    clock.set("2026-08-17T12:01:00.000Z");
    const first = await client.tag("one", "reading");
    clock.set("2026-08-17T12:05:00.000Z");
    await client.archive("one");
    let since: string | undefined;
    const watching = client.undrained.subscribe(
      (now) => (since = now.get("one")),
    );
    await client.dismiss(first!);
    watching.unsubscribe();

    expect(since).toBe("2026-08-17T12:05:00.000Z");
  });

  it("gives every item a batch names the batch's time", async () => {
    const { client, transport } = clientOver(() => json(200, anItem("one")));

    await client.item("one");
    await client.item("two");
    transport.unreachable(true);

    clock.set("2026-08-17T12:03:00.000Z");
    await client.batch(["one", "two"], { kind: "tag", tag: "reading" });
    await client.drain();

    expect(Object.fromEntries(read(client.undrained))).toEqual({
      one: "2026-08-17T12:03:00.000Z",
      two: "2026-08-17T12:03:00.000Z",
    });
  });

  it("counts nothing for a refusal either", async () => {
    const { client } = clientOver(() => refusal(409, "capture-id-conflict"));

    await client.capture({ channel: "web", text: "conflicting" });
    await client.drain();

    expect(read(client.waiting)).toBe(0);
  });
});
