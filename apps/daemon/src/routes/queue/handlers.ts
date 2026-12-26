import type { PageRequest, Pool } from "@notemap/core";

import { pageUrl } from "../../utils/positions";
import {
  filterParameters,
  readPageQuery,
  readSurfaceFilter,
} from "../../utils/query";
import type { archivedRoute, queueRoute } from "./routes";
import type { Answer } from "../shared/sending";

export type ItemView = Extract<keyof Pool["views"], "queue" | "archived">;

export function itemViewHandler(
  pool: Pool,
  view: ItemView,
): Answer<typeof queueRoute | typeof archivedRoute> {
  return async (context, { send, refuse }) => {
    const url = new URL(context.req.url);
    const query = readPageQuery(url, "oldest-first");
    if (!query.ok) return refuse(query.refusal);
    const filter = readSurfaceFilter(url);
    if (!filter.ok) return refuse(filter.refusal);

    const page: PageRequest = {
      limit: query.limit,
      order: query.order,
      ...(query.after === undefined ? {} : { after: query.after }),
    };
    const slice = await pool.views[view](page, filter.filter);

    return send(200, {
      values: slice.values,
      ...(slice.next === undefined
        ? {}
        : {
            next: pageUrl(
              `/v1/${view}`,
              {
                order: query.order,
                limit: String(query.limit),
                ...filterParameters(filter.filter),
              },
              slice.next,
            ),
          }),
    });
  };
}
