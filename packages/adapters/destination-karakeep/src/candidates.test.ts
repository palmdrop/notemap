import { NotOffered, type DestinationKindAdapter } from "@notemap/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { karakeepRenderers } from "./bookmarks";
import { createKarakeepDestination } from "./destination";
import {
  destinationRow,
  resolverFor,
  startKarakeepServer,
  type KarakeepServer,
} from "./testing";

let server: KarakeepServer;

beforeEach(async () => {
  server = await startKarakeepServer();
});

afterEach(async () => {
  await server.close();
});

function adapter(): DestinationKindAdapter {
  return createKarakeepDestination({
    renderers: karakeepRenderers(),
    credentials: resolverFor(server),
  });
}

const row = () => destinationRow();

describe("browsing for a list", () => {
  const browse = (field = "list") =>
    adapter().candidates?.(row(), { capability: "create", field } as never);

  it("answers every list a bookmark can go in, by its path, valued by ID", async () => {
    server.holds([
      { id: "r", name: "Reading" },
      { id: "p", name: "Papers", parentId: "r" },
      { id: "s", name: "Starred", type: "smart" },
      { id: "v", name: "Theirs", userRole: "viewer" },
      { id: "o", name: "Open", userRole: "public" },
      { id: "e", name: "Shared", userRole: "editor" },
    ]);

    expect(await browse()).toEqual({
      entries: [
        { label: "Reading", value: "r" },
        { label: "Reading / Papers", value: "p" },
        { label: "Shared", value: "e" },
      ],
      truncated: false,
    });
  });

  it("stops at a parent it cannot see, or one it has passed", async () => {
    server.holds([
      { id: "a", name: "A", parentId: "gone" },
      { id: "b", name: "B", parentId: "c" },
      { id: "c", name: "C", parentId: "b" },
      { id: "x", name: "X", parentId: "b" },
    ]);

    expect((await browse())?.entries.map((each) => each.label)).toEqual([
      "A",
      "B / C",
      "C / B",
      "C / B / X",
    ]);
  });

  it("passes over a list it cannot read", async () => {
    server.answerOnce("GET /lists", 200, {
      lists: [{ id: "r", name: "Reading" }, { id: "n" }, { name: "N" }],
    });
    expect((await browse())?.entries).toEqual([
      { label: "Reading", value: "r" },
    ]);
  });

  it("offers nothing for another field or capability", async () => {
    await expect(browse("channel")).rejects.toBeInstanceOf(NotOffered);
    await expect(
      adapter().candidates?.(row(), {
        capability: "append",
        field: "list",
      } as never),
    ).rejects.toBeInstanceOf(NotOffered);
  });

  it("cannot browse settings it cannot read", async () => {
    await expect(
      adapter().candidates?.({ ...row(), settings: {} }, {
        capability: "create",
        field: "list",
      } as never),
    ).rejects.toThrow(/no readable karakeep settings/);
  });

  it("names a list by its path", async () => {
    server.holds([
      { id: "r", name: "Reading" },
      { id: "p", name: "Papers", parentId: "r" },
    ]);
    const naming = (value: string) =>
      adapter().naming?.(row(), {
        capability: "create",
        field: "list",
        value,
      } as never);

    expect(await naming("p")).toEqual({
      entry: { label: "Reading / Papers", value: "p" },
    });
    expect(await naming("gone")).toEqual({});
    const asked = server.requests().length;
    expect(await naming("")).toEqual({});
    expect(server.requests()).toHaveLength(asked);
  });

  it("names nothing for another field", async () => {
    await expect(
      adapter().naming?.(row(), {
        capability: "create",
        field: "channel",
        value: "x",
      } as never),
    ).rejects.toBeInstanceOf(NotOffered);
  });
});
