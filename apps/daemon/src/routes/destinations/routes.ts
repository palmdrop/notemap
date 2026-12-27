import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import {
  BODY_STATUS,
  CANDIDATES_REQUEST_STATUS,
  GIVEN_STATUS,
} from "../shared/statuses";
import {
  DESTINATION_DELETION_STATUS,
  DESTINATION_STATUS,
  RETIRE_STATUS,
} from "./statuses";
import {
  createDestinationRequestSchema,
  destinationCandidatesSchema,
  destinationDescriptionSchema,
  destinationKindsSchema,
  destinationNamedSchema,
  destinationProbeSchema,
  destinationRememberedSchema,
  destinationSchema,
  destinationsSchema,
  updateDestinationRequestSchema,
} from "./schemas";
import {
  badPickKey,
  errorResponse,
  notJson,
  pickQuery,
} from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

const destinationId = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});

export const destinationsRoute = createRoute({
  method: "get",
  path: "/v1/destinations",
  security: SIGNED_IN,
  summary: "Read the destinations the pool holds",
  description:
    "A read of pool state: it answers at once, and probes nothing. By frecency unless read by name, where a use is a routing record naming the destination, counted as `/remembered` counts one. Retired ones are listed, since a routing record may still name one. Not paginated: there are as many destinations as a person made. Which destinations exist is **not** stable for the life of a connection — a client re-reads rather than caching for the session.",
  request: { query: pickQuery },
  responses: {
    200: {
      description: "Every destination the pool holds.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationsSchema } },
    },
    422: badPickKey,
  },
});

export const destinationDescriptionRoute = createRoute({
  method: "get",
  path: "/v1/destinations/{id}/description",
  security: SIGNED_IN,
  summary: "Ask one destination what it can do",
  description:
    "Split from the list because they are different animals: what a destination *is* comes from the pool, and what it can *do* is I/O that may hang or fail. `described` carries the capabilities the adapter declared; `undescribable` went and looked and could not say; `unusable` could not be asked at all — no adapter speaks its kind, or its settings no longer satisfy that kind. `argumentsSchema` is JSON Schema and is the whole of what a client needs to build `arguments`.",
  request: { params: destinationId },
  responses: {
    200: {
      description: "What it answered.",
      content: {
        [JSON_MEDIA_TYPE]: { schema: destinationDescriptionSchema },
      },
    },
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
  },
});

const candidatesQuery = z.object({
  capability: z
    .string()
    .min(1)
    .openapi({
      param: { name: "capability", in: "query" },
      description: "One the destination declared. Anything else is refused.",
      example: "create",
    }),
  field: z
    .string()
    .min(1)
    .openapi({
      param: { name: "field", in: "query" },
      description:
        "A property of that capability's `argumentsSchema` carrying `x-notemap-candidates`. Anything else is refused.",
      example: "directory",
    }),
  scope: z
    .string()
    .optional()
    .openapi({
      param: { name: "scope", in: "query" },
      description:
        "Opaque. Absent asks at the top; present is a scope an earlier answer minted, to descend without being told it is descending anything.",
      example: "inbox",
    }),
  given: z
    .record(z.string(), z.string())
    .optional()
    .openapi({
      param: {
        name: "given",
        in: "query",
        style: "deepObject",
        explode: true,
      },
      description:
        "The arguments the field's answer depends on, as `given[path]=…`: exactly those its schema names in `x-notemap-candidates-given`, each filled. One left empty is `given-missing`; one it does not name is `given-undeclared`.",
      example: { path: "daily.md" },
    }),
});

export const destinationCandidatesRoute = createRoute({
  method: "get",
  path: "/v1/destinations/{id}/candidates",
  security: SIGNED_IN,
  summary:
    "Ask one destination what a field of one capability's arguments could hold",
  description:
    "The same animal as `/description`: a question the destination answers, slowly, and may refuse. Capped rather than paginated — `truncated` says when it cut the answer short, because a folder holding thousands of notes is a search problem rather than a paging one, and a cursor would put a position on an ordering notemap does not own. The capability and the field are checked against what `/description` already declares before the destination is asked anything: an undeclared capability or a field not carrying `x-notemap-candidates` is refused on the route's own terms.",
  request: { params: destinationId, query: candidatesQuery },
  responses: {
    200: {
      description:
        "What it answered: entries, a refusal the destination itself gave, or a kind that does not offer this.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationCandidatesSchema } },
    },
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
    422: errorResponse(
      "The capability was not declared, the field is not one that can be asked about, or `given` does not carry exactly what the field depends on.",
      422,
      CANDIDATES_REQUEST_STATUS,
      GIVEN_STATUS,
    ),
  },
});

const namedQuery = z.object({
  capability: z
    .string()
    .min(1)
    .openapi({
      param: { name: "capability", in: "query" },
      description: "One the destination declared. Anything else is refused.",
      example: "create",
    }),
  field: z
    .string()
    .min(1)
    .openapi({
      param: { name: "field", in: "query" },
      description:
        "A property of that capability's `argumentsSchema` carrying `x-notemap-candidates`. Anything else is refused.",
      example: "channel",
    }),
  value: z.string().openapi({
    param: { name: "value", in: "query" },
    description:
      "What the field holds, in whichever of an entry's forms it ended up holding — a destination that answers for one answers for both. Empty names nothing.",
    example: "12345",
  }),
});

export const destinationNamedRoute = createRoute({
  method: "get",
  path: "/v1/destinations/{id}/named",
  security: SIGNED_IN,
  summary: "Ask one destination what a value its field holds is called",
  description:
    "`/candidates` asks what a field could hold and answers a page; this asks what one thing it holds is called and answers one entry. Separate because a page is capped and may be truncated, and a value a surface is already holding is exactly the one a truncated page may never mention — a routing template pinned to an are.na channel outside the first page has no name in the browse, and this is the only way to read one back. The same checks `/candidates` makes, made here for the same reason. An `answered` carrying no `entry` is a true answer: the destination has nothing by that name, which is what a place typed by hand looks like.",
  request: { params: destinationId, query: namedQuery },
  responses: {
    200: {
      description:
        "What it answered: the entry, nothing by that name, a refusal the destination itself gave, or a kind that does not offer this.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationNamedSchema } },
    },
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
    422: errorResponse(
      "The capability was not declared, or the field is not one that can be asked about.",
      422,
      CANDIDATES_REQUEST_STATUS,
    ),
  },
});

export const destinationProbeRoute = createRoute({
  method: "get",
  path: "/v1/destinations/{id}/probe",
  security: SIGNED_IN,
  summary: "Ask one destination whether it is really there",
  description:
    "The third read that reaches the outside world, and the only one that answers what a person means by \"does this work\": `/description` answers from a destination's declared shape and never leaves the process, so an unmounted drive and an account nobody declared both describe themselves without complaint. `ready` was reached, took the credential and had its root; `rejected` answered and said no, which is a person's to fix; `unreachable` could not be reached or could not decide, which a retry may find different; `unusable` could not be asked at all; `not-offered` is a kind that does not do this. Nothing is written to find out, so `ready` does not promise a write will land.",
  request: { params: destinationId },
  responses: {
    200: {
      description: "What it answered.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationProbeSchema } },
    },
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
  },
});

const rememberedQuery = pickQuery.extend({
  capability: z
    .string()
    .min(1)
    .openapi({
      param: { name: "capability", in: "query" },
      description:
        "Which capability's records to read. One nothing was ever routed with answers no places.",
      example: "create-or-append",
    }),
  field: z
    .string()
    .min(1)
    .openapi({
      param: { name: "field", in: "query" },
      description:
        "A property of that capability's arguments. One no record carries answers no places.",
      example: "path",
    }),
  given: z
    .record(z.string(), z.string())
    .optional()
    .openapi({
      param: {
        name: "given",
        in: "query",
        style: "deepObject",
        explode: true,
      },
      description:
        "Other arguments, as `given[path]=…`: only records holding exactly these values are read, and an empty one matches a record that holds none. Any argument may be given; none is checked against the capability's schema.",
      example: { path: "todo.md", heading: "Todo" },
    }),
});

export const destinationRememberedRoute = createRoute({
  method: "get",
  path: "/v1/destinations/{id}/remembered",
  security: SIGNED_IN,
  summary: "Read what a field has already held on one destination",
  description:
    "The same question `/candidates` asks, answered from the other side: `/candidates` says what the destination offers, this says what the pool's own routing records have used, with how often and when last. **Nothing goes and looks**, so it answers whether or not the destination can be reached — which is most of what makes a place still typeable against an unmounted drive. By frecency unless read by name, so a caller draws them as they come. Per destination, never pool-wide, because a place in one vault means nothing in another. Every standing record counts, `delivered` or `pending`: a delivery given up on removes its record. Capped rather than paginated, on the same terms `/candidates` is.",
  request: { params: destinationId, query: rememberedQuery },
  responses: {
    200: {
      description: "Every distinct value the field has held, capped.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationRememberedSchema } },
    },
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
    422: badPickKey,
  },
});

export const destinationKindsRoute = createRoute({
  method: "get",
  path: "/v1/destination-kinds",
  security: SIGNED_IN,
  summary: "Read the destination kinds this daemon has an adapter for",
  description:
    "Each with the `settingsSchema` a destination of that kind must satisfy, which is what a client builds its form from. The same arrangement as a capability's `argumentsSchema`, one level up: the daemon publishes what a kind needs and holds no opinion about how it is asked for. Each also says how a person knows it: its `label`, the `unit` one delivery leaves there, and the `form` it takes, from a closed list a shell draws.",
  responses: {
    200: {
      description:
        "Every kind, with what it is called, what it makes, the form it takes and the schema its settings must satisfy.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationKindsSchema } },
    },
  },
});

export const createDestinationRoute = createRoute({
  method: "post",
  path: "/v1/destinations",
  security: SIGNED_IN,
  summary: "Create a destination",
  description:
    "From a name, a kind and that kind's settings. The id is minted and answered; a name is a label and need not be unique. Settings are validated against the kind's `settingsSchema` and a failure carries the schema issues.",
  request: {
    body: {
      required: true,
      content: {
        [JSON_MEDIA_TYPE]: { schema: createDestinationRequestSchema },
      },
    },
  },
  responses: {
    201: {
      description: "Created. `Location` names the destination.",
      headers: z.object({
        Location: z
          .string()
          .openapi({ example: "/v1/destinations/019a3f2c-..." }),
      }),
      content: { [JSON_MEDIA_TYPE]: { schema: destinationSchema } },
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
    422: errorResponse(
      "The kind is not one this daemon has, or the settings do not satisfy it.",
      422,
      DESTINATION_STATUS,
    ),
  },
});

export const updateDestinationRoute = createRoute({
  method: "patch",
  path: "/v1/destinations/{id}",
  security: SIGNED_IN,
  summary: "Change a destination's name or settings",
  description:
    "Name, settings or both, in one operation: two would leave an edit half-applied. The kind is fixed: changing it would make one destination two, and a record cannot tell which it meant. Renaming is free, because a record names the id. A half that arrives unchanged appends nothing. Last write wins.",
  request: {
    params: destinationId,
    body: {
      required: true,
      content: {
        [JSON_MEDIA_TYPE]: { schema: updateDestinationRequestSchema },
      },
    },
  },
  responses: {
    200: {
      description: "The destination as it now stands.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse("No destination has that id.", 404, DESTINATION_STATUS),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The settings do not satisfy the kind's schema. Nothing was written.",
      422,
      DESTINATION_STATUS,
    ),
  },
});

export const retireDestinationRoute = createRoute({
  method: "post",
  path: "/v1/destinations/{id}/retire",
  security: SIGNED_IN,
  summary: "Stop offering a destination for new routing",
  description:
    "Reversible, and nothing already decided is disturbed: records keep resolving and a pending delivery still lands. Retiring one that is already retired is refused rather than absorbed, since a second would overwrite the instant the first recorded.",
  request: { params: destinationId },
  responses: {
    200: {
      description: "The destination, now retired.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationSchema } },
    },
    404: errorResponse("No destination has that id.", 404, RETIRE_STATUS),
    409: errorResponse("It is already retired.", 409, RETIRE_STATUS),
    415: notJson,
  },
});

export const unretireDestinationRoute = createRoute({
  method: "post",
  path: "/v1/destinations/{id}/unretire",
  security: SIGNED_IN,
  summary: "Offer a retired destination again",
  request: { params: destinationId },
  responses: {
    200: {
      description: "The destination, offered again.",
      content: { [JSON_MEDIA_TYPE]: { schema: destinationSchema } },
    },
    404: errorResponse("No destination has that id.", 404, RETIRE_STATUS),
    409: errorResponse("It is not retired.", 409, RETIRE_STATUS),
    415: notJson,
  },
});

export const deleteDestinationRoute = createRoute({
  method: "delete",
  path: "/v1/destinations/{id}",
  security: SIGNED_IN,
  summary: "Delete a destination no record has ever named",
  description:
    "A typo need not become permanent furniture. Anything a routing record has ever named can never stop resolving, and is refused with `destination-in-use`, which names retirement as what to do instead.",
  request: { params: destinationId },
  responses: {
    204: { description: "Gone. Nothing ever named it." },
    404: errorResponse(
      "No destination has that id.",
      404,
      DESTINATION_DELETION_STATUS,
    ),
    409: errorResponse(
      "A routing record names it. Retire it instead.",
      409,
      DESTINATION_DELETION_STATUS,
    ),
  },
});
