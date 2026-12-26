import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BATCH_STATUS, BODY_STATUS } from "../shared/statuses";
import {
  batchAnswerSchema,
  batchRequestSchema,
  cancelManyAnswerSchema,
  cancelManyRequestSchema,
} from "../../schemas/batch";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const batchRoute = createRoute({
  method: "post",
  path: "/v1/batches",
  security: SIGNED_IN,
  summary: "Tag, untag, archive or unarchive many items",
  description:
    "Does one thing to every item named: adds a tag, takes one off, archives or unarchives. Each item lands or is refused on its own, in the order given, and is answered on its own: a batch is never refused for what one of its items met.\n\nA trigger tag applies its template to each item, with the same asked values for all, and an item answers `reserved` with the record the tag holds on it. Otherwise an item answers what was done to it, `skipped` where nothing changed — it was already as asked, or the template had already filed it — or `refused` with the error its own route would have answered. Sending the same batch again does what is left and answers the rest as they stand.\n\nEvery log entry the batch writes carries its id.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: batchRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "Each item, as the batch left it.",
      content: { [JSON_MEDIA_TYPE]: { schema: batchAnswerSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse("The batch names too many items.", 422, BATCH_STATUS),
  },
});

export const cancelManyRoute = createRoute({
  method: "post",
  path: "/v1/routing/cancel",
  security: SIGNED_IN,
  summary: "Cancel many pending deliveries",
  description:
    "Cancels each record named, on the terms a single cancel has, and answers each on its own.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: cancelManyRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "Each record, cancelled or refused.",
      content: { [JSON_MEDIA_TYPE]: { schema: cancelManyAnswerSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse("The batch names too many records.", 422, BATCH_STATUS),
  },
});
