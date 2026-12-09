import type { DestinationKindAdapter } from "@notemap/core";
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

const LINK = "https://example.com/a";

describe("looking for a delivery", () => {
  const locate = (args: object, pointer?: string) =>
    adapter().locate?.(row(), {
      capability: "create",
      arguments: args,
      ...(pointer === undefined ? {} : { pointer }),
    } as never);

  it("finds the bookmark, or its absence", async () => {
    const id = server.keeps({ url: LINK });
    expect(await locate({}, id)).toEqual({ kind: "present", found: 1, of: 1 });
    server.remove(id);
    expect(await locate({}, id)).toEqual({ kind: "absent" });
  });

  it("counts being in the list, where one was named", async () => {
    server.holds([{ id: "reading", name: "Reading" }]);
    const id = server.keeps({ url: LINK, lists: ["reading"] });
    const out = server.keeps({ url: "https://example.com/b" });

    expect(await locate({ list: "reading" }, id)).toMatchObject({
      kind: "present",
    });
    expect(await locate({ list: "reading" }, out)).toEqual({ kind: "absent" });
    server.remove(id);
    expect(await locate({ list: "reading" }, id)).toEqual({ kind: "absent" });
  });

  it("counts each bookmark of a record naming several", async () => {
    const one = server.keeps({ url: LINK });
    const two = server.keeps({ url: "https://example.com/b" });
    const request = (pointers: string[]) =>
      adapter().locate?.(row(), {
        capability: "create",
        arguments: {},
        pointer: one,
        pointers,
      } as never);

    expect(await request([one, two])).toEqual({
      kind: "present",
      found: 2,
      of: 2,
    });
    server.remove(two);
    expect(await request([one, two])).toEqual({
      kind: "present",
      found: 1,
      of: 2,
    });
  });

  it("knows nothing of a record that names no bookmark", async () => {
    expect(await locate({})).toEqual({ kind: "unknown" });
    expect(await locate({}, "")).toEqual({ kind: "unknown" });
    expect(server.requests()).toEqual([]);
  });

  it("asks after the bookmark alone where the list cannot be read", async () => {
    const id = server.keeps({ url: LINK });
    expect(await locate({ list: 3 }, id)).toMatchObject({ kind: "present" });
  });

  it("cannot look with settings it cannot read", async () => {
    await expect(
      adapter().locate?.({ ...row(), settings: {} }, {
        capability: "create",
        arguments: {},
        pointer: "b",
      } as never),
    ).rejects.toThrow(/no readable karakeep settings/);
  });
});
