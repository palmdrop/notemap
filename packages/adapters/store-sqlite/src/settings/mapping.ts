import type { PoolSettingName, PoolSettingRecord } from "@notemap/core";

import type { PoolSettingRow } from "#schema/rows";
import { toMillis, toTimestamp } from "#sql/values";

export function toPoolSettingRecord(row: PoolSettingRow): PoolSettingRecord {
  return {
    name: row.name as PoolSettingName,
    value: row.value === 1,
    changedAt: toTimestamp(row.changed_at),
  };
}

/** The bound parameters for writing a pool setting, in the order the statement declares. */
export function poolSettingParams(
  record: PoolSettingRecord,
): [string, 0 | 1, number] {
  return [record.name, record.value ? 1 : 0, toMillis(record.changedAt)];
}
