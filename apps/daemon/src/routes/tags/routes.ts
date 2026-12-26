import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS } from "../shared/statuses";
import { TAG_STATUS, UNTAG_STATUS } from "./statuses";
import { itemSchema } from "../shared/schemas/item";
import { tagRequestSchema, tagsInUseSchema } from "./schemas";
import {
  badPickKey,
  errorResponse,
  itemId,
  pickQuery,
} from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const tagsInUseRoute = createRoute({
  method: "get",
  path: "/v1/tags",
  security: SIGNED_IN,
  summary: "Read the tags the pool carries",
  description:
    "Every tag in use, by frecency unless read by name, so a client completing one holds the whole set and matches it itself. A use is the tag applied to an item, by anyone, at the moment it was applied. Not paginated. Every item carrying a tag is counted in `items`, archived and revised alike, and the unprocessed ones among them again in `unprocessed`.",
  request: { query: pickQuery },
  responses: {
    200: {
      description: "Every tag the pool carries.",
      content: { [JSON_MEDIA_TYPE]: { schema: tagsInUseSchema } },
    },
    422: badPickKey,
  },
});

export const tagRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/tag",
  security: SIGNED_IN,
  summary: "Tag an item",
  description:
    "Adds one tag. Classification does not move an item, so a tagged item keeps its place in the queue — unless the tag is a **trigger tag**, which applies the routing template that declared it and takes the item out of the queue by reserving a delivery. The reservation and the tag commit together, and the delivery is enqueued a configured window later rather than attempted here, so it can still be cancelled.\n\nFiring is on the tagging: a tag the item already carries is absorbed rather than refused — keeping the attribution and time it has, since a tag's name is the whole of the request — and absorbing one fires nothing.\n\nA trigger tag whose template cannot route is `422 trigger-refused` and **nothing is written, the tag included**: a tag that filed nothing is spent, because re-applying it would be absorbed. A destination that merely could not be reached is not that — the reservation is made and the delivery waits.",
  request: {
    params: itemId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: tagRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "The item, as it now stands.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No item has that id.", 404, TAG_STATUS),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse("The tag was declined.", 422, TAG_STATUS),
  },
});

export const untagRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/untag",
  security: SIGNED_IN,
  summary: "Remove a tag from an item",
  description:
    "Removes one tag. A tag the item does not carry is absorbed rather than refused, on the same terms as adding one it already has. Untagging does not unroute, and removing a trigger tag fires nothing.\n\nA **trigger tag that filed this item is refused** while what it filed still stands: `409 trigger-tag-held`, naming the template and the record. Putting such a tag back would file a second copy rather than undo the first, so the way back is to cancel the record — which removes the reservation and gives the tag with it.",
  request: {
    params: itemId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: tagRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "The item, as it now stands.",
      content: { [JSON_MEDIA_TYPE]: { schema: itemSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No item has that id.", 404, UNTAG_STATUS),
    409: errorResponse(
      "The tag filed this item, and what it filed still stands.",
      409,
      UNTAG_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse("The tag was declined.", 422, UNTAG_STATUS),
  },
});
