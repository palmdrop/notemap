import type {
  PoolSettingName,
  PoolSettingRecord,
  PoolSettingValue,
} from "@notemap/core";

import type { PoolSettingRow } from "#schema/rows";
import { toMillis, toTimestamp } from "#sql/values";

export function toPoolSettingRecord(row: PoolSettingRow): PoolSettingRecord {
  return {
    name: row.name as PoolSettingName,
    value: JSON.parse(row.value) as PoolSettingValue,
    changedAt: toTimestamp(row.changed_at),
  };
}

/** The bound parameters for writing a pool setting, in the order the statement declares. */
export function poolSettingParams(
  record: PoolSettingRecord,
): [string, string, number] {
  return [
    record.name,
    JSON.stringify(record.value),
    toMillis(record.changedAt),
  ];
}
