import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  startKarakeepServer,
  type KarakeepServer,
} from "@notemap/destination-karakeep/testing";
import { createAjvSchemaValidator } from "@notemap/schema-ajv";

import { createAccounts } from "../accounts";
import { createSqliteAuthStore } from "../auth/store";
import type { AuthStore } from "../auth/store/types";
import { ACCOUNT_SCHEMAS, systemClock } from "../ports";
import { daemon, envelope, post, send, type Daemon } from "../testing/fixture";

const open: Daemon[] = [];
const servers: KarakeepServer[] = [];
const stores: { store: AuthStore; directory: string }[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
  await Promise.all(servers.splice(0).map((it) => it.close()));
  for (const each of stores.splice(0)) {
    await each.store.close();
    rmSync(each.directory, { recursive: true, force: true });
  }
});

async function serving(server: KarakeepServer): Promise<Daemon> {
  const directory = mkdtempSync(join(tmpdir(), "notemap-karakeep-accounts-"));
  const store = createSqliteAuthStore({
    file: join(directory, "auth.db"),
    synchronous: "off",
  });
  stores.push({ store, directory });

  const accounts = await createAccounts({
    kinds: ACCOUNT_SCHEMAS,
    schemas: createAjvSchemaValidator(),
    clock: systemClock,
    store,
    config: [
      {
        kind: "karakeep",
        name: "home",
        secretEnv: "KARAKEEP_KEY",
        baseUrl: server.url,
      },
    ],
    env: { KARAKEEP_KEY: server.key },
  });

  const host = daemon(undefined, { accounts });
  open.push(host);
  return host;
}

describe("a Karakeep account", () => {
  it("is where a link routed into a list lands", async () => {
    const server = await startKarakeepServer();
    servers.push(server);
    server.holds([{ id: "reading", name: "Reading" }]);
    const host = await serving(server);

    const capture = envelope({ text: "https://example.com/a\n\nworth a read" });
    expect((await post(host.app, capture)).status).toBe(201);
    const item = capture.id;

    const created = await send(host.app, "/v1/destinations", {
      name: "Keep",
      kind: "karakeep",
      settings: { account: "home" },
    });
    const { id: destination } = (await created.json()) as { id: string };

    const routed = await send(host.app, `/v1/items/${item}/route`, {
      destination,
      capability: "create",
      arguments: { list: "reading" },
    });
    expect(await routed.json()).toMatchObject({ state: "pending" });
    expect(await host.deliver()).toBe(1);

    expect(server.bookmarks()).toEqual([
      expect.objectContaining({
        url: "https://example.com/a",
        note: "worth a read",
        lists: ["reading"],
      }),
    ]);
  });

  /** Self-hosted, so an account that does not say where is refused at startup. */
  it("must name its address", async () => {
    const directory = mkdtempSync(join(tmpdir(), "notemap-karakeep-accounts-"));
    const store = createSqliteAuthStore({
      file: join(directory, "auth.db"),
      synchronous: "off",
    });
    stores.push({ store, directory });

    await expect(
      createAccounts({
        kinds: ACCOUNT_SCHEMAS,
        schemas: createAjvSchemaValidator(),
        clock: systemClock,
        store,
        config: [{ kind: "karakeep", name: "home", secretEnv: "KEY" }],
        env: { KEY: "k" },
      }),
    ).rejects.toThrow(/baseUrl/);
  });
});
