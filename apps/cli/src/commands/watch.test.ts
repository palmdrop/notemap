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

/** A client that drains nothing and counts how often it was asked to. */
function counting(waiting: number) {
  let drains = 0;
  const client = {
    drain: () => {
      drains += 1;
      return Promise.resolve();
    },
    waiting: {
      subscribe: (to: (count: number) => void) => {
        to(waiting);
        return { unsubscribe: () => undefined };
      },
    },
    tags: { load: () => Promise.resolve([]) },
    templates: { load: () => Promise.resolve([]) },
    close: () => Promise.resolve(),
  } as unknown as Client;
  return { client, drains: () => drains };
}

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
});
