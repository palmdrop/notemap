import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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
  it("runs nothing against one already at 37, and keeps what it holds", async () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    migrate(raw, [], "pool", BASELINE);
    raw.exec(
      `INSERT INTO items (id, source_id, source_item_id, payload_type,
         payload_content, payload_metadata, created_at, modified_at)
       VALUES ('kept', 'web', 'kept', 'note', '{"text":"kept"}', '{}', 1, 1)`,
    );
    raw.close();

    const pool = createSqlitePoolStore({ file, synchronous: "off" });
    const kept = await pool.item("kept" as ItemId);
    await pool.close();

    expect(kept?.payload.content).toEqual({ text: "kept" });
    expect(describedAt(file)).toBe(AT_37);
  });

  it("refuses one older than the baseline, naming the release to upgrade through", () => {
    const file = poolFile();
    const raw = new DatabaseSync(file);
    raw.exec("PRAGMA user_version = 36");
    raw.close();

    expect(() => createSqlitePoolStore({ file, synchronous: "off" })).toThrow(
      "pool is at schema version 36, older than this build upgrades from: upgrade through notemap v0.20.x first, which takes it to 37",
    );
  });
});
