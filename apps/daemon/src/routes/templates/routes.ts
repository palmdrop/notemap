import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS } from "../shared/statuses";
import { ROUTING_STATUS } from "../routing/statuses";
import { TEMPLATE_RESOLVE_STATUS, TEMPLATE_STATUS } from "./statuses";
import {
  createTemplateRequestSchema,
  resolvedTemplateSchema,
  templateReportSchema,
  templateSchema,
  templatesSchema,
  updateTemplateRequestSchema,
} from "./schemas";
import {
  badPickKey,
  errorResponse,
  itemId,
  pickQuery,
} from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

const templateId = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});

export const templatesRoute = createRoute({
  method: "get",
  path: "/v1/templates",
  security: SIGNED_IN,
  summary: "Read the routing templates the pool holds",
  description:
    "A saved routing decision: a destination, a capability, the arguments as patterns, how its folder is treated, and the tag that applies it. A read of pool state, on `/v1/destinations`' terms — it answers at once and asks the destination nothing. By frecency unless read by name, where a use is a routing record made from the template, fired or taken by hand, counted as `/remembered` counts one. Not paginated: there are as many templates as a person made.",
  request: { query: pickQuery },
  responses: {
    200: {
      description: "Every template the pool holds.",
      content: { [JSON_MEDIA_TYPE]: { schema: templatesSchema } },
    },
    422: badPickKey,
  },
});

export const createTemplateRoute = createRoute({
  method: "post",
  path: "/v1/templates",
  security: SIGNED_IN,
  summary: "Save a routing decision",
  description:
    "The arguments may hold patterns — `{{captured_at}}`, `{{item}}` — which the pool expands when a decision is made. A field or a format nobody named is refused **here**, when it is written, rather than by a delivery next week: what saves expands for every item there will ever be. A trigger tag must sit under `route/` and may be claimed by one template only.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: createTemplateRequestSchema } },
    },
  },
  responses: {
    201: {
      description: "Created. `Location` names the template.",
      headers: z.object({
        Location: z.string().openapi({ example: "/v1/templates/019a3f2c-..." }),
      }),
      content: { [JSON_MEDIA_TYPE]: { schema: templateSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    409: errorResponse(
      "Another template already claims that trigger tag.",
      409,
      TEMPLATE_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The destination, the trigger tag or a pattern was refused. Nothing was written.",
      422,
      TEMPLATE_STATUS,
    ),
  },
});

export const updateTemplateRoute = createRoute({
  method: "patch",
  path: "/v1/templates/{id}",
  security: SIGNED_IN,
  summary: "Change a routing template",
  description:
    "Every field a person supplied, in one operation. `triggerTag: null` takes the tag off, which absence cannot say. Editing the arguments clears the establishment, since a changed place is a different place; renaming moves nothing and keeps it.",
  request: {
    params: templateId,
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: updateTemplateRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "The template as it now stands.",
      content: { [JSON_MEDIA_TYPE]: { schema: templateSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No template has that id.", 404, TEMPLATE_STATUS),
    409: errorResponse(
      "Another template already claims that trigger tag.",
      409,
      TEMPLATE_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The destination, the trigger tag or a pattern was refused. Nothing was written.",
      422,
      TEMPLATE_STATUS,
    ),
  },
});

export const deleteTemplateRoute = createRoute({
  method: "delete",
  path: "/v1/templates/{id}",
  security: SIGNED_IN,
  summary: "Delete a routing template",
  description:
    "Deleted rather than retired: a template names nothing that outlives it, and a record made from one carries what it routed as and keeps resolving without it.",
  request: { params: templateId },
  responses: {
    204: { description: "Gone." },
    404: errorResponse("No template has that id.", 404, TEMPLATE_STATUS),
  },
});

export const templateReportRoute = createRoute({
  method: "get",
  path: "/v1/templates/{id}/report",
  security: SIGNED_IN,
  summary: "Ask whether a template's destination can still support it",
  description:
    "Split from the list on `/v1/destinations/{id}/description`'s terms: what a template *is* comes from the pool, and whether it still *works* is I/O that may hang. `fits` is the answer with nothing wrong. `stranded` is a destination that was deleted. `unreachable` is **cannot say**, which is not the same fact as anything else here — a sleeping vault is an ordinary condition and must not be drawn as an alarm. `folder-missing` is asked only where the template promised the folder would be there.",
  request: { params: templateId },
  responses: {
    200: {
      description: "What it answered.",
      content: { [JSON_MEDIA_TYPE]: { schema: templateReportSchema } },
    },
    404: errorResponse("No template has that id.", 404, TEMPLATE_STATUS),
  },
});

export const resolveTemplateRoute = createRoute({
  method: "get",
  path: "/v1/items/{id}/route/resolve",
  security: SIGNED_IN,
  summary: "Ask what a template would route this item as",
  description:
    "The destination, the capability and the **expanded** arguments, reserving nothing. A different question from `/route/preview`, which answers bytes: this answers where. It is what lets a composer draw the filename before the commit, from the one expander, rather than reimplementing it on the other side of the wire.",
  request: {
    params: itemId,
    query: z.object({
      template: z
        .string()
        .min(1)
        .openapi({
          param: { name: "template", in: "query" },
          description: "One of the ids `GET /v1/templates` reports.",
        }),
    }),
  },
  responses: {
    200: {
      description: "What routing it now would record.",
      content: { [JSON_MEDIA_TYPE]: { schema: resolvedTemplateSchema } },
    },
    404: errorResponse(
      "No item has that id, or no template does.",
      404,
      ROUTING_STATUS,
      TEMPLATE_RESOLVE_STATUS,
    ),
  },
});
