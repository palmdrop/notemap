import type { Context } from "hono";
import type { z } from "zod";

import { MAX_JSON_BODY_BYTES } from "../constants";
import { toSchemaIssues } from "../errors/envelope-issues";
import type { DaemonRefusal } from "../types";

export type ReadBody<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly refusal: DaemonRefusal };

export type ReadText =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly refusal: DaemonRefusal };

/**
 * The size is counted as the bytes arrive: `Content-Length` is a claim, and a
 * chunked body makes none. A length claimed over the cap is refused unread;
 * without one, the cap plus one chunk is read before the rest is abandoned.
 */
export async function readText(context: Context): Promise<ReadText> {
  const refusal: DaemonRefusal = {
    kind: "body-too-large",
    max: MAX_JSON_BODY_BYTES,
  };

  const claimed = Number(context.req.header("content-length"));
  if (claimed > MAX_JSON_BODY_BYTES) return { ok: false, refusal };

  const body = context.req.raw.body;
  if (body === null) return { ok: true, text: "" };

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      size += value.byteLength;
      if (size > MAX_JSON_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, refusal };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return { ok: true, text: new TextDecoder().decode(Buffer.concat(chunks)) };
}

/**
 * An empty body is read as `{}` rather than refused. Capture does not use this:
 * its body is mandatory, and an empty one is malformed rather than absent.
 */
export async function readBody<T>(
  context: Context,
  schema: z.ZodType<T>,
): Promise<ReadBody<T>> {
  const read = await readText(context);
  if (!read.ok) return read;
  const raw = read.text;

  let body: unknown = {};
  if (raw.trim() !== "") {
    try {
      body = JSON.parse(raw);
    } catch {
      return { ok: false, refusal: { kind: "malformed-json" } };
    }
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      refusal: {
        kind: "malformed-envelope",
        issues: toSchemaIssues(parsed.error.issues, body),
      },
    };
  }

  return { ok: true, value: parsed.data };
}
