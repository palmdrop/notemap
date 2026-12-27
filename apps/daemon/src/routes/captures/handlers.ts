import type { Pool } from "@notemap/core";

import { toSchemaIssues } from "../shared/envelope-issues";
import { errorBody, statusIn } from "../shared/statuses";
import { CAPTURE_STATUS } from "./statuses";
import { captureEnvelopeSchema, toEnvelope } from "../shared/schemas/envelope";
import { readText } from "../../utils/body";
import type { captureRoute } from "./routes";
import type { Answer } from "../shared/sending";

export function captureHandler(pool: Pool): Answer<typeof captureRoute> {
  return async (context, { send, refuse }) => {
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
      return send(
        statusIn(CAPTURE_STATUS, result.refusal),
        errorBody(result.refusal),
      );
    }

    const outcome = result.value;
    if (outcome.kind === "already-captured") return send(200, outcome);

    return send(201, outcome, {
      location: `/v1/items/${encodeURIComponent(outcome.item.id)}`,
    });
  };
}
