import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Client } from "@notemap/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { standIn } from "./stand-in";
import { watch } from "./watch";

let directory = "";

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "notemap-watch-"));
});

afterEach(() => rm(directory, { recursive: true, force: true }));

/**
 * A client that drains nothing and counts how often it was asked to. The nth
 * drain takes `takes(n)` ms, and `during(n)` is started as it begins.
 */
type Timing = {
  readonly takes?: (drain: number) => number;
  readonly during?: (drain: number) => void;
};

function counting(
  waiting: number,
  { takes = () => 0, during = () => undefined }: Timing = {},
) {
  let drains = 0;
  let loads = 0;
  const client = {
    drain: async () => {
      drains += 1;
      during(drains);
      await new Promise((resolve) => setTimeout(resolve, takes(drains)));
    },
    waiting: {
      subscribe: (to: (count: number) => void) => {
        to(waiting);
        return { unsubscribe: () => undefined };
      },
    },
    tags: {
      load: () => {
        loads += 1;
        return Promise.resolve([]);
      },
    },
    templates: { load: () => Promise.resolve([]) },
    close: () => Promise.resolve(),
  } as unknown as Client;
  return { client, drains: () => drains, loads: () => loads };
}

function watched(client: Client) {
  const held = standIn(undefined, {
    place: {
      env: { NOTEMAP_DATA: directory },
      home: directory,
      platform: "linux",
    },
    open: () => client,
  });
  let stop = () => undefined as void;
  const stopped = new Promise<void>((resolve) => (stop = resolve));
  const watching = watch(
    held.context,
    { url: "https://pool.example" },
    stopped,
  );
  return { held, stop, watching, outbox: join(directory, "outbox") };
}

const settled = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

describe("drain --watch", () => {
  it("drains on start and when an operation arrives, not when one it holds is rewritten", async () => {
    const { client, drains } = counting(0);
    const held = standIn(undefined, {
      place: {
        env: { NOTEMAP_DATA: directory },
        home: directory,
        platform: "linux",
      },
      open: () => client,
    });
    const outbox = join(directory, "outbox");
    let stop = () => undefined as void;
    const stopped = new Promise<void>((resolve) => (stop = resolve));

    const watching = watch(
      held.context,
      { url: "https://pool.example" },
      stopped,
    );
    await vi.waitFor(() => expect(drains()).toBe(1));

    await writeFile(join(outbox, "a.json"), "{}");
    await vi.waitFor(() => expect(drains()).toBe(2), { timeout: 2_000 });

    await writeFile(
      join(outbox, "a.json"),
      await readFile(join(outbox, "a.json")),
    );
    await writeFile(join(outbox, "a.lease"), "");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(drains()).toBe(2);

    stop();
    await watching;
    expect(held.err).toEqual(["Nothing waits."]);
  });

  it("tries again after a pause while anything waits", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { client, drains } = counting(1);
      await mkdir(join(directory, "outbox"), { recursive: true });
      const held = standIn(undefined, {
        place: {
          env: { NOTEMAP_DATA: directory },
          home: directory,
          platform: "linux",
        },
        open: () => client,
      });
      let stop = () => undefined as void;
      const stopped = new Promise<void>((resolve) => (stop = resolve));

      const watching = watch(
        held.context,
        { url: "https://pool.example" },
        stopped,
      );
      await vi.waitFor(() => expect(drains()).toBe(1));
      await vi.advanceTimersByTimeAsync(2_000);
      await vi.waitFor(() => expect(drains()).toBe(2));
      await vi.advanceTimersByTimeAsync(4_000);
      await vi.waitFor(() => expect(drains()).toBe(3));

      expect(held.err[0]).toBe("1 waiting to send. Trying again in 2s.");
      stop();
      await watching;
    } finally {
      vi.useRealTimers();
    }
  });

  it("drains an operation that arrives late in a drain under way", async () => {
    const { client, drains } = counting(0, {
      takes: (drain) => (drain === 2 ? 300 : 0),
      during: (drain) => {
        // Settles after the drain is done with it, which never read it.
        if (drain === 2)
          setTimeout(
            () => void writeFile(join(outbox, "late.json"), "{}"),
            200,
          );
      },
    });
    const { stop, watching, outbox } = watched(client);
    await vi.waitFor(() => expect(drains()).toBe(1));

    await writeFile(join(outbox, "first.json"), "{}");

    await vi.waitFor(() => expect(drains()).toBe(3), { timeout: 3_000 });
    stop();
    await watching;
  });

  it("stops with a drain under way, and starts no other", async () => {
    const { client, drains } = counting(1, { takes: () => 300 });
    const { stop, watching } = watched(client);
    await vi.waitFor(() => expect(drains()).toBe(1));

    stop();
    await watching;
    await settled(2_500);

    expect(drains()).toBe(1);
  });

  it("reads the tags and templates only once nothing waits", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { client, drains, loads } = counting(1);
      await mkdir(join(directory, "outbox"), { recursive: true });
      const { stop, watching } = watched(client);
      await vi.waitFor(() => expect(drains()).toBe(1));
      await vi.advanceTimersByTimeAsync(2_000);
      await vi.waitFor(() => expect(drains()).toBe(2));

      expect(loads()).toBe(0);
      stop();
      await watching;
    } finally {
      vi.useRealTimers();
    }
  });
});
