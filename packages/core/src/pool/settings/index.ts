import { change, list } from "./settings";
import type { PoolSettingRefusal } from "./settings";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { PoolSettingName } from "#types/domain/ids";
import type { JsonValue } from "#types/json";
import type { PoolSetting } from "#types/domain/pool-setting";
import type { Result } from "#types/result";

export { POOL_SETTINGS } from "./settings";
export type { PoolSettingRefusal } from "./settings";

export interface PoolSettingsApi {
  /** Every known pool setting, with its effective value — unset reads as its default. */
  list(): Promise<readonly PoolSetting[]>;
  /** One at a time, so two callers changing two settings never clobber each other. */
  change(
    name: PoolSettingName,
    value: JsonValue,
  ): Promise<Result<PoolSetting, PoolSettingRefusal>>;
}

export function settingsApi(
  config: PoolConfig,
  ports: PoolPorts,
): PoolSettingsApi {
  return {
    list: () => list(config, ports),
    change: (name, value) => change(config, ports, name, value),
  };
}
