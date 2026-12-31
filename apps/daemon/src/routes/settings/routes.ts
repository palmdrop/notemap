import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { BODY_STATUS } from "../shared/statuses";
import { POOL_SETTING_STATUS } from "./statuses";
import { poolSettingsSchema, updatePoolSettingsRequestSchema } from "./schemas";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const poolSettingsRoute = createRoute({
  method: "get",
  path: "/v1/settings",
  security: SIGNED_IN,
  summary: "Read the pool's own settings",
  description:
    "Every setting this daemon knows, with its effective value — a name never changed reads as its own default. The bare path is right: one daemon serves one pool, and a destination's settings are reached at `/v1/destinations/{id}` instead, so nothing else is addressable here.",
  responses: {
    200: {
      description: "Every known pool setting.",
      content: { [JSON_MEDIA_TYPE]: { schema: poolSettingsSchema } },
    },
  },
});

export const updatePoolSettingsRoute = createRoute({
  method: "patch",
  path: "/v1/settings",
  security: SIGNED_IN,
  summary: "Change one of the pool's own settings",
  description:
    'The body names exactly one setting — `{ "unfurl": false }` — so two callers changing two different settings never clobber each other, and a refusal never follows a change that already landed. `keys` is changed one command at a time, for the same reason: `{ "keys": { "command": "discard", "key": "x" } }` gives it a key, a `key` of `null` takes its key away, and `{ "keys": { "command": "discard", "reset": true } }` puts its default back. Answers the full list, on `GET`\'s terms.',
  request: {
    body: {
      required: true,
      content: {
        [JSON_MEDIA_TYPE]: { schema: updatePoolSettingsRequestSchema },
      },
    },
  },
  responses: {
    200: {
      description: "Every known pool setting, as it now stands.",
      content: { [JSON_MEDIA_TYPE]: { schema: poolSettingsSchema } },
    },
    400: errorResponse(
      "The body could not be read as this request, or did not name exactly one setting.",
      400,
      BODY_STATUS,
    ),
    404: errorResponse(
      "The name is not one this daemon knows.",
      404,
      POOL_SETTING_STATUS,
    ),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    422: errorResponse(
      "The value is not of the setting's type, or the setting holds as many keys as it may.",
      422,
      POOL_SETTING_STATUS,
    ),
  },
});
