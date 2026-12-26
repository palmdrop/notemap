import { Hono } from "hono";
import { afterEach, describe, expect, it } from "vitest";

import type { Auth } from "../../auth/types";
import { captureMany, daemon, type Daemon } from "../../testing/fixture";
import type { AppEnv } from "../../types";
import { ResponseMismatch, undeclared } from "./checking";
import { healthRoute } from "../health/routes";
import type { Answer } from "./sending";
import { serving } from "./serve";

const open = { requiresCredentials: async () => false } as Auth;

function health(
  answer: Answer<typeof healthRoute>,
  checkResponses = true,
): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const { serve } = serving(
    app,
    open,
    { secure: false, prefixed: false },
    checkResponses,
  );
  serve(healthRoute, answer);
  app.onError((error) => {
    if (error instanceof ResponseMismatch) throw error;
    return new Response(null, { status: 500 });
  });
  return app;
}

describe("checking what a route sends", () => {
  it("lets through what the route declares", async () => {
    const app = health((context) => context.json({ version: "1" }, 200));

    expect((await app.request("/v1/health")).status).toBe(200);
  });

  it("refuses a field the schema does not name", async () => {
    const app = health((context) =>
      context.json({ version: "1", uptime: 3 }, 200),
    );

    await expect(app.request("/v1/health")).rejects.toThrow(
      "GET /v1/health 200: the schema does not name uptime",
    );
  });

  it("refuses a status the route does not list", async () => {
    const app = health((context) => context.json({ version: "1" }, 201));

    await expect(app.request("/v1/health")).rejects.toThrow(
      "GET /v1/health 201: the route lists no such status",
    );
  });

  it("refuses a body the schema does not parse", async () => {
    const app = health((context) => context.json({ pool: "p" }, 200));

    await expect(app.request("/v1/health")).rejects.toThrow(
      "GET /v1/health 200: the schema refuses the body",
    );
  });

  it("refuses a body that is not JSON", async () => {
    const app = health((context) => context.text("up", 200));

    await expect(app.request("/v1/health")).rejects.toThrow(
      "GET /v1/health 200: the body is not JSON: up",
    );
  });

  it("leaves a handler that threw to the error handler", async () => {
    const app = health(() => {
      throw new Error("a bug");
    });

    expect((await app.request("/v1/health")).status).toBe(500);
  });

  it("checks nothing when it is off", async () => {
    const app = health(
      (context) => context.json({ version: "1", uptime: 3 }, 201),
      false,
    );

    expect((await app.request("/v1/health")).status).toBe(201);
  });
});

describe("what the parse did not keep", () => {
  it("is named by its path, inside arrays too", () => {
    expect(
      undeclared(
        { values: [{ id: "a", extra: 1 }], next: "n" },
        { values: [{ id: "a" }] },
      ),
    ).toEqual(["values[0].extra", "next"]);
  });
});

describe("the app the fixture builds", () => {
  const open: Daemon[] = [];
  afterEach(async () => {
    await Promise.all(open.splice(0).map((it) => it.cleanup()));
  });

  it("throws a mismatch out of the request rather than answering 500", async () => {
    const host = daemon();
    open.push(host);
    const [id] = await captureMany(host.app, 1);
    const get = host.pool.items.get;
    host.pool.items.get = async (asked) => {
      const item = await get(asked);
      return item === undefined ? undefined : { ...item, uptime: 3 };
    };

    await expect(host.app.request(`/v1/items/${id}`)).rejects.toThrow(
      ResponseMismatch,
    );
  });
});
