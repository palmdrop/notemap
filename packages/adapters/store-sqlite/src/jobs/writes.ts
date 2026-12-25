import type {
  Job,
  JobResolution,
  JobSubject,
  LeaseId,
  RoutingRecordId,
} from "@notemap/core";

import type { PoolWrites, Writing } from "#sql/context";

type JobWrites = Pick<
  PoolWrites,
  "enqueue" | "withdrawWork" | "deliveryUntried" | "leasedJob" | "resolveJob"
>;

export function jobWrites({ jobs }: Writing): JobWrites {
  return {
    enqueue: async (enqueued: readonly Job[]) => {
      jobs.enqueue(enqueued);
    },
    withdrawWork: async (subject: JobSubject) => jobs.withdrawWork(subject),
    deliveryUntried: async (record: RoutingRecordId) =>
      jobs.untried({ kind: "routing-record", record }),
    leasedJob: async (lease: LeaseId) => jobs.leasedJob(lease),
    resolveJob: async (lease: LeaseId, resolution: JobResolution) => {
      jobs.resolveJob(lease, resolution);
    },
  };
}
