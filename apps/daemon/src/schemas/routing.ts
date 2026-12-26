import "@hono/zod-openapi";
import { z } from "zod";

import { jsonObject } from "./json";

export const manualPlaceSchema = z
  .union([
    z.strictObject({
      destination: z.string().min(1).openapi({
        description:
          "A destination the item went to, carried there by hand. It counts as gone there for the destination filter.",
        example: "vault",
      }),
    }),
    z.strictObject({
      words: z.string().regex(/\S/).openapi({
        description:
          "Where it went, in the person's own words; not only spaces.",
        example: "Apple Notes",
      }),
    }),
  ])
  .openapi("ManualPlace");

export const markProcessedRequestSchema = z
  .strictObject({
    place: manualPlaceSchema.optional().openapi({
      description: "Where the item went. Absent is a mark by hand.",
    }),
    note: z.string().min(1).optional().openapi({
      description: "Anything else the person has to say about it.",
      example: "margins of p.12",
    }),
  })
  .openapi("ManualMark");

/** Without the bytes, which are their own fetch and may be large. */
const outputSchema = z
  .object({
    content: z
      .object({
        /** The same hash the output fetch answers as its `ETag`. */
        blob: z.string(),
        mediaType: z.string(),
      })
      .optional()
      .openapi({
        description:
          "Present where there are bytes to read at `/v1/routing/{record}/output`.",
        example: { blob: "e3b0c44298fc1c14...", mediaType: "text/markdown" },
      }),
    note: z.string().optional().openapi({
      description:
        "What the destination could not carry, in its own words. Free prose: nothing parses it.",
      example: "the two pictures were not carried",
    }),
  })
  .openapi("DeliveryOutput");

export const routingRecordSchema = z
  .object({
    id: z.string(),
    item: z.string(),
    target: z.union([
      z.object({
        kind: z.literal("destination"),
        destination: z.string(),
        capability: z.string(),
        /** What the capability was pointed at, in its own terms. */
        arguments: jsonObject,
        /** The words this delivery carried, where they were not the capture's. */
        content: jsonObject.optional(),
      }),
      z.object({
        kind: z.literal("user"),
        /** Absent is a mark by hand. */
        place: manualPlaceSchema.optional(),
        note: z.string().optional(),
      }),
    ]),
    /**
     * Where the decision came from a routing template, which the record names,
     * and whether the trigger tag made it — a decision a person made with the
     * item in front of them and one a tag made are the same delivery and not
     * the same act. Absent where a person made the decision by hand.
     */
    applied: z
      .object({
        template: z.string(),
        firedByTag: z.boolean(),
        batch: z.string().optional(),
      })
      .optional()
      .openapi({
        description:
          "The routing template this decision came from, whether its trigger tag applied it, and the batch whose tag did. Absent for a decision made by hand.",
      }),
    /** A pending record is a delivery that has not landed; anything else has. */
    state: z.enum(["pending", "delivered"]),
    at: z.string(),
    /** Best-effort: where the item once went, never where it is. */
    pointer: z.string().optional(),
    /** Each thing the delivery made, where it made several and the pointer names what holds them. */
    pointers: z.array(z.string()).optional(),
    /** A link to the same place, where the destination could offer one. */
    url: z.string().optional(),
    output: outputSchema.optional(),
    withdrawnAt: z.string().optional().openapi({
      description:
        "When a person said this delivery no longer stands. The record stays, and counts for nothing the item's routing decides.",
    }),
  })
  .openapi("RoutingRecord");

/** A decision just made: pending, and due when its window closes. */
export const routedRecordSchema = routingRecordSchema
  .extend({
    until: z.string().openapi({
      description:
        "When the undo window closes and the delivery comes due. Cancelling before then calls it off before anything is attempted.",
    }),
  })
  .openapi("RoutedRecord");

export const presenceSchema = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("present"),
      /** Of `of`, where the record names several things. */
      found: z.number().int(),
      of: z.number().int(),
    }),
    z.object({ kind: z.literal("absent") }),
    z.object({ kind: z.literal("unknown"), detail: z.string().optional() }),
  ])
  .openapi("Presence");

export const routingRecordsSchema = z
  .object({ values: z.array(routingRecordSchema) })
  .openapi("RoutingRecords");

/**
 * The words one delivery carries in place of the capture's. On both forms: a
 * template says where an item goes and never what it says, so a rewrite is the
 * request's rather than the template's, and a decision made from one may carry
 * both.
 */
const routeContent = jsonObject.optional().openapi({
  description:
    "What this delivery says, in place of the item's own payload content. Must satisfy the item's payload type's `contentSchema`. Absent means the item's own words; the item is never changed either way.",
  example: { text: "a thought, tidied" },
});

/** Values for a template's asked arguments, by field. Taken literally, never expanded. */
export const suppliedArgumentsSchema = z
  .record(z.string(), z.string())
  .openapi("SuppliedArguments", {
    description:
      "Values for the template's asked arguments, by field name. Taken literally rather than expanded; a blank one falls back to the default. A field the template does not ask for is refused.",
    example: { heading: "Next" },
  });

/**
 * One route, two bodies, because it is one decision either way: a destination
 * with its capability and arguments, or a template that already holds all
 * three. A template's arguments are expanded when the decision is made, so the
 * record carries a place a person can read.
 */
export const routeRequestSchema = z
  .union([
    z.strictObject({
      destination: z.string().min(1).openapi({
        description: "One of the ids `GET /v1/destinations` reports.",
        example: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
      }),
      capability: z.string().min(1).openapi({
        description: "One the destination declared. Anything else is refused.",
        example: "create",
      }),
      arguments: jsonObject.openapi({
        description:
          "What the capability is pointed at, in its own terms. Must satisfy the capability's `argumentsSchema`.",
        example: { directory: "inbox", filename: "a-thought.md" },
      }),
      content: routeContent,
    }),
    z.strictObject({
      template: z.string().min(1).openapi({
        description: "One of the ids `GET /v1/templates` reports.",
        example: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
      }),
      arguments: suppliedArgumentsSchema.optional(),
      content: routeContent,
    }),
  ])
  .openapi("RouteRequest");

export const capabilitySchema = z
  .object({
    name: z.string(),
    accepts: z.array(z.string()),
    /** JSON Schema: the whole of what a client needs to build the arguments. */
    argumentsSchema: jsonObject,
  })
  .openapi("Capability");

/** Indicative, never binding: the delivery converts again when it runs. */
export const previewSchema = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("previewed"),
      content: z
        .object({
          mediaType: z.string(),
          /** Absent where the media type is not one this route can put in JSON. */
          text: z.string().optional(),
          /** True where the preview was longer than this daemon inlines. */
          truncated: z.boolean(),
        })
        .optional(),
      /** What the destination says it would not carry. Free prose. */
      note: z.string().optional(),
    }),
    z.object({ kind: z.literal("rejected"), detail: z.string() }),
    z.object({ kind: z.literal("unreachable"), detail: z.string() }),
    z.object({ kind: z.literal("not-offered") }),
  ])
  .openapi("RoutingPreview");

export const markWordsSchema = z
  .object({
    places: z.array(
      z.object({
        /** The words, as a mark said them. */
        value: z.string(),
        /** How many marks said them. */
        uses: z.number().int(),
        /** When the last of them was made. */
        lastAt: z.string(),
      }),
    ),
    /** True where the pool held more than it answered. */
    truncated: z.boolean(),
  })
  .openapi("MarkWords");
