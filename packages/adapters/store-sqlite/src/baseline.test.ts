import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import type { ItemId } from "@notemap/core";
import { migrate } from "@notemap/sqlite";
import { afterEach, describe, expect, it } from "vitest";

import { describe as described } from "../../../../scripts/describe-schema";
import { BASELINE } from "./migrations";
import { createSqlitePoolStore } from "./pool-store";

const AT_37 = readFileSync(
  new URL("testing/schema-v37.txt", import.meta.url),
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

function describedAt(file: string): string {
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    return described(database);
  } finally {
    database.close();
  }
}

describe("the baseline", () => {
  it("builds exactly the schema the 37 migrations before it built", () => {
    const database = new DatabaseSync(":memory:");

    migrate(database, [], "pool", BASELINE);

    expect(described(database)).toBe(AT_37);
  });
});

describe("opening a pool", () => {
  it("runs nothing against one already at 37, so its file is byte for byte what it was", async () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    // As the live pool stands: in WAL, its identity long since minted.
    raw.exec("PRAGMA journal_mode = WAL");
    migrate(raw, [], "pool", BASELINE);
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
    expect(describedAt(file)).toBe(AT_37);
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
