import { describe, expect, it } from "vitest";

import { silentLogger } from "@notemap/log";

import { stopping, type Listening } from "./shutdown";

function server(): Listening & { closed: number } {
  const listening = {
    closed: 0,
    close(done: () => void) {
      listening.closed += 1;
      queueMicrotask(done);
    },
  };
  return listening;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("stopping the daemon", () => {
  it("closes once when a second signal arrives while the first is closing", async () => {
    let stops = 0;
    const exits: number[] = [];
    const listening = server();
    const { shutdown } = stopping(
      listening,
      async () => {
        stops += 1;
      },
      { log: silentLogger(), graceMs: 1_000, exit: (code) => exits.push(code) },
    );

    shutdown();
    shutdown();
    await settle();

    expect(listening.closed).toBe(1);
    expect(stops).toBe(1);
    expect(exits).toEqual([0]);
  });

  it("closes once when a failed listen and a signal both ask", async () => {
    let stops = 0;
    const { close, shutdown } = stopping(
      server(),
      async () => {
        stops += 1;
      },
      { log: silentLogger(), graceMs: 1_000, exit: () => {} },
    );

    void close();
    shutdown();
    await settle();

    expect(stops).toBe(1);
  });
});
