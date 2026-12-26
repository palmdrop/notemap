import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { SINCE_STATUS } from "../shared/statuses";
import { countsSchema } from "../../schemas/counts";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const countsRoute = createRoute({
  method: "get",
  path: "/v1/counts",
  security: SIGNED_IN,
  summary: "Count what the pool holds",
  description:
    "How much the pool holds, counted rather than paged, so a client can say it on every surface without reading a surface to its end. `queue` is every item `GET /v1/queue` would answer. With `since`, `captured` is every item captured at or after it: a client asks from its own midnight to say what was captured today.",
  request: {
    query: z.object({
      since: z
        .string()
        .optional()
        .openapi({
          param: { name: "since", in: "query" },
          description:
            "An ISO 8601 instant. Anything that is not one is refused with `422 bad-since`.",
          example: "2026-11-18T23:00:00.000Z",
        }),
    }),
  },
  responses: {
    200: {
      description: "The counts.",
      content: { [JSON_MEDIA_TYPE]: { schema: countsSchema } },
    },
    422: errorResponse("`since` is not an instant.", 422, SINCE_STATUS),
  },
});
