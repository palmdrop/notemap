import { beforeEach, describe, expect, it } from "vitest";

import { captured, clientsOver } from "#testing/client";
import { read, until } from "#testing/observing";
import { anItem, routeOf, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("draining", () => {
  it("keeps operations against one item in order", async () => {
    const order: string[] = [];
    const { client } = clientOver(async (request) => {
      const route = routeOf(request);
      order.push(route);

      if (route === "POST /v1/captures") {
        const body = (await request.json()) as { id: string };
        await new Promise((resolve) => setTimeout(resolve, 10));
        return captured(anItem(body.id));
      }
      return json(200, { ...anItem("x"), archived: { archivedAt: "now" } });
    });

    const item = await client.capture({ channel: "web", text: "first" });
    await client.archive(item.id);
    await client.drain();

    expect(order).toEqual([
      "POST /v1/captures",
      "POST /v1/items/{id}/archive".replace("{id}", item.id),
    ]);
  });
});

describe("one operation drained", () => {
  /** Tags of `one` answered at once, except `idea`, which waits until released. */
  function poolHoldingIdea() {
    let release = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const { client, transport } = clientOver(async (request) => {
      if (routeOf(request) !== "POST /v1/items/one/tag")
        return json(200, { values: [] });
      const { tag } = (await request.clone().json()) as { tag: string };
      if (tag === "idea") await gate;
      if (tag === "refused") return refusal(409, "template-unroutable");
      return json(200, anItem("one"));
    });
    return { client, transport, release };
  }

  it("answers once its operation lands, while another on its item is still to send", async () => {
    const { client, release } = poolHoldingIdea();

    const first = await client.tag("one", "route/vault");
    await client.tag("one", "idea");
    expect(first).toBeDefined();

    let done = false;
    const waiting = client.drained(first!).then(() => (done = true));
    await until(() => done);

    expect(read(client.undrained).has("one")).toBe(true);
    release();
    await waiting;
    await client.drain();
  });

  it("answers once its operation is refused", async () => {
    const { client } = poolHoldingIdea();

    const refused = await client.tag("one", "refused");
    await client.drained(refused!);

    expect(read(client.outbox)[0]?.state).toBe("refused");
  });

  it("does not answer while its operation is still to send", async () => {
    const { client, transport, release } = poolHoldingIdea();

    const idea = await client.tag("one", "idea");
    let done = false;
    void client.drained(idea!).then(() => (done = true));
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    await new Promise((settle) => setTimeout(settle, 0));

    expect(done).toBe(false);
    release();
    await until(() => done);
  });

  it("answers once its operation is recalled", async () => {
    const { client, transport, release } = poolHoldingIdea();

    await client.tag("one", "idea");
    await until(() =>
      transport.sent.some((one) => routeOf(one) === "POST /v1/items/one/tag"),
    );
    const behind = await client.tag("one", "route/vault");

    let done = false;
    const waiting = client.drained(behind!).then(() => (done = true));
    const recalling = client.recall("one", "route/vault");
    await until(() => done);

    release();
    await Promise.all([waiting, recalling]);
  });

  it("answers at once for one the outbox does not hold", async () => {
    const { client } = poolHoldingIdea();

    await client.drained("never-queued");
  });
});
