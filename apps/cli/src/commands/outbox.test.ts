import { describe, expect, it } from "vitest";

import { EXIT, UsageError } from "#system/exit";

import { capture } from "./capture";
import { dismiss, outbox } from "./outbox";
import { standIn, taking } from "./stand-in";

function unreachable() {
  const transport = taking();
  transport.unreachable(true);
  return transport;
}

describe("the outbox, listed", () => {
  it("is one line a capture, its id first, oldest first", async () => {
    const held = standIn(unreachable());
    await capture(["first", "note"], held.context);
    await capture(["second"], held.context);
    held.out.length = 0;

    expect(await outbox([], held.context)).toBe(EXIT.done);

    const rows = held.out.map((line) => line.split("\t"));
    expect(rows.map((row) => [row[3], row[4]])).toEqual([
      ["Capture", "first note"],
      ["Capture", "second"],
    ]);
    const [waiting] = await held.store.readOutbox();
    expect(rows[0]?.[0]).toBe(waiting?.id);
  });
});

describe("dismissing an operation", () => {
  it("lets go of it", async () => {
    const held = standIn(unreachable());
    await capture(["gone"], held.context);
    const [waiting] = await held.store.readOutbox();

    expect(await dismiss([waiting?.id ?? ""], held.context)).toBe(EXIT.done);
    expect(await held.store.readOutbox()).toEqual([]);
  });

  it("says there is nothing by that id", async () => {
    const held = standIn();

    expect(await dismiss(["nope"], held.context)).toBe(EXIT.nothing);
    expect(held.err).toEqual(["Nothing in the outbox is nope."]);
  });

  it("takes one id", async () => {
    await expect(dismiss([], standIn().context)).rejects.toThrow(UsageError);
  });
});
