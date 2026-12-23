import { beforeEach, describe, expect, it } from "vitest";

import { captured, clientsOver } from "#testing/client";
import { read } from "#testing/observing";
import { anItem, routeOf, stoppedClock } from "#testing/pool";
import { json, refusal } from "#testing/transport";
import type { ListState } from "../types";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("reading a surface", () => {
  it("follows the position the last page handed back, and stops when exhausted", async () => {
    const seen: (string | null)[] = [];
    const { client } = clientOver((request) => {
      const after = new URL(request.url).searchParams.get("after");
      seen.push(after);

      return after === null
        ? json(200, {
            values: [anItem("one")],
            next: "/v1/feed?after=one&order=newest-first",
          })
        : json(200, { values: [anItem("two")] });
    });

    await client.loadFeed();
    expect(read(client.feed).more).toBe(true);

    await client.loadFeed();
    await client.loadFeed();

    expect(seen).toEqual([null, "one"]);
    expect(read(client.feed).items.map((item) => item.id)).toEqual([
      "one",
      "two",
    ]);
    expect(read(client.feed).more).toBe(false);
  });

  it("says what went wrong rather than throwing at the shell", async () => {
    const { client } = clientOver(() => refusal(422, "bad-limit"));

    await client.loadFeed();

    const state: ListState = read(client.feed);
    expect(state.failure).toEqual({
      said: "the app asked for a page size this daemon will not serve",
      refused: true,
    });
    expect(state.loading).toBe(false);
  });

  it("falls back to naming a code the document does not declare", async () => {
    const { client } = clientOver(() => refusal(422, "invented-by-a-proxy"));

    await client.loadFeed();

    expect(read(client.feed).failure?.said).toBe(
      "refused: invented-by-a-proxy",
    );
  });

  it("starts each surface from the end its default names", async () => {
    const asked: (string | null)[] = [];
    const { client } = clientOver((request) => {
      asked.push(new URL(request.url).searchParams.get("order"));
      return json(200, { values: [] });
    });

    await client.loadQueue();
    await client.loadFeed();

    expect(asked).toEqual(["oldest-first", "newest-first"]);
    expect(read(client.queue).order).toBe("oldest-first");
    expect(read(client.feed).order).toBe("newest-first");
  });

  it("turns a surface around and reads it again from the start", async () => {
    const asked: string[] = [];
    const { client } = clientOver((request) => {
      const query = new URL(request.url).searchParams;
      asked.push(`${query.get("order")}/${query.get("after") ?? "-"}`);

      return query.get("order") === "oldest-first"
        ? json(200, {
            values: [anItem("oldest")],
            next: "/v1/queue?after=oldest&order=oldest-first",
          })
        : json(200, { values: [anItem("newest")] });
    });

    await client.loadQueue();
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["oldest"]);

    await client.loadQueue("newest-first");

    expect(asked).toEqual(["oldest-first/-", "newest-first/-"]);
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newest"]);
    expect(read(client.queue).order).toBe("newest-first");
  });

  it("refuses to turn around while a read is in flight, rather than stitching the two", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    const { client } = clientOver(async (request) => {
      const query = new URL(request.url).searchParams;
      if (query.get("order") === "oldest-first") {
        await held;
        return json(200, {
          values: [anItem("oldest")],
          next: "/v1/queue?after=oldest&order=oldest-first",
        });
      }
      return json(200, { values: [anItem("newest")] });
    });

    const walking = client.loadQueue();
    await client.loadQueue("newest-first");
    release();
    await walking;

    expect(read(client.queue).order).toBe("oldest-first");
    expect(read(client.queue).items.map((item) => item.id)).toEqual(["oldest"]);
  });

  it("turns an exhausted surface around, which is the whole point of the control", async () => {
    const { client } = clientOver((request) =>
      new URL(request.url).searchParams.get("order") === "oldest-first"
        ? json(200, { values: [anItem("oldest")] })
        : json(200, { values: [anItem("newest")] }),
    );

    await client.loadQueue();
    expect(read(client.queue).more).toBe(false);

    await client.loadQueue("newest-first");

    expect(read(client.queue).items.map((item) => item.id)).toEqual(["newest"]);
    expect(read(client.queue).order).toBe("newest-first");
  });

  it("goes on paging when the order it is given is the one it is already in", async () => {
    const asked: (string | null)[] = [];
    const { client } = clientOver((request) => {
      const after = new URL(request.url).searchParams.get("after");
      asked.push(after);

      return after === null
        ? json(200, {
            values: [anItem("one")],
            next: "/v1/queue?after=one&order=oldest-first",
          })
        : json(200, { values: [anItem("two")] });
    });

    await client.loadQueue("oldest-first");
    await client.loadQueue("oldest-first");

    expect(asked).toEqual([null, "one"]);
    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      "one",
      "two",
    ]);
  });

  it("places a returned item by rank in whichever order the queue is being read", async () => {
    const { client } = clientOver(async (request) =>
      routeOf(request) === "GET /v1/queue"
        ? json(200, {
            values: [
              anItem("newer", { createdAt: "2022-01-01T00:00:00.000Z" }),
              anItem("older", { createdAt: "2020-01-01T00:00:00.000Z" }),
            ],
          })
        : captured(anItem(((await request.json()) as { id: string }).id)),
    );

    await client.loadQueue("newest-first");
    const { item: fresh } = await client.capture({
      channel: "web",
      text: "new",
    });

    expect(read(client.queue).items.map((item) => item.id)).toEqual([
      fresh.id,
      "newer",
      "older",
    ]);
  });
});
