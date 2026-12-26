import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import {
  FEED_FILTER_STATUS,
  KEY_STATUS,
  PARAMETER_STATUS,
  SOURCE_FILTER_STATUS,
  TAG_FILTER_STATUS,
  WORDS_FILTER_STATUS,
} from "../shared/statuses";
import { itemSliceSchema } from "../shared/schemas/item";
import {
  errorResponse,
  pageQuery,
  sourceFilterQuery,
  tagFilterQuery,
  wordsFilterQuery,
} from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

const feedFilterQuery = z.object({
  by: z
    .string()
    .optional()
    .openapi({
      param: { name: "by", in: "query" },
      description:
        "`capture` (default) or `processed`: the instant the feed is ordered on, its capture time or when it was processed. The position is then that instant. Anything else is refused with `422 bad-by`.",
      example: "processed",
    }),
  state: z
    .array(z.string())
    .optional()
    .openapi({
      param: { name: "state", in: "query", style: "form", explode: true },
      description:
        "Repeated; `unprocessed`, `routed`, `archived` or `revised`, and an item is read where it is any one of them. Anything else is refused with `422 bad-state`.",
      example: ["routed", "archived"],
    }),
  destination: z
    .array(z.string())
    .optional()
    .openapi({
      param: { name: "destination", in: "query", style: "form", explode: true },
      description:
        "Repeated once per destination id; an item is read where a routing record, pending included, names any one of them, a Manual mark naming one among them. An empty one is refused with `422 bad-destination`.",
      example: ["0198f0c2-0000-7000-8000-000000000000"],
    }),
});

const feedQuery = pageQuery
  .extend(tagFilterQuery.shape)
  .extend(wordsFilterQuery.shape)
  .extend(sourceFilterQuery.shape)
  .extend(feedFilterQuery.shape);

export const feedRoute = createRoute({
  method: "get",
  path: "/v1/feed",
  security: SIGNED_IN,
  summary: "Read the feed",
  description:
    "Every item chronologically by capture time, or by when each was processed with `by=processed`, including archived items and the items revisions were made from, or only those the filter names: every `tag`, and any one of each `state`, `destination` and `source`. Follow `next` until it is absent; it carries the filter.",
  request: { query: feedQuery },
  responses: {
    200: {
      description: "A page of the feed.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSliceSchema } },
    },
    422: errorResponse(
      "A parameter was understood and refused.",
      422,
      PARAMETER_STATUS,
      TAG_FILTER_STATUS,
      WORDS_FILTER_STATUS,
      SOURCE_FILTER_STATUS,
      KEY_STATUS,
      FEED_FILTER_STATUS,
    ),
  },
});
