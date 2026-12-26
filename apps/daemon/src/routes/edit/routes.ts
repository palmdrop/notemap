import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS } from "../shared/statuses";
import { EDIT_STATUS } from "./statuses";
import { editEnvelopeSchema, editOutcomeSchema } from "../shared/schemas/item";
import { errorResponse, itemId } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const editRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/edit",
  security: SIGNED_IN,
  summary: "Edit an item's content",
  description:
    "Changes what the capture says. The pool decides the shape: an in-place **amendment** while the item is unprocessed, or while all that routed it is a reservation whose delivery nothing has tried yet; an appended **revision** once it has been archived or revised, or holds any other routing record. The client does not say which it wants and cannot always tell from the item, so the outcome is read off the answer. The body is an envelope, and a revision is matched for replay on its `(source, sourceItemId)` exactly as a capture is.",
  request: {
    params: itemId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: editEnvelopeSchema } },
    },
  },
  responses: {
    200: {
      description:
        "What the edit became: the amended item, or the revision and the item it was made from.",
      content: { [JSON_MEDIA_TYPE]: { schema: editOutcomeSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No item has that id.", 404, EDIT_STATUS),
    409: errorResponse(
      "Another item already claims the envelope's source identity.",
      409,
      EDIT_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse("The payload was declined.", 422, EDIT_STATUS),
  },
});
