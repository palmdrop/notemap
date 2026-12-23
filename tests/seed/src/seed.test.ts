import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Duration } from "@notemap/core";
import { createAuth } from "@notemap/daemon/src/auth/index.ts";
import { createSqliteAuthStore } from "@notemap/daemon/src/auth/store/index.ts";
import type { AuthStore } from "@notemap/daemon/src/auth/store/types.ts";
import { openAccounts, systemClock } from "@notemap/daemon/src/ports.ts";
import {
  CONFIG,
  daemon,
  type Daemon,
} from "@notemap/daemon/src/testing/fixture.ts";
import { CHEAP_HASHING } from "@notemap/daemon/src/testing/hashing.ts";
import {
  startArenaServer,
  type ArenaServer,
} from "@notemap/destination-arena/testing";
import {
  startDavServer,
  type DavServer,
} from "@notemap/destination-webdav/testing";

import { HttpFailure } from "./http.ts";
import { readFixture, type Fixture } from "./fixtures.ts";
import { seed } from "./seed.ts";

const PASSWORD = "correct horse battery staple";

const closing: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const close of closing.splice(0).reverse()) await close();
});

type Stage = {
  readonly host: Daemon;
  readonly dav: DavServer;
  readonly arena: ArenaServer;
  readonly fetch: typeof globalThis.fetch;
};

/**
 * A daemon holding a password, with a WebDAV and an are.na account each
 * pointing at a fake. Firing waits for nothing, so a delivery a trigger tag
 * owes is claimable as soon as it is made.
 */
async function staged(): Promise<Stage> {
  const dav = await startDavServer();
  closing.push(() => dav.close());
  const arena = await startArenaServer();
  closing.push(() => arena.close());

  const directory = mkdtempSync(join(tmpdir(), "notemap-seed-"));
  const store: AuthStore = createSqliteAuthStore({
    file: join(directory, "auth.db"),
    synchronous: "off",
  });
  closing.push(async () => {
    await store.close();
    rmSync(directory, { recursive: true, force: true });
  });

  const auth = createAuth(store, {
    clock: systemClock,
    hashing: CHEAP_HASHING,
  });
  await auth.setPassword("admin", PASSWORD);

  process.env["NOTEMAP_SEED_TEST_DAV"] = dav.password;
  process.env["NOTEMAP_SEED_TEST_ARENA"] = arena.token;
  const accounts = await openAccounts({
    store,
    clock: systemClock,
    config: [
      {
        kind: "webdav",
        name: "webdav",
        baseUrl: dav.baseUrl,
        username: dav.username,
        passwordEnv: "NOTEMAP_SEED_TEST_DAV",
      },
      {
        kind: "arena",
        name: "arena",
        baseUrl: arena.url,
        secretEnv: "NOTEMAP_SEED_TEST_ARENA",
      },
    ],
  });

  const host = daemon(
    { ...CONFIG, triggerWindow: 0 as Duration },
    { auth, accounts, vault: "ready" },
  );
  closing.push(() => host.cleanup());

  return {
    host,
    dav,
    arena,
    fetch: (input, init) =>
      Promise.resolve(host.app.request(String(input), init)),
  };
}

function fixtureFor(stage: Stage): Fixture {
  return readFixture({
    links: "http://pages.test/",
    destinations: [
      {
        name: "Vault",
        kind: "filesystem",
        settings: { root: stage.host.vaultRoot },
      },
      {
        name: "Cloud",
        kind: "webdav",
        settings: { account: "webdav", root: "" },
      },
      { name: "Board", kind: "arena", settings: { account: "arena" } },
    ],
    templates: [
      {
        name: "To the vault",
        destination: "Vault",
        capability: "create",
        arguments: { directory: "seeded", filename: "{{item}}.md" },
        folder: "create",
        triggerTag: "route/vault",
      },
      {
        name: "To the cloud",
        destination: "Cloud",
        capability: "create",
        arguments: { directory: "seeded", filename: "{{item}}.md" },
        folder: "create",
        triggerTag: "route/cloud",
      },
      {
        name: "To the board",
        destination: "Board",
        capability: "create",
        arguments: { channel: "seeded" },
        triggerTag: "route/board",
        link: true,
      },
    ],
  });
}

describe("seeding a daemon behind a password", () => {
  it("is refused without one", async () => {
    const stage = await staged();

    await expect(
      seed("http://stage.test", { fetch: stage.fetch }),
    ).rejects.toBeInstanceOf(HttpFailure);
  });

  it("is refused with the wrong one", async () => {
    const stage = await staged();

    await expect(
      seed("http://stage.test", { fetch: stage.fetch, password: "not it" }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("signs in, lays out the fixture, and routes to every destination", async () => {
    const stage = await staged();

    const seeded = await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      fixture: fixtureFor(stage),
    });
    await stage.host.deliver();

    expect(seeded.routed).toHaveLength(3);
    expect(new Set(seeded.routed.map((each) => each.destination)).size).toBe(3);

    expect(readdirSync(join(stage.host.vaultRoot, "seeded"))).toHaveLength(1);
    expect(
      Object.keys(stage.dav.files()).filter((path) =>
        path.startsWith("seeded/"),
      ),
    ).toHaveLength(1);
    expect(stage.arena.blocks()).toEqual([
      expect.objectContaining({
        channel_ids: ["seeded"],
        value: expect.stringContaining("http://pages.test/"),
      }),
    ]);
  });

  it("makes nothing twice when seeded again", async () => {
    const stage = await staged();
    const options = {
      fetch: stage.fetch,
      password: PASSWORD,
      fixture: fixtureFor(stage),
    };

    await seed("http://stage.test", options);
    await seed("http://stage.test", options);
    await stage.host.deliver();

    const listed = (await (
      await stage.fetch("http://stage.test/v1/templates", {
        headers: { cookie: await cookie(stage) },
      })
    ).json()) as { values: unknown[] };
    expect(listed.values).toHaveLength(3);
    expect(stage.arena.blocks()).toHaveLength(1);
  });
});

describe("a fixture holding a todo list and a template that asks for its heading", () => {
  function todoFixture(stage: Stage): Fixture {
    return readFixture({
      destinations: [
        {
          name: "Vault",
          kind: "filesystem",
          settings: { root: stage.host.vaultRoot },
        },
      ],
      templates: [
        {
          name: "Todo",
          destination: "Vault",
          capability: "append",
          arguments: { path: "todo.md", conversion: "task" },
          asked: { heading: { label: "list" } },
          triggerTag: "route/todo",
          firedWith: { heading: "Next" },
        },
      ],
      notes: [
        {
          destination: "Vault",
          capability: "create",
          arguments: { filename: "todo.md" },
          text: "## Next\n\n- [ ] book the dentist\n\n## Someday\n\n- [ ] learn to sharpen a knife",
        },
      ],
    });
  }

  it("writes the list first, then files the fired capture under the heading it was given", async () => {
    const stage = await staged();

    await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      fixture: todoFixture(stage),
    });
    await stage.host.deliver();

    const todo = readFileSync(join(stage.host.vaultRoot, "todo.md"), "utf8");
    const next = todo.slice(
      todo.indexOf("## Next"),
      todo.indexOf("## Someday"),
    );
    expect(next).toContain("- [ ] book the dentist");
    expect(next).toMatch(/- \[ \] [^\n]+\n- \[ \] /);
    expect(todo.slice(todo.indexOf("## Someday"))).not.toContain(
      "book the dentist",
    );
  });

  it("saves what the template asks for", async () => {
    const stage = await staged();

    await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      fixture: todoFixture(stage),
    });

    const listed = (await (
      await stage.fetch("http://stage.test/v1/templates", {
        headers: { cookie: await cookie(stage) },
      })
    ).json()) as { values: { asked?: unknown }[] };
    expect(listed.values[0]?.asked).toEqual({ heading: { label: "list" } });
  });

  it("refuses a note naming a destination the fixture does not hold", () => {
    expect(() =>
      readFixture({
        destinations: [],
        templates: [],
        notes: [
          {
            destination: "Nowhere",
            capability: "create",
            arguments: {},
            text: "x",
          },
        ],
      }),
    ).toThrow(/Nowhere/);
  });
});

describe("a fixture saying when its captures were made", () => {
  const NOW = Date.UTC(2026, 11, 23, 15, 0);

  const sessions = new WeakMap<Stage, Promise<string>>();
  const signedIn = (stage: Stage): Promise<string> => {
    const held = sessions.get(stage) ?? cookie(stage);
    sessions.set(stage, held);
    return held;
  };

  async function createdAt(stage: Stage, id: string): Promise<string> {
    const read = await stage.fetch(`http://stage.test/v1/items/${id}`, {
      headers: { cookie: await signedIn(stage) },
    });
    return ((await read.json()) as { createdAt: string }).createdAt;
  }

  it("leaves its queue captured that many days before the seed ran, never after it", async () => {
    const stage = await staged();

    const seeded = await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      now: NOW,
      fixture: readFixture({
        destinations: [],
        templates: [],
        queue: [
          { text: "this morning", at: "09:30" },
          { text: "this evening", at: "18:00" },
          { text: "last week", daysAgo: 8, tags: ["errand"] },
        ],
      }),
    });

    const spread = seeded.queued.slice(2);
    expect(await Promise.all(spread.map((id) => createdAt(stage, id)))).toEqual(
      [
        "2026-12-23T09:30:00.000Z",
        "2026-12-23T15:00:00.000Z",
        "2026-12-15T12:00:00.000Z",
      ],
    );
  });

  it("keeps each capture as first made when seeded again on a later day", async () => {
    const stage = await staged();
    const options = {
      fetch: stage.fetch,
      password: PASSWORD,
      fixture: readFixture({
        destinations: [],
        templates: [],
        queue: [
          { text: "this evening", at: "18:00" },
          { text: "last week", daysAgo: 8 },
        ],
      }),
    };

    const first = await seed("http://stage.test", { ...options, now: NOW });
    const again = await seed("http://stage.test", {
      ...options,
      now: NOW + 86_400_000,
    });

    expect(again.queued).toEqual(first.queued);
    expect(
      await Promise.all(
        again.queued.slice(2).map((id) => createdAt(stage, id)),
      ),
    ).toEqual(["2026-12-23T15:00:00.000Z", "2026-12-15T12:00:00.000Z"]);
  });

  it("fires a template's capture on the day it says, and keeps the seed's own fixed times", async () => {
    const stage = await staged();
    const fixture = fixtureFor(stage);

    const seeded = await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      now: NOW,
      fixture: {
        ...fixture,
        templates: fixture.templates.map((each, at) =>
          at === 0 ? { ...each, daysAgo: 40 } : each,
        ),
      },
    });
    await stage.host.deliver();

    const [first, second] = seeded.routed;
    expect(await createdAt(stage, first?.item ?? "")).toBe(
      "2026-11-13T12:00:00.000Z",
    );
    expect(await createdAt(stage, second?.item ?? "")).toMatch(/^2026-08-01/);
    expect(await createdAt(stage, seeded.queued[0] ?? "")).toMatch(
      /^2026-08-01/,
    );
    expect(readdirSync(join(stage.host.vaultRoot, "seeded"))).toHaveLength(1);
  });

  it("links only the captures that ask, and draws a picture for one that asks for it", async () => {
    const stage = await staged();

    const seeded = await seed("http://stage.test", {
      fetch: stage.fetch,
      password: PASSWORD,
      now: NOW,
      fixture: readFixture({
        links: "http://pages.test/",
        destinations: [],
        templates: [],
        queue: [
          { text: "plain" },
          { text: "linked", link: true },
          { text: "the view", picture: { width: 640, height: 480 } },
        ],
      }),
    });

    const [first, second, plain, linked, view] = await Promise.all(
      seeded.queued.map(async (id) => {
        const read = await stage.fetch(`http://stage.test/v1/items/${id}`, {
          headers: { cookie: await signedIn(stage) },
        });
        return (await read.json()) as {
          payload: { content: { text: string }; assets: { asset: string }[] };
        };
      }),
    );
    expect(first?.payload.content.text).toMatch(/ http:\/\/pages\.test\/1$/);
    expect(second?.payload.content.text).not.toContain("http://");
    expect(plain?.payload.content.text).toBe("plain");
    expect(linked?.payload.content.text).toMatch(
      /^linked http:\/\/pages\.test\/\d+$/,
    );

    const asset = view?.payload.assets[0]?.asset ?? "";
    const bytes = new Uint8Array(
      await (
        await stage.fetch(`http://stage.test/v1/assets/${asset}/content`, {
          headers: { cookie: await signedIn(stage) },
        })
      ).arrayBuffer(),
    );
    const header = new DataView(bytes.buffer, 16, 8);
    expect([header.getUint32(0), header.getUint32(4)]).toEqual([640, 480]);
  });

  it("reads when a template's and a note's captures were made", () => {
    const read = readFixture({
      destinations: [{ name: "Vault", kind: "filesystem", settings: {} }],
      templates: [
        {
          name: "To the vault",
          destination: "Vault",
          capability: "create",
          arguments: {},
          triggerTag: "route/vault",
          daysAgo: 40,
          at: "07:15",
          link: true,
        },
      ],
      notes: [
        {
          destination: "Vault",
          capability: "create",
          arguments: {},
          text: "x",
          daysAgo: 3,
          at: "21:00",
        },
      ],
    });

    expect(read.templates[0]).toMatchObject({
      daysAgo: 40,
      at: "07:15",
      link: true,
    });
    expect(read.notes?.[0]).toMatchObject({ daysAgo: 3, at: "21:00" });
  });

  it("reads the stage's fixture", () => {
    const stage = readFixture(
      JSON.parse(
        readFileSync(
          new URL("../../../.claude/stage/fixtures.json", import.meta.url),
          "utf8",
        ),
      ),
    );
    expect(stage.queue?.length).toBeGreaterThan(0);
  });

  const template = {
    name: "To the vault",
    destination: "Vault",
    capability: "create",
    arguments: {},
    triggerTag: "route/vault",
  };
  const note = {
    destination: "Vault",
    capability: "create",
    arguments: {},
    text: "x",
  };

  it.each<[string, Partial<Fixture>, RegExp]>([
    [
      "templates",
      { templates: Array.from({ length: 23 }, () => template) },
      /at most 22 templates/,
    ],
    [
      "notes",
      { notes: Array.from({ length: 71 }, () => note) },
      /at most 70 notes/,
    ],
  ])(
    "refuses a fixture with more %s than it has ids for",
    async (_, more, refused) => {
      const stage = await staged();

      await expect(
        seed("http://stage.test", {
          fetch: stage.fetch,
          password: PASSWORD,
          fixture: { destinations: [], templates: [], ...more },
        }),
      ).rejects.toThrow(refused);
    },
  );

  it("refuses an offset alongside a fixture", async () => {
    const stage = await staged();

    await expect(
      seed("http://stage.test", {
        fetch: stage.fetch,
        password: PASSWORD,
        offset: 95,
        fixture: { destinations: [], templates: [] },
      }),
    ).rejects.toThrow(/offset and a fixture/);
  });

  it.each([
    [{ link: "yes" }, /link/],
    [{ picture: { width: 0, height: 10 } }, /picture\.width/],
    [{ picture: { width: 10, height: 5000 } }, /picture\.height/],
    [{ daysAgo: -1 }, /daysAgo/],
    [{ daysAgo: 1.5 }, /daysAgo/],
    [{ at: "25:00" }, /HH:MM/],
    [{ tags: "errand" }, /tags/],
  ])("refuses a queue capture saying %o", (said, refused) => {
    expect(() =>
      readFixture({
        destinations: [],
        templates: [],
        queue: [{ text: "x", ...said }],
      }),
    ).toThrow(refused);
  });
});

async function cookie(stage: Stage): Promise<string> {
  const response = await stage.fetch("http://stage.test/v1/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "admin", password: PASSWORD }),
  });
  return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}
