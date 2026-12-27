import type { ItemId, Pool, TagAgent, TagName } from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import { TAG_STATUS, UNTAG_STATUS } from "./statuses";
import { tagRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import { readPickKey } from "../../utils/query";
import type { tagRoute, tagsInUseRoute, untagRoute } from "./routes";
import type { Answer } from "../shared/sending";

const by: TagAgent = { kind: "person" };

export function tagHandler(pool: Pool): Answer<typeof tagRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, tagRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    // Only the tagging half can reach a destination, and so only it is given
    // the signal: untagging is store work and finishes.
    const result = await pool.items.tag(
      id as ItemId,
      body.value.tag as TagName,
      by,
      {
        signal: context.req.raw.signal,
        ...(body.value.arguments === undefined
          ? {}
          : { arguments: body.value.arguments }),
      },
    );

    return result.kind === "refused"
      ? send(statusIn(TAG_STATUS, result.refusal), errorBody(result.refusal))
      : send(200, result.value.item);
  };
}

export function untagHandler(pool: Pool): Answer<typeof untagRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, tagRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    const result = await pool.items.untag(
      id as ItemId,
      body.value.tag as TagName,
      by,
    );

    return result.kind === "refused"
      ? send(statusIn(UNTAG_STATUS, result.refusal), errorBody(result.refusal))
      : send(200, result.value.item);
  };
}

export function tagsInUseHandler(pool: Pool): Answer<typeof tagsInUseRoute> {
  return async (context, { send, refuse }) => {
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);
    return send(200, { values: await pool.tags.inUse(key.by) });
  };
}
