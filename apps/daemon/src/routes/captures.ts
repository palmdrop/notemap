import type { Context } from "hono";

import type { Pool } from "@notemap/core";

import { toSchemaIssues } from "../errors/envelope-issues";
import { captureStatus, errorBody } from "../errors/refusals";
import { captureEnvelopeSchema, toEnvelope } from "../schemas/envelope";
import { readText } from "../utils/body";
import { json, refuse } from "../utils/responses";

export function captureHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const read = await readText(context);
    if (!read.ok) return refuse(read.refusal);

    let body: unknown;
    try {
      body = JSON.parse(read.text);
    } catch {
      return refuse({ kind: "malformed-json" });
    }

    const parsed = captureEnvelopeSchema.safeParse(body);
    if (!parsed.success) {
      return refuse({
        kind: "malformed-envelope",
        issues: toSchemaIssues(parsed.error.issues, body),
      });
    }

    const result = await pool.capture(
      toEnvelope(parsed.data),
      context.req.raw.signal,
    );
    if (result.kind === "refused") {
      return json(errorBody(result.refusal), captureStatus(result.refusal));
    }

    const outcome = result.value;
    if (outcome.kind === "already-captured") return json(outcome, 200);

    return json(outcome, 201, {
      location: `/v1/items/${encodeURIComponent(outcome.item.id)}`,
    });
  };
}
