import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import type { ItemId } from "@notemap/core";
import { migrate } from "@notemap/sqlite";
import { afterEach, describe, expect, it } from "vitest";

import { describe as described } from "../../../../../scripts/describe-schema";
import { BASELINE, MIGRATIONS } from "#schema/migrations";
import { createSqlitePoolStore } from "../store";

const AT_37 = readFileSync(
  new URL("../testing/schema-v37.txt", import.meta.url),
  "utf8",
);

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function poolFile(): string {
  const directory = mkdtempSync(join(tmpdir(), "notemap-baseline-"));
  directories.push(directory);
  return join(directory, "pool.db");
}

/** The pool's file and any WAL beside it, since a write the close did not checkpoint stays there. */
function hashOf(file: string): string {
  const hash = createHash("sha256").update(readFileSync(file));
  if (existsSync(`${file}-wal`)) hash.update(readFileSync(`${file}-wal`));
  return hash.digest("hex");
}

describe("the baseline", () => {
  it("builds exactly the schema the 37 migrations before it built", () => {
    const database = new DatabaseSync(":memory:");

    migrate(database, [], "pool", BASELINE);

    expect(described(database)).toBe(AT_37);
  });
});

describe("opening a pool", () => {
  it("takes one at 37 to the latest, keeping every item and holding which are processed", async () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    // As the live pool stands: in WAL, its identity long since minted.
    raw.exec("PRAGMA journal_mode = WAL");
    migrate(raw, [], "pool", BASELINE);
    raw.exec(
      `INSERT INTO pool_identity (singleton, identity) VALUES (1, 'live')`,
    );
    const item = raw.prepare(
      `INSERT INTO items (id, source_id, source_item_id, payload_type,
         payload_content, payload_metadata, created_at, modified_at,
         archived_at, revision_of)
       VALUES (?, 'web', ?, 'note', '{"text":"Kept"}', '{}', 1, 1, ?, ?)`,
    );
    const record = raw.prepare(
      `INSERT INTO routing_records (id, item_id, target_kind, state, at, withdrawn_at)
       VALUES (?, ?, 'user', 'delivered', 2, ?)`,
    );
    item.run("queued", "queued", null, null);
    item.run("archived", "archived", 2, null);
    item.run("routed", "routed", null, null);
    record.run("standing", "routed", null);
    item.run("withdrawn", "withdrawn", null, null);
    record.run("taken-back", "withdrawn", 3);
    item.run("revised", "revised", null, null);
    item.run("revision", "revision", null, "revised");
    raw.close();

    const pool = createSqlitePoolStore({ file, synchronous: "off" });
    const kept = await pool.item("queued" as ItemId);
    const queue = await pool.queue({ limit: 50, order: "oldest-first" });
    await pool.close();

    const after = new DatabaseSync(file, { readOnly: true });
    const version = after.prepare("PRAGMA user_version").get();
    const processed = after
      .prepare(`SELECT id, processed FROM items ORDER BY id`)
      .all();
    after.close();

    expect(kept?.payload.content).toEqual({ text: "Kept" });
    expect(version).toEqual({ user_version: 37 + MIGRATIONS.length });
    expect(processed).toEqual([
      { id: "archived", processed: 1 },
      { id: "queued", processed: 0 },
      { id: "revised", processed: 1 },
      { id: "revision", processed: 0 },
      { id: "routed", processed: 1 },
      { id: "withdrawn", processed: 0 },
    ]);
    expect(queue.values.map((one) => one.id).sort()).toEqual([
      "queued",
      "revision",
      "withdrawn",
    ]);
  });

  it("takes one at 38 onward, building the indexes the tags in use are read through", async () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    raw.exec("PRAGMA journal_mode = WAL");
    migrate(raw, MIGRATIONS.slice(0, 1), "pool", BASELINE);
    raw.exec(
      `INSERT INTO pool_identity (singleton, identity) VALUES (1, 'live')`,
    );
    const item = raw.prepare(
      `INSERT INTO items (id, source_id, source_item_id, payload_type,
         payload_content, payload_metadata, created_at, modified_at, processed)
       VALUES (?, 'web', ?, 'note', '{}', '{}', 1, 1, ?)`,
    );
    const tag = raw.prepare(
      `INSERT INTO item_tags (item_id, name, by_kind, by_ref, added_at)
       VALUES (?, ?, 'person', NULL, 1)`,
    );
    item.run("queued", "queued", 0);
    item.run("archived", "archived", 1);
    tag.run("queued", "read");
    tag.run("archived", "read");
    tag.run("archived", "kept");
    raw.close();

    const pool = createSqlitePoolStore({ file, synchronous: "off" });
    const tags = await pool.tagsInUse({ by: "name" });
    await pool.close();

    const after = new DatabaseSync(file, { readOnly: true });
    const version = after.prepare("PRAGMA user_version").get();
    const columns = (index: string) =>
      (
        after.prepare(`PRAGMA index_info(${index})`).all() as {
          name: string;
        }[]
      ).map((column) => column.name);
    const indexed = {
      items: columns("items_tag_use"),
      tags: columns("item_tags_name"),
    };
    after.close();

    expect(version).toEqual({ user_version: 37 + MIGRATIONS.length });
    expect(indexed).toEqual({
      items: ["id", "processed", "revision_of"],
      tags: ["name", "item_id", "added_at"],
    });
    expect(tags).toEqual([
      { name: "kept", items: 1, unprocessed: 0 },
      { name: "read", items: 2, unprocessed: 1 },
    ]);
  });

  it("writes nothing to one already at the latest version, so its file is byte for byte what it was", async () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    raw.exec("PRAGMA journal_mode = WAL");
    migrate(raw, MIGRATIONS, "pool", BASELINE);
    raw.exec(
      `INSERT INTO pool_identity (singleton, identity) VALUES (1, 'live')`,
    );
    // Words left unfolded, which any backfill run on opening would fill in.
    raw.exec(
      `INSERT INTO items (id, source_id, source_item_id, payload_type,
         payload_content, payload_metadata, created_at, modified_at)
       VALUES ('kept', 'web', 'kept', 'note', '{"text":"Kept"}', '{}', 1, 1)`,
    );
    raw.close();
    const before = hashOf(file);

    const pool = createSqlitePoolStore({ file, synchronous: "off" });
    const kept = await pool.item("kept" as ItemId);
    await pool.close();

    expect(kept?.payload.content).toEqual({ text: "Kept" });
    expect(hashOf(file)).toBe(before);
  });

  it("refuses one older than the baseline, naming the release to upgrade through", () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    raw.exec("PRAGMA user_version = 36");
    raw.close();

    expect(() => createSqlitePoolStore({ file, synchronous: "off" })).toThrow(
      "pool is at schema version 36, older than this build upgrades from: upgrade through notemap v0.20.0 first, which takes it to 37",
    );
  });
});
