import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { sourcesInUseSchema } from "../../schemas/sources";
import { SIGNED_IN } from "../shared/security";

export const sourcesInUseRoute = createRoute({
  method: "get",
  path: "/v1/sources",
  security: SIGNED_IN,
  summary: "Read the sources the pool has captured from",
  description:
    "Every source an item in the pool came in through, most recently captured first, with how many items it captured and when the newest of them was captured. Not paginated and not narrowed. A source is discovered rather than declared, so this is derived from the items themselves and a source with no items left is not answered.",
  responses: {
    200: {
      description: "Every source the pool has an item from.",
      content: { [JSON_MEDIA_TYPE]: { schema: sourcesInUseSchema } },
    },
  },
});
