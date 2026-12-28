import { afterEach, describe, expect, it, vi } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { createClient } from "../client";
import { Unreachable } from "../errors";
import type { Client } from "../types";
import { read, until } from "#testing/observing";
import { anItem, routeOf, stoppedClock } from "#testing/pool";
import { json, mockTransport, type Handler } from "#testing/transport";

const built: Client[] = [];

afterEach(() => {
  for (const client of built.splice(0)) void client.close();
  vi.useRealTimers();
});

function clientOver(handler: Handler, counted: () => number) {
  const transport = mockTransport(handler);
  let asked = 0;
  transport.counts = () => {
    asked += 1;
    return json(200, { queue: counted() });
  };
  const client = createClient({ transport, store: createMemoryStore() });
  built.push(client);
  return { client, transport, asked: () => asked };
}

describe("the pool's counts", () => {
  it("asks what was captured since this device's midnight, and holds it as today's", async () => {
    let asked: URL | undefined;
    const transport = mockTransport((request) => {
      asked = new URL(request.url);
      return json(200, { queue: 1, captured: 4 });
    });
    transport.counts = null;
    const client = createClient({ transport, store: createMemoryStore() });
    built.push(client);

    await client.counts.load();

    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    expect(asked?.searchParams.get("since")).toBe(midnight.toISOString());
    expect(read(client.counts.capturedToday)).toBe(4);
  });

  it("is absent until the pool has answered, and holds its answer after", async () => {
    const { client } = clientOver(
      () => json(200, {}),
      () => 3,
    );

    expect(read(client.counts.queue)).toBeUndefined();

    await expect(client.counts.load()).resolves.toEqual({ queue: 3 });
    expect(read(client.counts.queue)).toBe(3);
  });

  it("keeps the last answer when the pool is out of reach", async () => {
    const { client, transport } = clientOver(
      () => json(200, {}),
      () => 2,
    );
    await client.counts.load();

    transport.unreachable(true);

    await expect(client.counts.load()).rejects.toBeInstanceOf(Unreachable);
    expect(read(client.counts.queue)).toBe(2);
  });

  /** A capture lands in the queue, so what it counts has moved. */
  it("reads again once its own work reaches the pool", async () => {
    let queued = 0;
    const { client, asked } = clientOver(
      (request) =>
        routeOf(request) === "POST /v1/captures"
          ? json(201, anItem("one"))
          : json(200, {}),
      () => queued,
    );
    await client.drain();
    const before = asked();

    queued = 1;
    await client.capture({ channel: "web", text: "a thought" });
    await client.drain();

    await until(() => read(client.counts.queue) === 1);
    expect(read(client.counts.queue)).toBe(1);
    expect(asked()).toBe(before + 1);
  });

  it("asks once more, not once per ask, while a read is out", async () => {
    const { client, asked } = clientOver(
      () => json(200, {}),
      () => 1,
    );
    await client.drain();
    const before = asked();

    await Promise.all([
      client.counts.load(),
      client.counts.load(),
      client.counts.load(),
    ]);
    await until(() => asked() === before + 2);

    expect(asked()).toBe(before + 2);
  });

  describe("across this device's midnight", () => {
    const evening = new Date(2026, 11, 23, 23, 59).toISOString();
    const morning = new Date(2026, 11, 24, 0, 0).toISOString();

    function midnightOf(at: string): string {
      const start = new Date(at);
      start.setHours(0, 0, 0, 0);
      return start.toISOString();
    }

    function overnight() {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const clock = stoppedClock(evening);
      const asked: string[] = [];
      let answer: (captured: number) => void = () => undefined;
      const transport = mockTransport((request) => {
        if (routeOf(request) !== "GET /v1/counts") return json(200, {});
        asked.push(new URL(request.url).searchParams.get("since") ?? "");
        return new Promise<Response>((resolve) => {
          answer = (captured) => resolve(json(200, { queue: 0, captured }));
        });
      });
      transport.counts = null;
      const client = createClient({
        transport,
        store: createMemoryStore(),
        now: clock.now,
      });
      built.push(client);
      return { client, clock, asked, answer: (n: number) => answer(n) };
    }

    async function loaded(
      night: ReturnType<typeof overnight>,
      captured: number,
    ) {
      const loading = night.client.counts.load();
      await vi.advanceTimersByTimeAsync(0);
      night.answer(captured);
      await loading;
    }

    it("reads again at midnight, asking from the new one", async () => {
      const night = overnight();
      await loaded(night, 5);
      expect(night.asked).toEqual([midnightOf(evening)]);

      night.clock.set(morning);
      await vi.advanceTimersByTimeAsync(60_000);

      expect(night.asked).toEqual([midnightOf(evening), midnightOf(morning)]);
    });

    it("says nothing of today from the turn until the pool answers for it", async () => {
      const night = overnight();
      await loaded(night, 5);
      expect(read(night.client.counts.capturedToday)).toBe(5);

      night.clock.set(morning);
      await vi.advanceTimersByTimeAsync(60_000);

      expect(read(night.client.counts.capturedToday)).toBeUndefined();
      expect(read(night.client.counts.queue)).toBe(0);

      night.answer(1);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(night.client.counts.capturedToday)).toBe(1);
    });

    it("reads from the new midnight within a minute of waking past it, though not watched again", async () => {
      const night = overnight();
      night.clock.set(new Date(2026, 11, 23, 9, 0).toISOString());
      await loaded(night, 5);

      night.clock.set(new Date(2026, 11, 24, 8, 0).toISOString());
      await vi.advanceTimersByTimeAsync(60_000);

      expect(night.asked.at(-1)).toBe(midnightOf(morning));
      expect(read(night.client.counts.capturedToday)).toBeUndefined();
    });

    it("asks the pool nothing while the day has not turned", async () => {
      const night = overnight();
      night.clock.set(new Date(2026, 11, 23, 9, 0).toISOString());
      await loaded(night, 5);

      await vi.advanceTimersByTimeAsync(10 * 60_000);

      expect(night.asked).toHaveLength(1);
    });

    it("reads from the new midnight when watched again past it, before the timer fires", async () => {
      const night = overnight();
      await loaded(night, 5);

      night.clock.set(morning);
      night.client.watched(true);
      await vi.advanceTimersByTimeAsync(0);

      expect(night.asked).toEqual([midnightOf(evening), midnightOf(morning)]);
      expect(read(night.client.counts.capturedToday)).toBeUndefined();

      night.answer(1);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(night.client.counts.capturedToday)).toBe(1);
    });

    it("reads nothing when watched again before it has ever read", async () => {
      const night = overnight();

      night.clock.set(morning);
      night.client.watched(true);
      await vi.advanceTimersByTimeAsync(0);

      expect(night.asked).toEqual([]);
    });

    it("leaves nothing armed once closed, though watched again while a read was out", async () => {
      const night = overnight();
      void night.client.counts.load().catch(() => undefined);
      await vi.advanceTimersByTimeAsync(0);

      night.clock.set(morning);
      night.client.watched(true);
      night.client.watched(false);
      await night.client.close();

      expect(vi.getTimerCount()).toBe(0);
    });

    it("arms nothing once closed, though the read it waited on settles after", async () => {
      const night = overnight();
      const first = night.client.counts.load();
      void night.client.counts.load();
      await vi.advanceTimersByTimeAsync(0);

      await night.client.close();
      night.answer(5);
      await first;
      await vi.advanceTimersByTimeAsync(0);

      expect(vi.getTimerCount()).toBe(0);
    });

    it("still turns at midnight once watched again earlier the same day", async () => {
      const night = overnight();
      await loaded(night, 5);

      night.client.watched(true);
      night.client.watched(false);
      night.clock.set(morning);
      await vi.advanceTimersByTimeAsync(60_000);

      expect(night.asked).toEqual([midnightOf(evening), midnightOf(morning)]);
    });

    it("leaves nothing armed for midnight once closed", async () => {
      const night = overnight();
      await loaded(night, 5);

      await night.client.close();

      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
