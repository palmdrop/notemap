import type { CaptureRefusal } from "@notemap/core";

import { statusIn } from "../shared/statuses";

/** `409` is a conflict with what the pool holds; `422` is anything else it declined. */
export const CAPTURE_STATUS = {
  "capture-id-conflict": 409,
  "source-item-changed": 409,
  "source-item-diverged": 409,
  "continues-not-head": 409,
  "unknown-payload-type": 422,
  "payload-invalid": 422,
  "unknown-asset": 422,
} as const satisfies Record<CaptureRefusal["kind"], number>;

export function captureStatus<R extends CaptureRefusal>(
  refusal: R,
): (typeof CAPTURE_STATUS)[R["kind"]] {
  return statusIn(CAPTURE_STATUS, refusal);
}
