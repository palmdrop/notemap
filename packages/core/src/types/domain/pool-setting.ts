import type { PoolSettingName, Timestamp } from "./ids";

/** Each command given another key than its default, by id. `null` is no key at all. */
export type ChosenKeys = Readonly<Record<string, string | null>>;

/** What a change to a `keys` setting says: one command, and its key or its default back. */
export type KeyChange =
  | { readonly command: string; readonly key: string | null }
  | { readonly command: string; readonly reset: true };

/** A pool setting's name, type and default, as the running code declares it. */
export type PoolSettingDescriptor = {
  readonly name: PoolSettingName;
} & (
  | { readonly type: "boolean"; readonly default: boolean }
  | { readonly type: "keys"; readonly default: ChosenKeys }
);

export type PoolSettingValue = PoolSettingDescriptor["default"];

/** What a read answers for one known pool setting: the effective value, unset or not. */
export type PoolSetting = {
  readonly name: PoolSettingName;
  readonly value: PoolSettingValue;
};

/** What the store holds: only a setting someone has changed, and when. */
export type PoolSettingRecord = {
  readonly name: PoolSettingName;
  readonly value: PoolSettingValue;
  readonly changedAt: Timestamp;
};
