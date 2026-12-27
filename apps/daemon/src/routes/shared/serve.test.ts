import type { Clock, Timestamp } from "@notemap/core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";

import { createAuth } from "../../auth";
import { createSqliteAuthStore } from "../../auth/store";
import { CHEAP_HASHING } from "../../testing/hashing";
import type { AppEnv } from "../../types";
import { doorOf, OPEN, SESSION, SIGNED_IN } from "./security";
import { openPaths, serving } from "./serve";

const systemClock: Clock = {
  now: () => new Date().toISOString() as Timestamp,
};

const health = {
  method: "get",
  path: "/v1/health",
  security: OPEN,
  responses: {},
} as const;
const tokens = {
  method: "get",
  path: "/v1/tokens",
  security: SESSION,
  responses: {},
} as const;

describe("serving the routes", () => {
  it("throws when a route in the list is never served", () => {
    const app = new Hono<AppEnv>();
    const { serve, check } = serving(
      app,
      [health, tokens],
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
    serve(tokens, async (context) => context.body(null));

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
    const mixed = [health, { ...health, method: "post", security: SIGNED_IN }];

    expect(() => openPaths(mixed)).toThrow(
      "POST /v1/health is behind the door on an open path",
    );
  });
});
