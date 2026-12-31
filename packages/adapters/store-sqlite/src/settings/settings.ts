import type { PoolReads, PoolSettingRecord } from "@notemap/core";

import type { PoolSettingRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import type { PoolWrites, Writing } from "../writing";

import { poolSettingParams, toPoolSettingRecord } from "./mapping";

const POOL_SETTING_COLUMNS = `name, value, changed_at`;

export function settingReads(db: Statements): Pick<PoolReads, "poolSettings"> {
  return {
    poolSettings: async () =>
      db
        .query<PoolSettingRow, []>(
          `SELECT ${POOL_SETTING_COLUMNS} FROM pool_settings ORDER BY name`,
        )
        .all()
        .map(toPoolSettingRecord),
  };
}

export function settingWrites(
  writing: Writing,
): Pick<PoolWrites, "setPoolSetting"> {
  return {
    setPoolSetting: async (record: PoolSettingRecord) => {
      writing.db
        .query<never, [string, string, number]>(
          `INSERT INTO pool_settings (${POOL_SETTING_COLUMNS}) VALUES (?, ?, ?)
           ON CONFLICT (name) DO UPDATE SET value = excluded.value, changed_at = excluded.changed_at`,
        )
        .run(...poolSettingParams(record));
    },
  };
}
