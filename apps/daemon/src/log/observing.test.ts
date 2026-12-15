import { describe, expect, it } from "vitest";

import type { Action, ActionId, ItemId, Timestamp } from "@notemap/core";
import { capturedLog } from "@notemap/log/testing";
import type { Logger } from "@notemap/log";

import { observing } from "./observing";

const ACTION: Action = {
  id: "a1" as ActionId,
  kind: "template-fired",
  subject: "i1" as ItemId,
  by: { kind: "person" },
  at: "2026-12-15T10:00:00.000Z" as Timestamp,
  detail: {},
};

describe("the daemon's action observer", () => {
  it("logs a reaction that throws, and does not throw itself", () => {
    const { log, lines } = capturedLog();
    const observer = observing(log, () => {
      throw new Error("the runner could not be woken");
    });

    expect(() => observer?.action(ACTION)).not.toThrow();
    expect(
      lines().some((line) => line.includes("reacting to an action threw")),
    ).toBe(true);
  });

  it("still reacts when the log throws", () => {
    const broken = new Proxy({} as Logger, {
      get: () => () => {
        throw new Error("the stream is gone");
      },
    });
    const heard: Action[] = [];
    const observer = observing(broken, (action) => heard.push(action));

    expect(() => observer?.action(ACTION)).not.toThrow();
    expect(heard).toEqual([ACTION]);
  });

  it("throws nothing when the log fails while reporting a failed reaction", () => {
    const broken = new Proxy({} as Logger, {
      get: () => () => {
        throw new Error("the stream is gone");
      },
    });
    const observer = observing(broken, () => {
      throw new Error("the runner could not be woken");
    });

    expect(() => observer?.action(ACTION)).not.toThrow();
  });
});
