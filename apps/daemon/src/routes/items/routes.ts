import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE, MAX_ITEMS_READ } from "../../constants";
import { ITEMS_READ_STATUS, SUBJECT_STATUS } from "../shared/statuses";
import { itemSchema, itemsSchema } from "../shared/schemas/item";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const itemsRoute = createRoute({
  method: "get",
  path: "/v1/items",
  security: SIGNED_IN,
  summary: "Read several items",
  description: `Each item named by \`id\`, as \`GET /v1/items/{id}\` answers it, in the order asked. An id named twice is answered once, and one the pool does not hold is left out rather than refused. At most ${MAX_ITEMS_READ} ids.`,
  request: {
    query: z.object({
      id: z
        .array(z.string())
        .optional()
        .openapi({
          param: { name: "id", in: "query", style: "form", explode: true },
          description: `Repeated once per item; 1–${MAX_ITEMS_READ}. None is refused with \`422 id-required\`, more with \`422 limit-too-large\`.`,
          example: ["0198f0c2-..."],
        }),
    }),
  },
  responses: {
    200: {
      description: "The items the pool holds, in the order asked.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemsSchema } },
    },
    422: errorResponse(
      "No id, or more than one read answers.",
      422,
      ITEMS_READ_STATUS,
    ),
  },
});

export const itemRoute = createRoute({
  method: "get",
  path: "/v1/items/{id}",
  security: SIGNED_IN,
  summary: "Read one item",
  request: {
    params: z.object({
      id: z.string().openapi({ param: { name: "id", in: "path" } }),
    }),
  },
  responses: {
    200: {
      description: "The item.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSchema } },
    },
    404: errorResponse("No item has that id.", 404, SUBJECT_STATUS),
  },
});
