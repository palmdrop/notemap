import { z } from "zod";
import { JSON_MEDIA_TYPE, MAX_LIMIT } from "../../constants";
import { BODY_STATUS, KEY_STATUS, codesFor } from "../../errors/refusals";
import type { StatusMap } from "../../errors/refusals";
import { errorSchema } from "../../schemas/error";

export function errorResponse(
  description: string,
  status: number,
  ...maps: readonly StatusMap[]
) {
  return {
    description,
    content: {
      [JSON_MEDIA_TYPE]: { schema: errorSchema(codesFor(status, ...maps)) },
    },
  };
}

/** What a route reading no body answers a request that declares no JSON media type. */
export const notJson = errorResponse(
  "The request did not declare `application/json`.",
  415,
  BODY_STATUS,
);

export const pageQuery = z.object({
  order: z
    .string()
    .optional()
    .openapi({
      param: { name: "order", in: "query" },
      description: "`newest-first` (default) or `oldest-first`.",
      example: "newest-first",
    }),
  limit: z
    .string()
    .optional()
    .openapi({
      param: { name: "limit", in: "query" },
      description: `1–${MAX_LIMIT}. Defaults to 50. A larger value is refused, not clamped.`,
      example: "50",
    }),
  after: z
    .string()
    .optional()
    .openapi({
      param: { name: "after", in: "query" },
      description:
        "The position to continue from: `<at>,<id>`, or a bare instant as a coarse entry point.",
      example: "2026-08-08T09:00:00.000Z,0198f0c2-0000-7000-8000-000000000000",
    }),
});

export const tagFilterQuery = z.object({
  tag: z
    .array(z.string())
    .optional()
    .openapi({
      param: { name: "tag", in: "query", style: "form", explode: true },
      description:
        "Repeated once per tag; an item is read only where it carries every one. Each is trimmed, and one that trims to nothing is refused with `422 tag-invalid`. A tag no item carries answers nothing rather than a refusal.",
      example: ["kind/quote"],
    }),
});

export const wordsFilterQuery = z.object({
  words: z
    .string()
    .optional()
    .openapi({
      param: { name: "words", in: "query" },
      description:
        "What an item's own words must hold: its payload's text and its attachments' filenames. Split on whitespace, `-` and `_` into terms, every one of which must appear somewhere, inside a word too, without regard to case or accents. No phrases and no operators, and the surface keeps its own order. Over 200 UTF-16 code units, as sent, is refused with `422 words-too-long`; blank is no filter.",
      example: "bike rack",
    }),
});

export const sourceFilterQuery = z.object({
  source: z
    .array(z.string())
    .optional()
    .openapi({
      param: { name: "source", in: "query", style: "form", explode: true },
      description:
        "Repeated once per source id; an item is read where it was captured through any one of them. An empty one is refused with `422 bad-source`; one nothing came through answers nothing.",
      example: ["memos"],
    }),
});

export const pickQuery = z.object({
  by: z
    .string()
    .optional()
    .openapi({
      param: { name: "by", in: "query" },
      description:
        "`frecency` (default) or `name`. Frecency weighs every use by how long ago it was, halving every two weeks, and breaks a tie by name; `name` ignores case and accents. Anything else is refused with `422 bad-by`.",
      example: "name",
    }),
});

export const badPickKey = errorResponse(
  "The key was understood and refused.",
  422,
  KEY_STATUS,
);

export const itemId = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});
