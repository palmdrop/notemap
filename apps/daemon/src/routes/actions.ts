import {
  ACTION_KINDS,
  type ActionKind,
  type BatchId,
  type ItemId,
  type Pool,
} from "@notemap/core";

import { pageUrl } from "../utils/positions";
import { readPageQuery } from "../utils/query";
import type { actionsRoute } from "./shared/routes";
import type { Answer } from "./shared/sending";

export function actionsHandler(pool: Pool): Answer<typeof actionsRoute> {
  return async (context, { send, refuse }) => {
    const url = new URL(context.req.url);
    const query = readPageQuery(url);
    if (!query.ok) return refuse(query.refusal);

    // Not checked against the pool: the log outlives the material, so an id no
    // item has is a filter that matches nothing rather than a mistake.
    const item = url.searchParams.get("item") ?? undefined;
    const batch = url.searchParams.get("batch") ?? undefined;

    const rawKind = url.searchParams.get("kind");
    const kinds = rawKind === null ? [] : rawKind.split(",");
    const unknown = kinds.find(
      (kind) => !(ACTION_KINDS as readonly string[]).includes(kind),
    );
    if (unknown !== undefined) {
      return refuse({
        kind: "bad-kind",
        value: unknown,
        allowed: ACTION_KINDS,
      });
    }

    const page = {
      order: query.order,
      limit: query.limit,
      ...(query.after === undefined ? {} : { after: query.after }),
    };
    const slice = await pool.actions.read(
      {
        ...(item === undefined ? {} : { item: item as ItemId }),
        ...(batch === undefined ? {} : { batch: batch as BatchId }),
        ...(kinds.length === 0 ? {} : { kinds: kinds as ActionKind[] }),
      },
      page,
    );

    return send(200, {
      values: slice.values,
      ...(slice.next === undefined
        ? {}
        : {
            next: pageUrl(
              "/v1/actions",
              {
                order: query.order,
                limit: String(query.limit),
                ...(item === undefined ? {} : { item }),
                ...(batch === undefined ? {} : { batch }),
                ...(rawKind === null ? {} : { kind: rawKind }),
              },
              slice.next,
            ),
          }),
    });
  };
}
