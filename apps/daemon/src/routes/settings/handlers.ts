import type { JsonValue, Pool, PoolSettingName } from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import { POOL_SETTING_STATUS } from "./statuses";
import { updatePoolSettingsRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import type { poolSettingsRoute, updatePoolSettingsRoute } from "./routes";
import type { Answer } from "../shared/sending";

/** A read of pool state: it answers at once and cannot fail. */
export function poolSettingsHandler(
  pool: Pool,
): Answer<typeof poolSettingsRoute> {
  return async (_, { send }) =>
    send(200, { values: await pool.settings.list() });
}

export function updatePoolSettingsHandler(
  pool: Pool,
): Answer<typeof updatePoolSettingsRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, updatePoolSettingsRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const [[name, value]] = Object.entries(body.value) as [[string, unknown]];
    const result = await pool.settings.change(
      name as PoolSettingName,
      value as JsonValue,
    );
    if (result.kind === "refused") {
      return send(
        statusIn(POOL_SETTING_STATUS, result.refusal),
        errorBody(result.refusal),
      );
    }

    return send(200, { values: await pool.settings.list() });
  };
}
