import { describe, expect, it } from "vitest";

import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { BlobHash, Timestamp } from "#types/domain/ids";

import { reclaimUnnamedBlobs } from "./maintenance";

const NOW = "2026-10-09T12:00:00.000Z" as Timestamp;
const DAY = 86_400_000;
const config = { sweep: { grace: DAY } } as unknown as PoolConfig;

function ago(ms: number): Timestamp {
  return new Date(Date.parse(NOW) - ms).toISOString() as Timestamp;
}

/** Every blob in these tests is the same size, so a sum says how many went. */
const BYTES = 10;

/**
 * `named` and `held` are read when asked, so a test can name or put a blob
 * again mid-walk; `onList` runs as each blob is listed, before anything is asked.
 */
function reclaiming(
  held: Record<string, Timestamp>,
  named: Set<string>,
  onList?: (hash: string, kept: Map<string, Timestamp>) => void,
  committed: Set<string> = named,
) {
  const kept = new Map(Object.entries(held));
  let locked = false;
  let transactions = 0;
  const wired = {
    clock: { now: () => NOW },
    store: {
      blobNamed: (blob: BlobHash) => Promise.resolve(committed.has(blob)),
      transaction: async <T>(work: (tx: unknown) => Promise<T>) => {
        if (locked) throw new Error("transactions overlapped");
        locked = true;
        transactions += 1;
        try {
          return await work({
            blobNamed: (blob: BlobHash) => Promise.resolve(named.has(blob)),
          });
        } finally {
          locked = false;
        }
      },
    },
    blobs: {
      list: async function* () {
        for (const [hash, at] of [...kept]) {
          onList?.(hash, kept);
          yield { hash: hash as BlobHash, bytes: BYTES, at };
        }
      },
      lastPut: (blob: BlobHash) => Promise.resolve(kept.get(blob)),
      delete: (blob: BlobHash) => {
        if (!locked) throw new Error("deleted outside a transaction");
        kept.delete(blob);
        return Promise.resolve();
      },
    },
  } as unknown as PoolPorts;
  return { wired, kept, transactions: () => transactions };
}

describe("reclaiming blobs nothing names", () => {
  it("takes an unnamed blob past the grace window, and keeps one within it", async () => {
    const { wired, kept } = reclaiming(
      { old: ago(DAY + 1), fresh: ago(DAY - 1) },
      new Set(),
    );

    expect(await reclaimUnnamedBlobs(config, wired)).toEqual({
      blobs: 1,
      bytes: BYTES,
    });
    expect([...kept.keys()]).toEqual(["fresh"]);
  });

  it("keeps an old blob something names, without taking the write lock", async () => {
    const { wired, kept, transactions } = reclaiming(
      { old: ago(2 * DAY) },
      new Set(["old"]),
    );

    expect(await reclaimUnnamedBlobs(config, wired)).toEqual({
      blobs: 0,
      bytes: 0,
    });
    expect([...kept.keys()]).toEqual(["old"]);
    expect(transactions()).toBe(0);
  });

  it("asks the blob's age again under the lock, so one put after it was listed is kept", async () => {
    const { wired, kept } = reclaiming(
      { old: ago(2 * DAY) },
      new Set(),
      (hash, held) => held.set(hash, NOW),
    );

    expect(await reclaimUnnamedBlobs(config, wired)).toEqual({
      blobs: 0,
      bytes: 0,
    });
    expect([...kept.keys()]).toEqual(["old"]);
  });

  it("asks again under the lock, so a blob named after the unlocked read is kept", async () => {
    const { wired, kept, transactions } = reclaiming(
      { old: ago(2 * DAY) },
      new Set(["old"]),
      undefined,
      new Set(),
    );

    expect(await reclaimUnnamedBlobs(config, wired)).toEqual({
      blobs: 0,
      bytes: 0,
    });
    expect([...kept.keys()]).toEqual(["old"]);
    expect(transactions()).toBe(1);
  });

  it("stops where it stands when told to", async () => {
    const stopping = new AbortController();
    const { wired, kept } = reclaiming(
      { a: ago(2 * DAY), b: ago(2 * DAY) },
      new Set(),
      () => stopping.abort(),
    );

    expect(await reclaimUnnamedBlobs(config, wired, stopping.signal)).toEqual({
      blobs: 0,
      bytes: 0,
    });
    expect(kept.size).toBe(2);
  });
});
