import { afterEach, describe, expect, it } from "vitest";

import { createSqlitePoolStore, type SqlitePoolStore } from "./pool-store";
import { store } from "./testing/fixture";

const opened: SqlitePoolStore[] = [];

afterEach(async () => {
  await Promise.all(opened.splice(0).map((pool) => pool.close()));
});

function reopened(file: string): SqlitePoolStore {
  const pool = createSqlitePoolStore({ file, synchronous: "off" });
  opened.push(pool);
  return pool;
}

describe("the pool says which pool it is", () => {
  it("answers the same identity for the life of one pool", async () => {
    const pooled = store();
    try {
      const first = await pooled.pool.identity();

      expect(await pooled.pool.identity()).toBe(first);
      expect(first).not.toBe("");
    } finally {
      await pooled.cleanup();
    }
  });

  it("keeps that identity across a reopen", async () => {
    const pooled = store();
    const minted = await pooled.pool.identity();
    await pooled.pool.close();

    try {
      expect(await reopened(pooled.file).identity()).toBe(minted);
    } finally {
      await pooled.cleanup();
    }
  });

  it("gives two pools two identities", async () => {
    const one = store();
    const other = store();
    try {
      expect(await one.pool.identity()).not.toBe(await other.pool.identity());
    } finally {
      await one.cleanup();
      await other.cleanup();
    }
  });
});
