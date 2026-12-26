import { createRoute } from "@hono/zod-openapi";
import { z } from "zod";
import { JSON_MEDIA_TYPE } from "../../constants";
import { AUTH_STATUS, BODY_STATUS } from "../shared/statuses";
import {
  mintTokenRequestSchema,
  mintedTokenSchema,
  tokensSchema,
} from "../../schemas/token";
import { errorResponse } from "../shared/responses";
import { SESSION } from "../shared/security";

const tokenId = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});

export const tokensRoute = createRoute({
  method: "get",
  path: "/v1/tokens",
  security: SESSION,
  summary: "Read the access tokens that exist",
  description:
    "Names, times and last use. **No secret is ever listed**: the token string is shown once when it is minted and is not stored. `lastUsedAt` is what says whether a token is still in use and safe to revoke.",
  responses: {
    200: {
      description: "Every token this daemon holds.",
      content: { [JSON_MEDIA_TYPE]: { schema: tokensSchema } },
    },
    403: errorResponse(
      "Authenticated by an access token, which may not manage tokens.",
      403,
      AUTH_STATUS,
    ),
  },
});

export const mintTokenRoute = createRoute({
  method: "post",
  path: "/v1/tokens",
  security: SESSION,
  summary: "Mint an access token",
  description:
    "**The only answer that carries the token string.** It is not stored and cannot be read back, so a token that was not written down is replaced rather than recovered. Leaving `expiresAt` out mints one that never expires.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: mintTokenRequestSchema } },
    },
  },
  responses: {
    201: {
      description: "Minted. `token` is shown here and nowhere else.",
      content: { [JSON_MEDIA_TYPE]: { schema: mintedTokenSchema } },
    },
    400: errorResponse("The body could not be read.", 400, BODY_STATUS),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
    403: errorResponse(
      "Authenticated by an access token, which may not manage tokens.",
      403,
      AUTH_STATUS,
    ),
  },
});

export const revokeTokenRoute = createRoute({
  method: "delete",
  path: "/v1/tokens/{id}",
  security: SESSION,
  summary: "Revoke an access token",
  description:
    "Takes effect on the next request: nothing caches an authentication, so there is no window to outrun. Revoking a token that is already gone is not an error.",
  request: { params: tokenId },
  responses: {
    204: { description: "Revoked, or was never there." },
    403: errorResponse(
      "Authenticated by an access token, which may not manage tokens.",
      403,
      AUTH_STATUS,
    ),
  },
});
