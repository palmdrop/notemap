import type { PoolPorts, PoolTx } from "#types/api/ports";
import type { JobId, Timestamp } from "#types/domain/ids";
import type { RoutingRecord } from "#types/domain/routing";

/** The record, and the delivery job that carries it out once `until` has passed. */
export async function reserve(
  ports: PoolPorts,
  tx: PoolTx,
  record: RoutingRecord,
  until: Timestamp,
): Promise<void> {
  await tx.insertRoutingRecord(record);
  await tx.enqueue([
    {
      id: ports.ids.next<JobId>(),
      kind: "delivery",
      subject: { kind: "routing-record", record: record.id },
      attempt: 0,
      enqueuedAt: record.at,
      notBefore: until,
    },
  ]);
}
