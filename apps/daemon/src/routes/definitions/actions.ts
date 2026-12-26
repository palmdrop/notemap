import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { KIND_FILTER_STATUS, PARAMETER_STATUS } from "../shared/statuses";
import { actionSliceSchema } from "../../schemas/action";
import { errorResponse, pageQuery } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

const actionsQuery = pageQuery.extend({
  item: z
    .string()
    .optional()
    .openapi({
      param: { name: "item", in: "query" },
      description:
        "Narrows the read to one subject. Never validated: an id no item has answers an empty page, since the log outlives what it describes.",
      example: "0198f0c2-0000-7000-8000-000000000000",
    }),
  batch: z
    .string()
    .optional()
    .openapi({
      param: { name: "batch", in: "query" },
      description:
        "Narrows the read to the entries one batch wrote. Never validated: an id no batch wrote answers an empty page.",
      example: "0198f0c2-0000-7000-8000-000000000000",
    }),
  kind: z
    .string()
    .optional()
    .openapi({
      param: { name: "kind", in: "query" },
      description:
        "Narrows the read to entries of these kinds, comma-separated. One that is not a kind is refused with `422 bad-kind`.",
      example: "routed,delivery-failed",
    }),
});

export const actionsRoute = createRoute({
  method: "get",
  path: "/v1/actions",
  security: SIGNED_IN,
  summary: "Read the action log",
  description:
    "Every action that changed state, newest first by default. Narrow it to one subject with `item`; the log outlives the material, so a purged item's entries are still answered.",
  request: { query: actionsQuery },
  responses: {
    200: {
      description: "A page of the log.",
      content: { [JSON_MEDIA_TYPE]: { schema: actionSliceSchema } },
    },
    422: errorResponse(
      "A parameter was understood and refused.",
      422,
      PARAMETER_STATUS,
      KIND_FILTER_STATUS,
    ),
  },
});
