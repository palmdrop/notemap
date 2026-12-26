import type { ItemId, Pool } from "@notemap/core";

import { MAX_ITEMS_READ } from "../constants";
import type { itemRoute, itemsRoute } from "./shared/routes";
import type { Answer } from "./shared/sending";

export function itemHandler(pool: Pool): Answer<typeof itemRoute> {
  return async (context, { send, refuse }) => {
    const id = context.req.param("id") ?? "";
    const item = await pool.items.get(id as ItemId);

    return item === undefined
      ? refuse({ kind: "no-such-item", item: id })
      : send(200, item);
  };
}

export function itemsHandler(pool: Pool): Answer<typeof itemsRoute> {
  return async (context, { send, refuse }) => {
    const ids = new Set(new URL(context.req.url).searchParams.getAll("id"));
    if (ids.size === 0) return refuse({ kind: "id-required" });
    if (ids.size > MAX_ITEMS_READ) {
      return refuse({
        kind: "limit-too-large",
        limit: ids.size,
        max: MAX_ITEMS_READ,
      });
    }

    const values = await pool.items.many([...ids] as ItemId[]);
    return send(200, { values });
  };
}
