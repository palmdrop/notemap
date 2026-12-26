import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { AUTH_STATUS, BODY_STATUS } from "../shared/statuses";
import { loginRequestSchema, sessionSchema } from "../../schemas/session";
import { errorResponse } from "../shared/responses";
import { OPEN, SESSION } from "../shared/security";

export const loginRoute = createRoute({
  method: "post",
  path: "/v1/session",
  security: OPEN,
  summary: "Sign in and take a session",
  description:
    "Exchanges the credential for a session cookie. The cookie is `HttpOnly` and carries the only copy of the session's secret; the daemon stores a hash of it and can never reproduce it. Answered the same way whether the name or the password was wrong, so neither can be probed for.",
  request: {
    body: {
      required: true,
      content: { [JSON_MEDIA_TYPE]: { schema: loginRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "Signed in. The session cookie is set.",
      content: { [JSON_MEDIA_TYPE]: { schema: sessionSchema } },
    },
    400: errorResponse("The body could not be read.", 400, BODY_STATUS),
    401: errorResponse(
      "The credential was not accepted. Which half was wrong is not said.",
      401,
      AUTH_STATUS,
    ),
    429: errorResponse("Too many attempts.", 429, AUTH_STATUS),
    413: errorResponse(
      "The body was larger than the daemon reads. Nothing was done.",
      413,
      BODY_STATUS,
    ),
    415: errorResponse("The body was not JSON.", 415, BODY_STATUS),
  },
});

export const sessionRoute = createRoute({
  method: "get",
  path: "/v1/session",
  security: OPEN,
  summary: "Read who this request is, if anyone",
  description:
    "Open, and answers 200 whether or not anyone is signed in — being signed out is an answer rather than a refusal, and a client needs to tell it apart from a daemon that is unreachable. `requiresCredentials` is false on a daemon nobody has set a password on, where every request is let through.",
  responses: {
    200: {
      description: "What this request is, and whether this daemon asks at all.",
      content: { [JSON_MEDIA_TYPE]: { schema: sessionSchema } },
    },
  },
});

export const logoutRoute = createRoute({
  method: "delete",
  path: "/v1/session",
  security: OPEN,
  summary: "Sign out",
  description:
    "Ends the session the cookie names and clears the cookie. Idempotent, and open: signing out with a session that already lapsed is not an error, it is the same outcome arrived at early.",
  responses: {
    204: { description: "Signed out, whether or not there was a session." },
    422: errorResponse(
      "Authenticated by an access token, which is not a session to end.",
      422,
      AUTH_STATUS,
    ),
  },
});

export const endAllSessionsRoute = createRoute({
  method: "delete",
  path: "/v1/sessions",
  security: SESSION,
  summary: "End every session, everywhere",
  description:
    "What a person reaches for after losing a device: every session is ended at once, including this one. Access tokens are untouched — a headless client is not a device someone left on a train, and revoking one is its own deliberate act. Behind the door, unlike signing out of this session alone, and **a session is required**: signing every browser out is what someone does so that a leak is noticed, so a leaked token may not be the thing that does it.",
  responses: {
    204: { description: "Every session is over." },
    401: errorResponse("Nothing valid was presented.", 401, AUTH_STATUS),
    403: errorResponse(
      "Authenticated by an access token, which may not end sessions.",
      403,
      AUTH_STATUS,
    ),
  },
});
