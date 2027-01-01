import { afterEach, describe, expect, it } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { client, pool } from "$testing/pool";

import { chordFor, chosenUnder, clashes, othersOn } from "./binding.svelte";
import { RENAMED } from "./catalogue";

function holding(keys: Record<string, string | null>) {
  return pool((request) =>
    routeOf(request) === "GET /v1/settings"
      ? json(200, { values: [{ name: "keys", value: keys }] })
      : json(404, { error: { code: "unknown-route" } }),
  );
}

async function read(keys: Record<string, string | null>) {
  const transport = holding(keys);
  await client.settings.load();
  return transport;
}

describe("the key a command answers to", () => {
  it("is its default before the pool has been read", () => {
    holding({ discard: "x" });

    expect(chordFor("discard")).toBe("D");
    expect(chordFor("mark-all")).toBeUndefined();
  });

  it("is the one chosen, or none where it was taken away", async () => {
    await read({ discard: "x", copy: null, "mark-all": "a" });

    expect(chordFor("discard")).toBe("x");
    expect(chordFor("copy")).toBeUndefined();
    expect(chordFor("mark-all")).toBe("a");
    expect(chordFor("tag")).toBe("t");
  });

  it("is its default again once reset", async () => {
    await read({ discard: "x" });
    await read({});

    expect(chordFor("discard")).toBe("D");
  });

  it("is still the one last read with the pool out of reach", async () => {
    const transport = await read({ discard: "x" });
    transport.unreachable(true);
    await client.settings.load().catch(() => undefined);

    expect(chordFor("discard")).toBe("x");
  });

  it("passes over a command this shell does not have", async () => {
    await read({ "from-a-later-release": "D" });

    expect(chordFor("discard")).toBe("D");
    expect(othersOn("D", "discard")).toEqual([]);
  });

  it("is never another for back and save, whatever the pool holds", async () => {
    await read({ back: "x", commit: null });

    expect(chordFor("back")).toBe("escape");
    expect(chordFor("commit")).toBe("mod+enter");
    expect(chosenUnder("back")).toEqual([]);
  });

  it("passes over a setting of the name that holds no keys", async () => {
    pool(() => json(200, { values: [{ name: "keys", value: true }] }));
    await client.settings.load();

    expect(chordFor("discard")).toBe("D");
  });
});

describe("a command that was renamed", () => {
  const names = RENAMED as Record<string, string>;
  afterEach(() => {
    delete names["throw-away"];
  });

  it("keeps the key chosen under its old name, until one is chosen under its new", async () => {
    names["throw-away"] = "discard";

    await read({ "throw-away": "x" });
    expect(chordFor("discard")).toBe("x");
    expect(chosenUnder("discard")).toEqual(["throw-away"]);

    await read({ "throw-away": "x", discard: "y" });
    expect(chordFor("discard")).toBe("y");
    expect(chosenUnder("discard")).toEqual(["discard", "throw-away"]);
  });
});

describe("what is already on a key", () => {
  it("is asked about, but not a pair sharing it by default", async () => {
    await read({});

    expect(clashes("D", "tag")).toEqual(["discard"]);
    expect(clashes("e", "tag")).toEqual(["edit", "write"]);
    expect(clashes("e", "edit")).toEqual([]);
    expect(othersOn("e", "edit")).toEqual(["write"]);
  });

  it("is asked about where the default is another's by now", async () => {
    await read({ discard: "x", tag: "D" });

    expect(clashes("D", "discard")).toEqual(["tag"]);
  });
});
