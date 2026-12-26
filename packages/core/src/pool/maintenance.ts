import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { ActionId, AssetId, Timestamp } from "#types/domain/ids";
import type { ReclaimOutcome } from "#types/domain/storage";

export interface MaintenanceApi {
  sweepUnreferencedAssets(): Promise<readonly AssetId[]>;
  /** Answers what it took; stopped, what it had taken by then. */
  reclaimUnnamedBlobs(signal?: AbortSignal): Promise<ReclaimOutcome>;
}

/**
 * How many assets one run takes. The store holds a write lock for the length of
 * a transaction, so a large backlog is given up over several runs rather than
 * stalling every write for one.
 */
const PER_RUN = 500;

/**
 * The list is read inside the transaction that deletes it. Read outside, a
 * capture arriving in between would make the delete fail against the foreign
 * key and take the whole run with it.
 */
async function sweepUnreferencedAssets(
  config: PoolConfig,
  ports: PoolPorts,
): Promise<readonly AssetId[]> {
  const at = ports.clock.now();

  return ports.store.transaction(async (tx) => {
    const assets = await tx.unreferencedAssets(
      graceBefore(config, at),
      PER_RUN,
    );
    if (assets.length === 0) return assets;

    await tx.deleteAssets(assets);

    // One entry per run, not per asset: a large sweep must not bury the log it
    // shares with captures.
    await tx.appendAction({
      id: ports.ids.next<ActionId>(),
      kind: "assets-released",
      by: { kind: "notemap" },
      at,
      detail: { assets: [...assets] },
    });

    return assets;
  });
}

/**
 * Whether a blob has gone unput long enough for a reclaim to take it. The one
 * reading of the grace window: what `storage.measure` calls reclaimable and
 * what a reclaim takes have to be the same blobs, and two implementations of
 * this is how they come to disagree.
 */
export function pastGrace(
  config: PoolConfig,
  now: Timestamp,
): (at: Timestamp | undefined) => boolean {
  const olderThan = Date.parse(graceBefore(config, now));
  return (at) => at !== undefined && Date.parse(at) <= olderThan;
}

/**
 * A blob that is named, or was put within the grace window, is passed over
 * without the write lock; the rest are asked again under it, each in a
 * transaction of its own, so the lock is held for one `unlink` at a time.
 * Nothing can name a blob between that question and the delete, and whatever
 * names it afterwards finds it gone under the same lock. Answers what it took,
 * stopped or not.
 */
export async function reclaimUnnamedBlobs(
  config: PoolConfig,
  ports: PoolPorts,
  signal?: AbortSignal,
): Promise<ReclaimOutcome> {
  const old = pastGrace(config, ports.clock.now());
  let blobs = 0;
  let bytes = 0;

  for await (const blob of ports.blobs.list()) {
    if (signal?.aborted === true) return { blobs, bytes };
    if (!old(blob.at) || (await ports.store.blobNamed(blob.hash))) continue;

    const took = await ports.store.transaction(async (tx) => {
      if (await tx.blobNamed(blob.hash)) return false;
      if (!old(await ports.blobs.lastPut(blob.hash))) return false;
      await ports.blobs.delete(blob.hash);
      return true;
    });
    if (took) {
      blobs += 1;
      bytes += blob.bytes;
    }
  }

  return { blobs, bytes };
}

function graceBefore(config: PoolConfig, at: Timestamp): Timestamp {
  return new Date(
    Date.parse(at) - config.sweep.grace,
  ).toISOString() as Timestamp;
}

// Stryker disable all: one-line delegates, left out as createPool is
export function maintenanceApi(
  config: PoolConfig,
  ports: PoolPorts,
): MaintenanceApi {
  return {
    sweepUnreferencedAssets: () => sweepUnreferencedAssets(config, ports),
    reclaimUnnamedBlobs: (signal) => reclaimUnnamedBlobs(config, ports, signal),
  };
}
// Stryker restore all
