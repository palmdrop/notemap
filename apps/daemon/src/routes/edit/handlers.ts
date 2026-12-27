import type { ItemId, Pool } from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import { EDIT_STATUS } from "./statuses";
import { toEditEnvelope } from "../shared/schemas/envelope";
import { editEnvelopeSchema } from "../shared/schemas/item";
import { readBody } from "../../utils/body";
import type { editRoute } from "./routes";
import type { Answer } from "../shared/sending";

export function editHandler(pool: Pool): Answer<typeof editRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, editEnvelopeSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";

    const result = await pool.items.edit(
      id as ItemId,
      toEditEnvelope(body.value),
      { kind: "person" },
    );

    return result.kind === "refused"
      ? send(statusIn(EDIT_STATUS, result.refusal), errorBody(result.refusal))
      : send(200, result.value);
  };
}
