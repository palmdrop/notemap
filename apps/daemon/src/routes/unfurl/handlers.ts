import type { Pool } from "@notemap/core";

import { errorBody } from "../shared/statuses";
import { unfurlStatus } from "./statuses";
import type { Unfurler } from "../../unfurl";
import type { unfurlRoute } from "./routes";
import type { Answer } from "../shared/sending";

const SETTING = "unfurl";

export function unfurlHandler(
  pool: Pool,
  unfurler: Unfurler,
): Answer<typeof unfurlRoute> {
  return async (context, { send }) => {
    const settings = await pool.settings.list();
    const on = settings.find((each) => each.name === SETTING)?.value === true;
    if (!on) {
      const refusal = { kind: "unfurl-off", setting: SETTING } as const;
      return send(unfurlStatus(refusal), errorBody(refusal));
    }

    const url = new URL(context.req.url).searchParams.get("url") ?? "";
    const result = await unfurler.unfurl(url);
    if (!result.ok) {
      return send(unfurlStatus(result.refusal), errorBody(result.refusal));
    }
    return send(200, result.value);
  };
}
