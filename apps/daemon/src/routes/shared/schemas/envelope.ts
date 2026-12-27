import "@hono/zod-openapi";
import { z } from "zod";

import type {
  CaptureEnvelope,
  EditEnvelope,
  ItemId,
  SourceId,
  TagName,
} from "@notemap/core";

import { editEnvelopeSchema, payloadSchema, toPayload } from "./item";
import { suppliedArgumentsSchema } from "./supplied-arguments";
import { instant, toTimestamp } from "./timestamp";

/**
 * Strict: an unrecognised key is a client's typo, and a silently dropped
 * `capturedat` files the capture at the wrong time forever.
 */
export const captureEnvelopeSchema = z
  .strictObject({
    id: z.string().min(1).optional(),
    source: z.string().min(1),
    sourceItemId: z.string().min(1),
    capturedAt: instant,
    /** Minutes east of UTC where it was made; a browser is the only thing that knows. */
    utcOffset: z.number().int().min(-1440).max(1440).optional(),
    payload: payloadSchema,
    tags: z.array(z.string().min(1)).optional(),
    /** By trigger tag: values for the asked arguments of the template it fires. */
    arguments: z
      .record(z.string(), suppliedArgumentsSchema)
      .optional()
      .openapi({
        description:
          "Values for the asked arguments of the templates the capture's trigger tags fire, keyed by tag.",
        example: { "route/todo": { heading: "Next" } },
      }),
    continues: z.string().min(1).optional().openapi({
      description:
        "The head of a line this source diverged from, which the capture continues.",
    }),
  })
  .openapi("CaptureEnvelope");

/**
 * Where an untrusted body becomes a domain value. Written out field by field so
 * a field core adds fails to compile rather than silently never arriving.
 */
export function toEnvelope(
  parsed: z.infer<typeof captureEnvelopeSchema>,
): CaptureEnvelope {
  return {
    ...(parsed.id === undefined ? {} : { id: parsed.id as ItemId }),
    source: parsed.source as SourceId,
    sourceItemId: parsed.sourceItemId,
    capturedAt: toTimestamp(parsed.capturedAt),
    ...(parsed.utcOffset === undefined ? {} : { utcOffset: parsed.utcOffset }),
    payload: toPayload(parsed.payload),
    ...(parsed.tags === undefined ? {} : { tags: parsed.tags as TagName[] }),
    ...(parsed.arguments === undefined ? {} : { arguments: parsed.arguments }),
    ...(parsed.continues === undefined
      ? {}
      : { continues: parsed.continues as ItemId }),
  };
}

export function toEditEnvelope(
  parsed: z.infer<typeof editEnvelopeSchema>,
): EditEnvelope {
  return {
    source: parsed.source as SourceId,
    sourceItemId: parsed.sourceItemId,
    payload: toPayload(parsed.payload),
  };
}
