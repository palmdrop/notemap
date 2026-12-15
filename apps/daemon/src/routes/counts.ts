import type { Context } from "hono";

import type { Pool } from "@notemap/core";

import { instant, toTimestamp } from "../schemas/timestamp";
import { json, refuse } from "../utils/responses";

export function countsHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const since = context.req.query("since");
    if (since === undefined) return json(await pool.views.counts(), 200);

    if (!instant.safeParse(since).success) {
      return refuse({ kind: "bad-since", since });
    }
    return json(await pool.views.counts(toTimestamp(since)), 200);
  };
}
