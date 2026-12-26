import "@hono/zod-openapi";
import { z } from "zod";

import { ACTION_KINDS } from "@notemap/core";

import { jsonObject } from "../routes/shared/schemas/json";

/** Wider than a tag's agent: only the log records work notemap drives on nobody's behalf. */
const agent = z.union([
  z.object({ kind: z.literal("notemap") }),
  z.object({ kind: z.literal("person") }),
  z.object({ kind: z.literal("provider"), provider: z.string() }),
  z.object({ kind: z.literal("source"), source: z.string() }),
]);

const actionSchema = z
  .object({
    kind: z.enum(ACTION_KINDS),
    id: z.string(),
    subject: z.string().optional(),
    batch: z.string().optional().openapi({
      description:
        "The batch the action was part of, as the client that made the batch named it.",
    }),
    by: agent,
    at: z.string().openapi({
      description:
        "When the pool applied the action, which for a capture is its arrival.",
    }),
    detail: jsonObject.openapi({
      description: "Facts about what changed, shaped by the kind.",
    }),
  })
  .openapi("Action");

export const actionSliceSchema = z
  .object({
    values: z.array(actionSchema),
    next: z.string().optional().openapi({
      description:
        "A ready-to-fetch relative URL for the next page, carrying the filter. Absent on the last page.",
      example: "/v1/actions?order=newest-first&limit=50&after=...",
    }),
  })
  .openapi("ActionSlice");
