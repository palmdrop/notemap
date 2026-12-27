import type { Pool } from "@notemap/core";

import { instant, toTimestamp } from "../schemas/timestamp";
import type { countsRoute } from "./definitions";
import type { Answer } from "./sending";

export function countsHandler(pool: Pool): Answer<typeof countsRoute> {
  return async (context, { send, refuse }) => {
    const since = context.req.query("since");
    if (since === undefined) return send(200, await pool.views.counts());

    if (!instant.safeParse(since).success) {
      return refuse({ kind: "bad-since", since });
    }
    return send(200, await pool.views.counts(toTimestamp(since)));
  };
}
