import "@hono/zod-openapi";
import { z } from "zod";

import { MAX_BATCH } from "../constants";
import { itemSchema } from "../routes/shared/schemas/item";
import { manualPlaceSchema } from "../routes/shared/schemas/manual-place";
import { suppliedArgumentsSchema } from "../routes/shared/schemas/supplied-arguments";

const tagAction = z
  .strictObject({
    kind: z.literal("tag"),
    tag: z.string(),
    arguments: suppliedArgumentsSchema.optional().openapi({
      description:
        "Values for the asked arguments of the template the tag applies, the same for every item. Ignored where it applies none.",
    }),
  })
  .openapi("BatchTagAction", {
    description:
      "Adds the tag to each item. A trigger tag applies its template to each.",
  });

const untagAction = z
  .strictObject({ kind: z.literal("untag"), tag: z.string() })
  .openapi("BatchUntagAction");

const archiveAction = z
  .strictObject({
    kind: z.literal("archive"),
    reason: z.string().min(1).optional(),
  })
  .openapi("BatchArchiveAction");

const unarchiveAction = z
  .strictObject({ kind: z.literal("unarchive") })
  .openapi("BatchUnarchiveAction");

const markAction = z
  .strictObject({
    kind: z.literal("mark"),
    place: manualPlaceSchema.optional(),
    note: z.string().min(1).optional(),
  })
  .openapi("BatchMarkAction", {
    description:
      "Marks each item Manual, every mark saying the same place and note, as `mark-processed` would. Sent again, a batch answers the marks it made the first time; an item another Manual mark already holds is skipped.",
  });

export const batchRequestSchema = z
  .strictObject({
    batch: z.string().min(1).openapi({
      description:
        "The batch's id, made by the client. Every log entry the batch writes carries it, and a resend carries the same one.",
    }),
    items: z
      .array(z.string().min(1))
      .min(1)
      .openapi({
        description: `At most ${MAX_BATCH}, and an id named twice is acted on once.`,
      }),
    action: z.discriminatedUnion("kind", [
      tagAction,
      untagAction,
      archiveAction,
      unarchiveAction,
      markAction,
    ]),
  })
  .openapi("BatchRequest");

const error = z.looseObject({ code: z.string() }).openapi({
  description: "The refusal, as the single route would have answered it.",
});

const batchOutcomeSchema = z
  .discriminatedUnion("outcome", [
    z.object({
      id: z.string(),
      outcome: z.literal("reserved"),
      record: z.string().openapi({
        description:
          "The reservation this batch's trigger tag made on the item, which cancelling calls off. Sent again, a batch answers the one it made the first time.",
      }),
      item: itemSchema,
    }),
    z.object({
      id: z.string(),
      outcome: z.literal("manual"),
      record: z.string().openapi({
        description:
          "The Manual mark made on the item, which cancelling takes back.",
      }),
      item: itemSchema,
    }),
    z.object({
      id: z.string(),
      outcome: z.enum(["tagged", "untagged", "archived", "unarchived"]),
      item: itemSchema,
    }),
    z.object({
      id: z.string(),
      outcome: z.literal("skipped").openapi({
        description:
          "Nothing changed: the item was already as asked, the template had already filed it, or another Manual mark already held it.",
      }),
      item: itemSchema,
    }),
    z.object({
      id: z.string(),
      outcome: z.literal("refused"),
      error,
    }),
  ])
  .openapi("BatchOutcome");

export const batchAnswerSchema = z
  .object({
    batch: z.string(),
    values: z.array(batchOutcomeSchema),
  })
  .openapi("BatchAnswer");

export const cancelManyRequestSchema = z
  .strictObject({
    records: z
      .array(z.string().min(1))
      .min(1)
      .openapi({ description: `At most ${MAX_BATCH}.` }),
  })
  .openapi("CancelManyRequest");

export const cancelManyAnswerSchema = z
  .object({
    values: z.array(
      z.discriminatedUnion("outcome", [
        z.object({
          record: z.string(),
          outcome: z.literal("cancelled"),
          item: itemSchema.openapi({
            description:
              "The item as it now stands, back in the queue, with the trigger tag given back.",
          }),
        }),
        z.object({
          record: z.string(),
          outcome: z.literal("refused"),
          error,
        }),
      ]),
    ),
  })
  .openapi("CancelManyAnswer");
