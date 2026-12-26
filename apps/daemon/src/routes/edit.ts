import type { ItemId, Pool } from "@notemap/core";

import { editStatus, errorBody } from "../errors/refusals";
import { toEditEnvelope } from "../schemas/envelope";
import { editEnvelopeSchema } from "../schemas/item";
import { readBody } from "../utils/body";
import type { editRoute } from "./definitions";
import type { Answer } from "./sending";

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
      ? send(editStatus(result.refusal), errorBody(result.refusal))
      : send(200, result.value);
  };
}
