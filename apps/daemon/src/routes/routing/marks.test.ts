import { afterEach, describe, expect, it } from "vitest";

import {
  captureMany,
  createVault,
  daemon,
  ids,
  send,
  slice,
  type Daemon,
} from "../../testing/fixture";

const open: Daemon[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
});

async function vaulted() {
  const host = daemon(undefined, { vault: "ready" });
  open.push(host);
  const vault = await createVault(host);
  const [item, other] = await captureMany(host.app, 2);
  if (item === undefined || other === undefined) {
    throw new Error("expected two captures");
  }
  return { ...host, vault, item, other };
}

const body = (response: Response) => response.json() as Promise<never>;

type Marked = { id: string; target: unknown };

describe("POST /v1/items/:id/mark-processed, saying where", () => {
  it("keeps a destination named and a note, and the item counts as gone there", async () => {
    const { app, vault, item, other } = await vaulted();
    await send(app, `/v1/items/${other}/mark-processed`);

    const response = await send(app, `/v1/items/${item}/mark-processed`, {
      place: { destination: vault.id },
      note: "margins of p.12",
    });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      item,
      target: {
        kind: "user",
        place: { destination: vault.id },
        note: "margins of p.12",
      },
    });
    expect(ids(await slice(app, `/v1/feed?destination=${vault.id}`))).toEqual([
      item,
    ]);
  });

  it("keeps words of a person's own", async () => {
    const { app, item } = await vaulted();

    const response = await send(app, `/v1/items/${item}/mark-processed`, {
      place: { words: "Apple Notes" },
    });

    expect(await body(response)).toMatchObject({
      target: { kind: "user", place: { words: "Apple Notes" } },
    });
  });

  it("answers 422 for a destination the pool does not hold, recording nothing", async () => {
    const { app, item } = await vaulted();

    const response = await send(app, `/v1/items/${item}/mark-processed`, {
      place: { destination: "nowhere" },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: { code: "unknown-destination", destination: "nowhere" },
    });
    expect(await body(await app.request(`/v1/items/${item}/routing`))).toEqual({
      values: [],
    });
  });

  it("answers 409 for a retired destination", async () => {
    const { app, vault, item } = await vaulted();
    await send(app, `/v1/destinations/${vault.id}/retire`);

    const response = await send(app, `/v1/items/${item}/mark-processed`, {
      place: { destination: vault.id },
    });

    expect(response.status).toBe(409);
  });

  it("answers 409 already-marked for an item that holds a Manual mark, appending nothing", async () => {
    const { app, item } = await vaulted();
    await send(app, `/v1/items/${item}/mark-processed`);

    const response = await send(app, `/v1/items/${item}/mark-processed`, {
      place: { words: "Apple Notes" },
    });

    expect(response.status).toBe(409);
    expect(await body(response)).toEqual({
      error: { code: "already-marked", item },
    });
    expect(
      (await body(await app.request(`/v1/items/${item}/routing`))) as {
        values: unknown[];
      },
    ).toMatchObject({ values: [expect.anything()] });
  });

  it("refuses a place naming both, or empty or blank words, as a body it cannot read", async () => {
    const { app, vault, item } = await vaulted();

    for (const place of [
      { destination: vault.id, words: "obsidian" },
      { words: "" },
      { words: "   " },
      {},
    ]) {
      const response = await send(app, `/v1/items/${item}/mark-processed`, {
        place,
      });
      expect(response.status, JSON.stringify(place)).toBe(400);
    }
  });
});

describe("POST /v1/routing/:record/amend", () => {
  it("replaces the mark whole and logs what it said before", async () => {
    const { app, vault, item } = await vaulted();
    const marked = (await body(
      await send(app, `/v1/items/${item}/mark-processed`, {
        place: { destination: vault.id },
        note: "margins of p.12",
      }),
    )) as Marked;

    const response = await send(app, `/v1/routing/${marked.id}/amend`, {
      place: { words: "obsidian" },
    });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      id: marked.id,
      target: { kind: "user", place: { words: "obsidian" } },
    });
    const log = (await body(
      await app.request(`/v1/actions?item=${item}&kind=mark-amended`),
    )) as { values: { detail: unknown }[] };
    expect(log.values.map((entry) => entry.detail)).toEqual([
      {
        record: marked.id,
        place: { words: "obsidian" },
        was: { place: { destination: vault.id }, note: "margins of p.12" },
      },
    ]);
  });

  it("answers 409 for a delivery, and 404 for a record not there", async () => {
    const { app, vault, item } = await vaulted();
    const routed = (await body(
      await send(app, `/v1/items/${item}/route`, {
        destination: vault.id,
        capability: "create",
        arguments: { directory: "inbox", filename: "a-thought.md" },
      }),
    )) as Marked;

    const delivery = await send(app, `/v1/routing/${routed.id}/amend`, {});
    const nothing = await send(app, `/v1/routing/nothing/amend`, {});

    expect(delivery.status).toBe(409);
    expect(await body(delivery)).toEqual({
      error: { code: "not-a-mark", record: routed.id },
    });
    expect(nothing.status).toBe(404);
  });
});

describe("GET /v1/marks/words", () => {
  it("answers the words marks went to, each once", async () => {
    const host = daemon();
    open.push(host);
    const { app } = host;
    const items = await captureMany(app, 3);
    for (const [index, item] of items.entries()) {
      await send(app, `/v1/items/${item}/mark-processed`, {
        place: { words: index === 2 ? "Apple Notes" : "obsidian" },
      });
    }

    const response = await app.request("/v1/marks/words?by=name");

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      truncated: false,
      places: [
        { value: "Apple Notes", uses: 1 },
        { value: "obsidian", uses: 2 },
      ],
    });
  });

  it("answers 422 for a key it does not know", async () => {
    const host = daemon();
    open.push(host);

    const response = await host.app.request("/v1/marks/words?by=colour");

    expect(response.status).toBe(422);
  });
});
