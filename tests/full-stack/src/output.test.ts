import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { daemons, WEB, until, vaults } from "./harness/index.ts";

const daemon = daemons();

/** Crosses the adapter, core's blob, the store, two routes and the client's transport. */
describe("what a delivery produced, and what one would", () => {
  it("answers a preview that matches the note the delivery then writes", async () => {
    const running = await daemon();
    const client = running.client;
    const vault = await vaults(running);

    const { item: item } = await client.capture({
      channel: WEB,
      text: "one for the vault",
    });
    await client.drain();

    const request = {
      destination: vault.up,
      capability: "create",
      arguments: { directory: "inbox", filename: "a-thought.md" },
    };

    const shown = await client.routing.preview(item.id, request);
    if (shown.kind !== "previewed") {
      throw new Error(`nothing shown: ${shown.kind}`);
    }
    expect(shown.content?.mediaType).toBe("text/markdown");
    expect(shown.content?.text).toContain("one for the vault");
    // Asking wrote nothing and decided nothing.
    expect(await client.routing.recordsFor(item.id)).toEqual([]);

    const decided = await client.routing.route(item.id, request);
    expect(decided.state).toBe("pending");

    const record = await until("the delivery to land", async () =>
      (await client.routing.recordsFor(item.id)).find(
        (one) => one.id === decided.id && one.state === "delivered",
      ),
    );
    expect(record.output?.content?.mediaType).toBe("text/markdown");

    const sent = await client.routing.output(record.id);
    expect(sent).toBe(shown.content?.text);
    expect(
      await readFile(join(running.world.up, record.pointer ?? ""), "utf8"),
    ).toBe(sent);
  });

  it("says a preview of a vault that is not there, and routes to it anyway", async () => {
    const running = await daemon();
    const client = running.client;
    const vault = await vaults(running);

    const { item: item } = await client.capture({
      channel: WEB,
      text: "later",
    });
    await client.drain();

    const request = {
      destination: vault.down,
      capability: "create",
      arguments: { directory: "inbox", filename: "later.md" },
    };

    expect(await client.routing.preview(item.id, request)).toMatchObject({
      kind: "unreachable",
    });

    // The seeing failed; the deciding did not.
    const record = await client.routing.route(item.id, request);
    expect(record.state).toBe("pending");
    expect(record.output).toBeUndefined();
  });
});
