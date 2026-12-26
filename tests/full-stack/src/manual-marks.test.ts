import { describe, expect, it } from "vitest";

import { daemons, WEB, vaults } from "./harness/index.ts";

const daemon = daemons();

describe("a Manual mark that says where it went", () => {
  it("is kept, amended, and its words offered again", async () => {
    const running = await daemon();
    const client = running.client;
    const vault = await vaults(running);

    const { item: carried } = await client.capture({
      channel: WEB,
      text: "copied by hand",
    });
    await client.drain();

    const marked = await client.routing.markProcessed(carried.id, {
      place: { destination: vault.up },
      note: "margins of p.12",
    });
    expect(marked.target).toEqual({
      kind: "user",
      place: { destination: vault.up },
      note: "margins of p.12",
    });

    const amended = await client.routing.amend(marked.id, carried.id, {
      place: { words: "Apple Notes" },
    });
    expect(amended.target).toEqual({
      kind: "user",
      place: { words: "Apple Notes" },
    });
    expect(await client.routing.recordsFor(carried.id)).toEqual([amended]);

    const words = await client.routing.markWords();
    expect(words.places.map((each) => [each.value, each.uses])).toEqual([
      ["Apple Notes", 1],
    ]);
  });
});
