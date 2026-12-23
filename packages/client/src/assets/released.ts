import type { AssetId } from "#api/types";
import type { Operation, PendingOperation } from "#outbox/operations";
import { namedBy } from "#outbox/registry";

/**
 * What leaves with an operation: the assets it names that nothing still queued
 * names too. A capture and the edit of it hold the same bytes, and whichever
 * lands first would otherwise strand the other.
 */
export function releasedBy(
  operation: Operation,
  queued: readonly PendingOperation[],
): readonly AssetId[] {
  const claimed = new Set(queued.flatMap((held) => namedBy(held.operation)));
  return namedBy(operation).filter((asset) => !claimed.has(asset));
}
