import { json, mockTransport, routeOf } from "@notemap/client/testing";
import { describe, expect, it } from "vitest";

import { EXIT, UsageError } from "#system/exit";

import { capture } from "./capture";
import { drain } from "./drain";
import { CAPTURE, standIn, taking, UPLOAD } from "./stand-in";

describe("drain", () => {
  it("sends what waits and says nothing is left", async () => {
    const transport = taking();
    transport.unreachable(true);
    const held = standIn(transport);
    await capture(["x"], held.context);
    transport.unreachable(false);

    expect(await drain([], held.context)).toBe(EXIT.done);
    expect(held.err.at(-1)).toBe("Nothing waits.");
    expect(await held.store.readOutbox()).toEqual([]);
  });

  it("says how much is left, and exits 3, where the pool cannot be reached", async () => {
    const transport = taking();
    transport.unreachable(true);
    const held = standIn(transport);
    await capture(["x"], held.context);

    expect(await drain([], held.context)).toBe(EXIT.waiting);
    expect(held.err.at(-1)).toBe("1 waiting to send.");
  });

  it("says what the pool refused, and exits 3 while it waits to be dismissed", async () => {
    const refusing = mockTransport((request) =>
      routeOf(request) === CAPTURE
        ? json(422, { error: { code: "payload-invalid" } })
        : routeOf(request).startsWith(UPLOAD)
          ? json(201, {})
          : json(200, { values: [] }),
    );
    const held = standIn(refusing);
    await capture(["x"], held.context);

    expect(await drain([], held.context)).toBe(EXIT.waiting);
    expect(held.err.at(-1)).toBe("1 refused — see notemap outbox.");
  });

  it("needs somewhere to send to", async () => {
    const held = standIn(taking(), { config: () => Promise.resolve({}) });

    await expect(drain([], held.context)).rejects.toThrow(UsageError);
  });
});
