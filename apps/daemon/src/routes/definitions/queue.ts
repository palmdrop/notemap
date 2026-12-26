import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import {
  PARAMETER_STATUS,
  SOURCE_FILTER_STATUS,
  TAG_FILTER_STATUS,
  UNSUPPORTED_PARAMETER_STATUS,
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

const itemViewQuery = pageQuery.extend({
  order: z
    .string()
    .optional()
    .openapi({
      param: { name: "order", in: "query" },
      description: "`oldest-first` (default) or `newest-first`.",
      example: "oldest-first",
    }),
  ...tagFilterQuery.shape,
  ...wordsFilterQuery.shape,
  ...sourceFilterQuery.shape,
});

export const queueRoute = createRoute({
  method: "get",
  path: "/v1/queue",
  security: SIGNED_IN,
  summary: "Read the queue",
  description:
    "Every item that is unprocessed — unarchived, unrouted, and nothing revised from it — oldest first by default. Paginated by a **capture-time** position, the feed's own: the queue, the feed and the archive are one ordering read three ways. `tag` reads only the unprocessed items carrying every tag named, `source` those captured through any one named. `by`, `state` and `destination` are the feed's, refused here with `422 unsupported-parameter`.",
  request: { query: itemViewQuery },
  responses: {
    200: {
      description: "A page of the queue.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSliceSchema } },
    },
    422: errorResponse(
      "A parameter was understood and refused.",
      422,
      PARAMETER_STATUS,
      TAG_FILTER_STATUS,
      WORDS_FILTER_STATUS,
      SOURCE_FILTER_STATUS,
      UNSUPPORTED_PARAMETER_STATUS,
    ),
  },
});

export const archivedRoute = createRoute({
  method: "get",
  path: "/v1/archived",
  security: SIGNED_IN,
  summary: "Read the archive",
  description:
    "Every archived item, on the queue's key and default, and its filters. Archiving hides an item from the queue; it stays in the feed and stays processable.",
  request: { query: itemViewQuery },
  responses: {
    200: {
      description: "A page of the archive.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSliceSchema } },
    },
    422: errorResponse(
      "A parameter was understood and refused.",
      422,
      PARAMETER_STATUS,
      TAG_FILTER_STATUS,
      WORDS_FILTER_STATUS,
      SOURCE_FILTER_STATUS,
      UNSUPPORTED_PARAMETER_STATUS,
    ),
  },
});
