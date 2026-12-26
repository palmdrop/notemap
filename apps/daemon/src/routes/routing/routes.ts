import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS, SUBJECT_STATUS } from "../shared/statuses";
import {
  AMEND_MARK_STATUS,
  CANCEL_STATUS,
  DELIVERY_STATUS,
  LOCATE_STATUS,
  OUTPUT_STATUS,
  REINSTATE_STATUS,
  ROUTING_STATUS,
  TEMPLATE_ROUTING_STATUS,
  WITHDRAW_STATUS,
} from "./statuses";
import { TEMPLATE_RESOLVE_STATUS } from "../templates/statuses";
import {
  markProcessedRequestSchema,
  markWordsSchema,
  presenceSchema,
  previewSchema,
  routeRequestSchema,
  routedRecordSchema,
  routingRecordSchema,
  routingRecordsSchema,
} from "./schemas";
import {
  badPickKey,
  errorResponse,
  itemId,
  notJson,
  pickQuery,
} from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const markProcessedRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/mark-processed",
  security: SIGNED_IN,
  summary: "Mark an item processed by hand",
  description:
    "The user carried the content onward themselves. This is routing whose destination is the user: it appends a routing record, takes the item out of the queue, and leaves it in the feed unarchived. An item already holding a Manual mark is refused; the mark is amended instead.\n\nThe body says where it went, a destination or words of the person's own, and a note; with no body, or neither said, the mark is by hand. A destination named here counts as gone there for the destination filter and the routing summary, and can no longer be deleted, only retired. It is not one of the destination's remembered values, since no arguments were given.",
  request: {
    params: itemId,
    body: {
      required: false,
      content: { [JSON_MEDIA_TYPE]: { schema: markProcessedRequestSchema } },
    },
  },
  responses: {
    200: {
      description:
        "The routing record that was appended. A record has no URL of its own, so there is nothing for a 201 to name.",
      content: { [JSON_MEDIA_TYPE]: { schema: routingRecordSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No item has that id.", 404, ROUTING_STATUS),
    409: errorResponse(
      "The destination named is retired, or the item already holds a Manual mark. Nothing was recorded.",
      409,
      ROUTING_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "No destination has the id named. Nothing was recorded.",
      422,
      ROUTING_STATUS,
    ),
  },
});

export const amendMarkRoute = createRoute({
  method: "post",
  path: "/v1/routing/{record}/amend",
  security: SIGNED_IN,
  summary: "Say again where a Manual mark went",
  description:
    "Replaces a Manual mark's place and note with the body's, whole: what the body leaves out, the mark no longer says. The action log's `mark-amended` entry carries what the mark said before under `was`. Only a Manual mark is amended; a delivery is withdrawn instead. A destination the mark already names is kept though it has been retired since; one newly named is refused if retired.",
  request: {
    params: z.object({
      record: z.string().openapi({ param: { name: "record", in: "path" } }),
    }),
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: markProcessedRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "The record, saying what it says now.",
      content: { [JSON_MEDIA_TYPE]: { schema: routingRecordSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No record has that id.", 404, AMEND_MARK_STATUS),
    409: errorResponse(
      "The record is a delivery rather than a Manual mark, or the destination newly named is retired.",
      409,
      AMEND_MARK_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "No destination has the id named.",
      422,
      AMEND_MARK_STATUS,
    ),
  },
});

export const markWordsRoute = createRoute({
  method: "get",
  path: "/v1/marks/words",
  security: SIGNED_IN,
  summary: "Read the words Manual marks have said they went to",
  description:
    "The words standing Manual marks gave as its place, with how many marks gave it and when last, for a picker to suggest. Words that fold alike are one entry, said as the spelling most marks used, with the uses of every spelling. A mark naming a destination is not here: the destinations are their own list. By frecency unless read by name, and capped on `/v1/destinations/{id}/remembered`'s terms.",
  request: { query: pickQuery },
  responses: {
    200: {
      description: "Every distinct set of words, capped.",
      content: { [JSON_MEDIA_TYPE]: { schema: markWordsSchema } },
    },
    422: badPickKey,
  },
});

export const routingRecordsRoute = createRoute({
  method: "get",
  path: "/v1/items/{id}/routing",
  security: SIGNED_IN,
  summary: "Read where an item has been",
  description:
    "An item's routing records, oldest first. Not paginated: they are item state rather than a surface over the pool, and go when the item does.",
  request: { params: itemId },
  responses: {
    200: {
      description: "The item's routing records.",
      content: { [JSON_MEDIA_TYPE]: { schema: routingRecordsSchema } },
    },
    404: errorResponse("No item has that id.", 404, SUBJECT_STATUS),
  },
});

export const routeItemRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/route",
  security: SIGNED_IN,
  summary: "Route an item to a destination, or from a template",
  description:
    "Records the decision and attempts nothing: the record answered is `pending`, and its delivery comes due at `until`, the end of the undo window. Cancelling before then calls it off before anything is attempted. Where it landed, or that the destination refused it, is read from the action log, as a fired template's is.\n\nOne route, two bodies, because it is one decision either way: a destination with its capability and arguments, or a template that already holds all three. From a template the arguments are expanded first, so the record names a place a person can read.",
  request: {
    params: itemId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: routeRequestSchema } },
    },
  },
  responses: {
    200: {
      description:
        "The routing record, pending, and when its delivery comes due.",
      content: { [JSON_MEDIA_TYPE]: { schema: routedRecordSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse(
      "No item has that id, or no template does.",
      404,
      ROUTING_STATUS,
      TEMPLATE_ROUTING_STATUS,
    ),
    409: errorResponse(
      "The destination is retired, or the running code cannot make sense of it. Nothing was written.",
      409,
      DELIVERY_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The destination, the capability, the payload type, the arguments or the values given for a template's asked ones were declined. Nothing was written.",
      422,
      TEMPLATE_ROUTING_STATUS,
    ),
  },
});

export const cancelDeliveryRoute = createRoute({
  method: "post",
  path: "/v1/routing/{record}/cancel",
  security: SIGNED_IN,
  summary: "Cancel a pending delivery",
  description:
    "Removes a reservation whose delivery has not landed, which returns the item to the queue at its unchanged content time. Routing it again is what a retry by hand is, so there is no route for one.",
  request: {
    params: z.object({
      record: z.string().openapi({ param: { name: "record", in: "path" } }),
    }),
  },
  responses: {
    204: { description: "Called off. The item is back in the queue." },
    404: errorResponse("No record has that id.", 404, CANCEL_STATUS),
    409: errorResponse(
      "The record has already delivered, or a host is holding a lease on it.",
      409,
      CANCEL_STATUS,
    ),
    415: notJson,
  },
});

const recordParam = z.object({
  record: z.string().openapi({ param: { name: "record", in: "path" } }),
});

export const withdrawDeliveryRoute = createRoute({
  method: "post",
  path: "/v1/routing/{record}/withdraw",
  security: SIGNED_IN,
  summary: "Say a delivery no longer stands",
  description:
    "Marks a delivered record withdrawn, for a delivery a person removed from the destination. **The record stays**, carrying `withdrawnAt`, and the action log says so; it stops counting for anything the item's routing decides, so the item returns to the queue, reads as unrouted, and is edited in place unless something else seals it. A trigger tag that made the record comes off with it, so applying it again routes again.\n\nNothing is asked of the destination. `GET /v1/routing/{record}/presence` is what asks, and its answer is never required.",
  request: { params: recordParam },
  responses: {
    200: {
      description: "The record, withdrawn.",
      content: { [JSON_MEDIA_TYPE]: { schema: routingRecordSchema } },
    },
    404: errorResponse("No record has that id.", 404, WITHDRAW_STATUS),
    409: errorResponse(
      "The record has not delivered or was a mark by hand, both of which are cancelled instead, or it is already withdrawn.",
      409,
      WITHDRAW_STATUS,
    ),
    415: notJson,
  },
});

export const reinstateDeliveryRoute = createRoute({
  method: "post",
  path: "/v1/routing/{record}/reinstate",
  security: SIGNED_IN,
  summary: "Put a withdrawn record back",
  description:
    "Undoes a withdrawal: the record counts again and the item leaves the queue. A trigger tag that came off with the withdrawal goes back on **without firing** its template, where the item does not already hold it.\n\nRefused once the item has been edited since the withdrawal, since the record would come back naming words the item no longer holds.",
  request: { params: recordParam },
  responses: {
    200: {
      description: "The record, standing again.",
      content: { [JSON_MEDIA_TYPE]: { schema: routingRecordSchema } },
    },
    404: errorResponse("No record has that id.", 404, REINSTATE_STATUS),
    409: errorResponse(
      "The record is not withdrawn, or its item was edited since it was.",
      409,
      REINSTATE_STATUS,
    ),
    415: notJson,
  },
});

export const deliveryPresenceRoute = createRoute({
  method: "get",
  path: "/v1/routing/{record}/presence",
  security: SIGNED_IN,
  summary: "Ask whether a delivery is still there",
  description:
    "Asks the destination whether what a delivered record points at is still there, writing nothing. **Whether, never what**: a file still there may have been emptied or rewritten since, and nothing reads it to find out. `found` of `of` where the record names several things.\n\nAnything the destination cannot say — a kind that does not look, a pointer it cannot judge, a destination out of reach — is `unknown`, with the reason where there is one.",
  request: { params: recordParam },
  responses: {
    200: {
      description: "Present, absent, or unknown.",
      content: { [JSON_MEDIA_TYPE]: { schema: presenceSchema } },
    },
    404: errorResponse("No record has that id.", 404, LOCATE_STATUS),
    409: errorResponse(
      "The record has not delivered, or was a mark by hand, so there is nowhere to look.",
      409,
      LOCATE_STATUS,
    ),
  },
});

export const previewRouteRoute = createRoute({
  method: "post",
  path: "/v1/items/{id}/route/preview",
  security: SIGNED_IN,
  summary: "Ask what a destination would write, before committing to it",
  description:
    "Takes exactly what `/route` takes and answers what would be written instead of writing it. **A `POST` that changes nothing**: no routing record, no delivery job, nothing in the action log, and nothing at the destination beyond whatever it had to read to answer. It is a `POST` because the question carries a body — the capability's arguments are an object of the destination's own shape, which a query string cannot carry honestly.\n\n**The answer is indicative, never binding.** The delivery converts again when it runs, so where a destination's converter is not deterministic the two will differ; that is a fact about the destination rather than a fault. The content comes back inline and as text, because a preview is stored nowhere and there is no second fetch to point at.\n\nIt is refused for the reasons `/route` is refused, because a preview that answered where a route would refuse would be describing a decision nobody can make. `unreachable` and `not-offered` are answers rather than refusals: neither stops the decision being made, only the seeing of it.",
  request: {
    params: itemId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: routeRequestSchema } },
    },
  },
  responses: {
    200: {
      description:
        "What it would write, why it would refuse, why it could not be reached, or a kind that does not offer this.",
      content: { [JSON_MEDIA_TYPE]: { schema: previewSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse(
      "No item has that id, or no template does.",
      404,
      ROUTING_STATUS,
      TEMPLATE_RESOLVE_STATUS,
    ),
    409: errorResponse(
      "The destination is retired, or the running code cannot make sense of it.",
      409,
      DELIVERY_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The destination, the capability, the payload type or the arguments were declined, or a value was given for a field the template does not ask. A value left out is not: the preview is of the decision as far as it was given.",
      422,
      DELIVERY_STATUS,
      TEMPLATE_RESOLVE_STATUS,
    ),
  },
});

export const routingOutputRoute = createRoute({
  method: "get",
  path: "/v1/routing/{record}/output",
  security: SIGNED_IN,
  summary: "Read what a delivery produced",
  description:
    "The bytes the destination said it wrote, in the media type the record names. A separate fetch because an output may be large, and the record itself answers only whether there is one. Carries the inert headers an asset's bytes carry, for the same reason: this is content a destination produced, served from the daemon's own origin. `ETag` is the blob, and the response is immutable — a delivered record never changes what it produced.",
  request: {
    params: z.object({
      record: z.string().openapi({ param: { name: "record", in: "path" } }),
    }),
  },
  responses: {
    200: {
      description: "The bytes.",
      headers: z.object({
        ETag: z.string().openapi({ example: '"e3b0c44298fc1c14..."' }),
        "Content-Disposition": z
          .string()
          .openapi({ example: 'inline; filename="output.md"' }),
      }),
      content: { "*/*": { schema: z.string().openapi({ format: "binary" }) } },
    },
    404: errorResponse(
      "No record has that id, the record produced no output, or its blob is gone from disk. A record with no output is ordinary rather than a fault.",
      404,
      OUTPUT_STATUS,
    ),
  },
});
