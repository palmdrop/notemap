import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS } from "../shared/statuses";
import { CAPTURE_STATUS } from "./statuses";
import { captureEnvelopeSchema } from "../shared/schemas/envelope";
import { captureOutcomeSchema } from "../shared/schemas/item";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const captureRoute = createRoute({
  method: "post",
  path: "/v1/captures",
  security: SIGNED_IN,
  summary: "Capture something into the pool",
  description:
    "The body is a capture envelope. Submitting the same capture twice has no additional effect and answers 200 rather than 201.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: captureEnvelopeSchema } },
    },
  },
  responses: {
    201: {
      description: "Captured. `Location` names the item.",
      headers: z.object({
        Location: z.string().openapi({ example: "/v1/items/0198f0c2-..." }),
      }),
      content: { [JSON_MEDIA_TYPE]: { schema: captureOutcomeSchema } },
    },
    200: {
      description:
        "Already captured. `matchedOn` says which identity the replay matched.",
      content: { [JSON_MEDIA_TYPE]: { schema: captureOutcomeSchema } },
    },
    400: errorResponse(
      "The body could not be read as an envelope.",
      400,
      BODY_STATUS,
    ),
    409: errorResponse(
      "The identity exists and the content differs. Nothing was written.",
      409,
      CAPTURE_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The envelope was understood and the pool declined it.",
      422,
      CAPTURE_STATUS,
    ),
  },
});
