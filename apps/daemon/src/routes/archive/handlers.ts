import type { ItemId, Pool } from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import { ARCHIVE_STATUS } from "./statuses";
import { archiveRequestSchema, unarchiveRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import type { archiveRoute, unarchiveRoute } from "./routes";
import type { Answer } from "../shared/sending";

export function archiveHandler(pool: Pool): Answer<typeof archiveRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, archiveRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    const result = await pool.items.archive(id as ItemId, body.value.reason);

    return result.kind === "refused"
      ? send(
          statusIn(ARCHIVE_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

export function unarchiveHandler(pool: Pool): Answer<typeof unarchiveRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, unarchiveRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    const result = await pool.items.unarchive(id as ItemId);

    return result.kind === "refused"
      ? send(
          statusIn(ARCHIVE_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}
