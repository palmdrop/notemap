/** Answers without a credential, and knows who is asking where one was presented. */
export const OPEN = [{}, { session: [] }, { accessToken: [] }];

/** Signed in, by a session or an access token. */
export const SIGNED_IN = [{ session: [] }, { accessToken: [] }];

/** Signed in by a session: an access token is refused. */
export const SESSION = [{ session: [] }];

export type Door = "open" | "signed-in" | "session";

type Declared = {
  readonly method: string;
  readonly path: string;
  readonly security?: unknown;
};

/**
 * Read by identity, so a route gets its door only from one of the constants
 * above and never from a requirement written out by hand.
 */
export function doorOf(route: Declared): Door {
  if (route.security === OPEN) return "open";
  if (route.security === SIGNED_IN) return "signed-in";
  if (route.security === SESSION) return "session";
  throw new Error(
    `${route.method.toUpperCase()} ${route.path} declares no door: give it OPEN, SIGNED_IN or SESSION`,
  );
}

export const SECURITY_SCHEMES = {
  session: {
    type: "apiKey",
    in: "cookie",
    name: "session",
    description:
      "Set by `POST /v1/session`. Named `__Host-session` where the daemon is reached over `https:`.",
  },
  accessToken: {
    type: "http",
    scheme: "bearer",
    description: "An access token, minted by `POST /v1/tokens`.",
  },
} as const;
