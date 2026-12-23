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

    const { item } = await client.capture({ channel: "web", text: "first" });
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

  /** `idea` on its way to the pool, so what is queued behind it is not yet sent. */
  async function heldBehindIdea() {
    const held = poolHoldingIdea();
    await held.client.tag("one", "idea");
    await until(() =>
      held.transport.sent.some(
        (one) => routeOf(one) === "POST /v1/items/one/tag",
      ),
    );
    return held;
  }

  it("answers landed once its operation lands, while another on its item is still to send", async () => {
    const { client, release } = poolHoldingIdea();

    const first = await client.tag("one", "route/vault");
    await client.tag("one", "idea");

    let answer: unknown;
    const waiting = client.drained(first!).then((one) => (answer = one));
    await until(() => answer !== undefined);

    expect(answer).toEqual({ kind: "landed" });
    expect(read(client.undrained).has("one")).toBe(true);
    release();
    await waiting;
    await client.drain();
  });

  it("answers refused, with what the pool said, once its operation is refused", async () => {
    const { client } = poolHoldingIdea();

    const refused = await client.tag("one", "refused");
    const answer = await client.drained(refused!);

    expect(answer.kind).toBe("refused");
    expect(answer).toEqual({
      kind: "refused",
      failure: read(client.outbox)[0]?.failure,
    });
    expect(read(client.outbox)[0]?.failure).toBeDefined();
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

  it("answers dropped once its operation is recalled", async () => {
    const { client, release } = await heldBehindIdea();
    const behind = await client.tag("one", "route/vault");

    const waiting = client.drained(behind!);
    // A recall waits out what is already on its way, which is held here.
    const recalling = client.recall("one", "route/vault");

    expect(await waiting).toEqual({ kind: "dropped" });
    release();
    await recalling;
  });

  it("answers dropped once an opposing operation cancels it out", async () => {
    const { client, release } = await heldBehindIdea();
    const behind = await client.tag("one", "later");

    const waiting = client.drained(behind!);
    await client.untag("one", "later");

    expect(await waiting).toEqual({ kind: "dropped" });
    release();
    await client.drain();
  });

  it("answers dropped once it is dismissed unsent", async () => {
    const { client, release } = await heldBehindIdea();
    const behind = await client.tag("one", "later");

    const waiting = client.drained(behind!);
    await client.dismiss(behind!);

    expect(await waiting).toEqual({ kind: "dropped" });
    release();
    await client.drain();
  });

  it("answers how it left where it left before being asked", async () => {
    const { client } = poolHoldingIdea();

    const landed = await client.tag("one", "route/vault");
    await client.drain();

    expect(read(client.outbox)).toEqual([]);
    expect(await client.drained(landed!)).toEqual({ kind: "landed" });
  });

  it("keeps how it left where it is dismissed after landing", async () => {
    const { client } = poolHoldingIdea();

    const landed = await client.tag("one", "route/vault");
    await client.drain();
    await client.dismiss(landed!);

    expect(await client.drained(landed!)).toEqual({ kind: "landed" });
  });

  it("still answers refused once a refused operation is dismissed", async () => {
    const { client } = poolHoldingIdea();

    const refused = await client.tag("one", "refused");
    await client.drained(refused!);
    const failure = read(client.outbox)[0]?.failure;
    await client.dismiss(refused!);

    expect(read(client.outbox)).toEqual([]);
    expect(await client.drained(refused!)).toEqual({
      kind: "refused",
      failure,
    });
  });

  it("refuses an id this client never held", async () => {
    const { client } = poolHoldingIdea();

    await expect(client.drained("never-queued")).rejects.toThrow(
      "never-queued",
    );
  });
});
