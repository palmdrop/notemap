import type { Hono, MiddlewareHandler } from "hono";

import type { CookieOptions } from "../../auth/sessions/config";
import type { Auth } from "../../auth/types";
import { identify, requireSession } from "../../middleware/authenticate";
import type { AppEnv } from "../../types";
import { doorOf } from "./security";
import { checking } from "./checking";
import { sending, type Answer } from "./sending";

type Declared = {
  readonly method: string;
  readonly path: string;
  readonly security?: unknown;
  readonly responses: object;
};

/** OpenAPI writes a path parameter `{id}`; Hono matches it as `:id`. */
function honoPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, ":$1");
}

/**
 * The paths the door leaves open. A path is open for every method on it, so
 * one that holds a route behind the door as well is refused here rather than
 * opened.
 */
export function openPaths(routes: readonly Declared[]): string[] {
  const open = new Set(
    routes.filter((route) => doorOf(route) === "open").map(({ path }) => path),
  );
  for (const route of routes) {
    if (open.has(route.path) && doorOf(route) !== "open") {
      throw new Error(
        `${route.method.toUpperCase()} ${route.path} is behind the door on an open path`,
      );
    }
  }
  return [...open].map(honoPath);
}

/**
 * Serves each route by its definition: its method, its path, and what its door
 * asks beyond the one every `/v1` path is behind. The last handler is given a
 * sender typed by the route. `check` throws when a route in `routes` was never
 * served.
 */
export function serving<Route extends Declared>(
  app: Hono<AppEnv>,
  routes: readonly Route[],
  auth: Auth,
  cookies: CookieOptions,
  checkResponses: boolean,
) {
  const served = new Set<Route>();

  const guards: Record<
    ReturnType<typeof doorOf>,
    readonly MiddlewareHandler<AppEnv>[]
  > = {
    open: [identify(auth, cookies)],
    "signed-in": [],
    session: [requireSession],
  };

  return {
    serve<R extends Route>(
      route: R,
      ...handlers: [...MiddlewareHandler<AppEnv>[], Answer<R>]
    ): void {
      if (served.has(route)) {
        throw new Error(
          `${route.method.toUpperCase()} ${route.path} is served twice`,
        );
      }
      served.add(route);
      const before = handlers.slice(0, -1) as MiddlewareHandler<AppEnv>[];
      const answer = handlers.at(-1) as Answer<R>;
      app.on(
        route.method.toUpperCase(),
        [honoPath(route.path)],
        ...(checkResponses ? [checking(route)] : []),
        ...guards[doorOf(route)],
        ...before,
        (context) => answer(context, sending<R>(context)),
      );
    },
    check(): void {
      const unserved = routes.filter((route) => !served.has(route));
      if (unserved.length > 0) {
        throw new Error(
          `never served: ${unserved.map((route) => `${route.method.toUpperCase()} ${route.path}`).join(", ")}`,
        );
      }
    },
  };
}
