import type { CookieOptions } from "../../auth/sessions/config";
import {
  clearSessionCookie,
  setSessionCookie,
} from "../../auth/sessions/cookie";
import type { Auth, MintedSession } from "../../auth/types";
import { loginRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import type {
  endAllSessionsRoute,
  loginRoute,
  logoutRoute,
  sessionRoute,
} from "./routes";
import type { Answer } from "../shared/sending";
import type { Throttle } from "../../auth/throttle";

export function loginHandler(
  auth: Auth,
  cookies: CookieOptions,
  throttle: Throttle,
): Answer<typeof loginRoute> {
  return async (context, { sendStaged, refuse }) => {
    // Before the throttle, so that a body nobody could read is not a guess.
    const body = await readBody(context, loginRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const attempt = throttle.begin();
    if (!attempt.allowed) {
      const seconds = Math.ceil(attempt.wait / 1000);
      return refuse(
        { kind: "too-many-attempts", retryAfter: seconds },
        { "retry-after": String(seconds) },
      );
    }

    let minted: MintedSession | undefined;
    try {
      minted = await auth.login(body.value.name, body.value.password);
    } finally {
      attempt.settle(minted !== undefined);
    }

    if (minted === undefined) return refuse({ kind: "unauthenticated" });

    setSessionCookie(context, minted, cookies);

    return sendStaged(200, {
      authenticated: true,
      requiresCredentials: true,
      identity: { kind: "session", id: minted.id },
    });
  };
}

export function sessionHandler(auth: Auth): Answer<typeof sessionRoute> {
  return async (context, { send }) => {
    // Set by `identify`, which lets this route through either way.
    const identity = context.get("identity");

    return send(200, {
      authenticated: identity !== undefined,
      requiresCredentials: await auth.requiresCredentials(),
      ...(identity === undefined ? {} : { identity }),
    });
  };
}

export function logoutHandler(
  auth: Auth,
  cookies: CookieOptions,
): Answer<typeof logoutRoute> {
  return async (context, { refuse }) => {
    const identity = context.get("identity");

    // An access token is not a session, and silently answering 204 would claim
    // to have ended something.
    if (identity?.kind === "token") {
      return refuse({ kind: "not-a-session", presented: "token" });
    }

    if (identity !== undefined) await auth.endSession(identity.id);

    clearSessionCookie(context, cookies);

    return context.body(null, 204);
  };
}

export function endAllSessionsHandler(
  auth: Auth,
  cookies: CookieOptions,
): Answer<typeof endAllSessionsRoute> {
  return async (context) => {
    await auth.endAllSessions();

    clearSessionCookie(context, cookies);

    return context.body(null, 204);
  };
}
