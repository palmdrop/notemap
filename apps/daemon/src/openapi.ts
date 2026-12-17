import { fileURLToPath } from "node:url";

import { OpenAPIHono } from "@hono/zod-openapi";

import { ROUTES } from "./routes/definitions";
import { SECURITY_SCHEMES } from "./routes/definitions/security";

export const OPENAPI_FILE = fileURLToPath(
  new URL("../openapi.json", import.meta.url),
);

const INFO = {
  openapi: "3.1.0",
  info: {
    title: "notemap",
    version: "1",
    description:
      "notemap's /v1 surface. Binds to localhost by default. A daemon with a credential answers a route only to the requests its `security` lets through; one with none is open.",
  },
} as const;

/** Derived from the route definitions alone, so no pool is needed to describe them. */
export function openApiDocument(): object {
  const registry = new OpenAPIHono();
  for (const [name, scheme] of Object.entries(SECURITY_SCHEMES)) {
    registry.openAPIRegistry.registerComponent("securitySchemes", name, scheme);
  }
  for (const route of ROUTES) registry.openAPIRegistry.registerPath(route);
  return registry.getOpenAPI31Document(INFO);
}
