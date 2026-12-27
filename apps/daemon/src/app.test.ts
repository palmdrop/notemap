import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Clock, Timestamp } from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import { createAuth } from "./auth";
import { createSqliteAuthStore } from "./auth/store";
import type { AuthStore } from "./auth/store/types";
import { MAX_JSON_BODY_BYTES } from "./constants";
import { ROUTES } from "./routes/routes";
import { doorOf } from "./routes/shared/security";
import { daemon, envelope, type Daemon } from "./testing/fixture";
import { CHEAP_HASHING } from "./testing/hashing";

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

function serving(...args: Parameters<typeof daemon>) {
  const host = daemon(...args);
  open.push(host);
  return host.app;
}

const body = (response: Response) => response.json() as Promise<never>;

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

describe("routing", () => {
  it("answers 404 unknown-route for a path that is not there", async () => {
    const app = serving();

    const response = await app.request("/v1/nothing");

    expect(response.status).toBe(404);
    expect(await body(response)).toEqual({
      error: { code: "unknown-route", path: "/v1/nothing" },
    });
  });

  it("answers 405 with Allow for a known path and the wrong method", async () => {
    const app = serving();

    const response = await app.request("/v1/feed", { method: "DELETE" });

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, OPTIONS");
    expect(await body(response)).toEqual({
      error: {
        code: "method-not-allowed",
        method: "DELETE",
        allow: ["GET", "OPTIONS"],
      },
    });
  });

  it("knows an item path is a known path", async () => {
    const app = serving();

    const response = await app.request("/v1/items/anything", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, OPTIONS");
  });
});

describe("OPTIONS", () => {
  it("answers a known path with 204 and the methods it allows", async () => {
    const app = serving();

    const response = await app.request("/v1/feed", { method: "OPTIONS" });

    expect(response.status).toBe(204);
    expect(response.headers.get("allow")).toBe("GET, OPTIONS");
  });

  it("answers an unknown path 404 rather than advertising nothing", async () => {
    const app = serving();

    const response = await app.request("/v1/nothing", { method: "OPTIONS" });

    expect(response.status).toBe(404);
    expect(await body(response)).toEqual({
      error: { code: "unknown-route", path: "/v1/nothing" },
    });
  });

  it("does not appear in Allow on a path that answers nothing", async () => {
    const app = serving();

    const response = await app.request("/v1/nothing", { method: "DELETE" });

    expect(response.status).toBe(404);
  });
});

describe("paths that only look like routes", () => {
  it("does not let a dot in a route path match any character", async () => {
    const app = serving();

    const response = await app.request("/v1/openapiXjson");

    expect(response.status).toBe(404);
    expect(await body(response)).toEqual({
      error: { code: "unknown-route", path: "/v1/openapiXjson" },
    });
  });

  it("still matches the real path", async () => {
    const app = serving();

    expect((await app.request("/v1/openapi.json")).status).toBe(200);
  });
});

describe("a JSON body over the cap", () => {
  const send = (app: ReturnType<typeof serving>, text: string, extra = {}) =>
    app.request("/v1/captures", {
      method: "POST",
      headers: { "content-type": "application/json", ...extra },
      body: text,
    });

  it("is refused 413 body-too-large, naming the cap, without being parsed", async () => {
    const app = serving();

    const response = await send(app, " ".repeat(MAX_JSON_BODY_BYTES + 1));

    expect(response.status).toBe(413);
    expect(await body(response)).toEqual({
      error: { code: "body-too-large", max: MAX_JSON_BODY_BYTES },
    });
  });

  it("is refused on what Content-Length claims, before any of it is read", async () => {
    const app = serving();

    const response = await send(app, "{}", {
      "content-length": String(MAX_JSON_BODY_BYTES + 1),
    });

    expect(response.status).toBe(413);
  });

  it("is refused where the body is streamed with no length claimed", async () => {
    const app = serving();
    const chunk = new Uint8Array(MAX_JSON_BODY_BYTES / 2 + 1);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent === 2) return controller.close();
        sent += 1;
        controller.enqueue(chunk);
      },
    });

    const response = await app.request("/v1/captures", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit);

    expect(response.status).toBe(413);
  });

  it("accepts a capture whose body is exactly the cap", async () => {
    const app = serving();
    const bare = JSON.stringify(envelope({ text: "" }));
    const text = "x".repeat(MAX_JSON_BODY_BYTES - bare.length);
    const full = JSON.stringify(envelope({ text }));
    expect(new TextEncoder().encode(full).byteLength).toBe(MAX_JSON_BODY_BYTES);

    const response = await send(app, full);

    expect(response.status).toBe(201);
  });
});
