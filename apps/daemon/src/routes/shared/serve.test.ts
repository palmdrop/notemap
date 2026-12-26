import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Clock, Timestamp } from "@notemap/core";
import { Hono } from "hono";
import { afterEach, describe, expect, it } from "vitest";

import { createAuth } from "../../auth";
import { createSqliteAuthStore } from "../../auth/store";
import type { AuthStore } from "../../auth/store/types";
import { daemon, type Daemon } from "../../testing/fixture";
import { CHEAP_HASHING } from "../../testing/hashing";
import type { AppEnv } from "../../types";
import { ROUTES } from "./routes";
import { healthRoute } from "../health/routes";
import { doorOf, SESSION, SIGNED_IN } from "./security";
import { openPaths, serving } from "./serve";

const NAME = "anton";
const PASSWORD = "correct horse battery staple";

const systemClock: Clock = {
  now: () => new Date().toISOString() as Timestamp,
};

const open: Daemon[] = [];
const stores: { store: AuthStore; directory: string }[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
  for (const each of stores.splice(0)) {
    await each.store.close();
    rmSync(each.directory, { recursive: true, force: true });
  }
});

/** A daemon with a password set, and an access token minted on it. */
async function guarded() {
  const directory = mkdtempSync(join(tmpdir(), "notemap-route-doors-"));
  const store = createSqliteAuthStore({
    file: join(directory, "auth.db"),
    synchronous: "off",
  });
  stores.push({ store, directory });

  const auth = createAuth(store, {
    clock: systemClock,
    hashing: CHEAP_HASHING,
  });
  await auth.setPassword(NAME, PASSWORD);
  const { token } = await auth.mintToken("script");

  const host = daemon(undefined, { auth });
  open.push(host);
  return { app: host.app, token };
}

const named = (route: { method: string; path: string }) =>
  `${route.method.toUpperCase()} ${route.path}`;

function request(
  route: (typeof ROUTES)[number],
  headers: Record<string, string> = {},
): Request {
  const method = route.method.toUpperCase();
  const body = method === "GET" || method === "DELETE" ? undefined : "{}";
  return new Request(
    `http://localhost${route.path.replace(/\{([^}]+)\}/g, "$1")}`,
    {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      ...(body === undefined ? {} : { body }),
    },
  );
}

async function code(response: Response): Promise<string | undefined> {
  if (response.status < 400 || response.status === 500) return undefined;
  const text = await response.text();
  try {
    return (JSON.parse(text) as { error?: { code?: string } }).error?.code;
  } catch {
    return undefined;
  }
}

describe("the routes' doors", () => {
  it("are open on health and the session alone", () => {
    expect(
      ROUTES.filter((route) => doorOf(route) === "open").map(named),
    ).toEqual([
      "GET /v1/health",
      "POST /v1/session",
      "GET /v1/session",
      "DELETE /v1/session",
    ]);
  });

  it("ask for a session on the routes that manage access tokens, sessions and accounts", () => {
    expect(
      ROUTES.filter((route) => doorOf(route) === "session").map(named),
    ).toEqual([
      "DELETE /v1/sessions",
      "GET /v1/tokens",
      "POST /v1/tokens",
      "DELETE /v1/tokens/{id}",
      "GET /v1/account-kinds",
      "GET /v1/accounts",
      "PUT /v1/accounts/{kind}/{name}",
      "DELETE /v1/accounts/{kind}/{name}",
    ]);
  });

  it("refuse a signed-out request on every route that is not open", async () => {
    const { app } = await guarded();

    for (const route of ROUTES) {
      const answered = await code(await app.request(request(route)));
      if (doorOf(route) === "open") {
        expect(answered, named(route)).not.toBe("unauthenticated");
      } else {
        expect(answered, named(route)).toBe("unauthenticated");
      }
    }
  });

  it("serve every route to an access token, refusing it only where a session is asked for", async () => {
    const { app, token } = await guarded();
    const bearer = { authorization: `Bearer ${token}` };

    for (const route of ROUTES) {
      const response = await app.request(request(route, bearer));
      const answered = await code(response);
      expect(response.status, named(route)).not.toBe(405);
      expect(answered, named(route)).not.toBe("unknown-route");
      expect(answered, named(route)).not.toBe("unauthenticated");
      if (doorOf(route) === "session") {
        expect(answered, named(route)).toBe("session-required");
      } else {
        expect(answered, named(route)).not.toBe("session-required");
      }
    }
  });
});

describe("serving the routes", () => {
  it("throws when a route in ROUTES is never served", () => {
    const app = new Hono<AppEnv>();
    const { serve, check } = serving(
      app,
      createAuth(
        createSqliteAuthStore({ file: ":memory:", synchronous: "off" }),
        {
          clock: systemClock,
          hashing: CHEAP_HASHING,
        },
      ),
      { secure: false, prefixed: false },
      false,
    );
    for (const route of ROUTES) {
      if (route !== healthRoute)
        serve(route, async (context) => context.body(null));
    }

    expect(check).toThrow("never served: GET /v1/health");
  });

  it("refuses a route whose door is written out by hand", () => {
    expect(() =>
      doorOf({ method: "get", path: "/v1/x", security: [...SESSION] }),
    ).toThrow("GET /v1/x declares no door");
    expect(() => doorOf({ method: "get", path: "/v1/x" })).toThrow(
      "declares no door",
    );
  });

  it("refuses to open a path a route behind the door shares", () => {
    const mixed = [
      healthRoute,
      { ...healthRoute, method: "post", security: SIGNED_IN },
    ] as unknown as Parameters<typeof openPaths>[0];

    expect(() => openPaths(mixed)).toThrow(
      "POST /v1/health is behind the door on an open path",
    );
  });
});
