import type { PoolSettingRefusal } from "@notemap/core";

import { statusIn } from "../shared/statuses";

/** `404` is the name itself; `422` is what it was asked to hold. */
export const POOL_SETTING_STATUS = {
  "unknown-pool-setting": 404,
  "pool-setting-invalid": 422,
} as const satisfies Record<PoolSettingRefusal["kind"], number>;

export function poolSettingStatus<R extends PoolSettingRefusal>(
  refusal: R,
): (typeof POOL_SETTING_STATUS)[R["kind"]] {
  return statusIn(POOL_SETTING_STATUS, refusal);
}
