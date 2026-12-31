import type { PoolSettingRefusal } from "@notemap/core";

/** `404` is the name itself; `422` is what it was asked to hold. */
export const POOL_SETTING_STATUS = {
  "unknown-pool-setting": 404,
  "pool-setting-invalid": 422,
  "pool-setting-full": 422,
} as const satisfies Record<PoolSettingRefusal["kind"], number>;
