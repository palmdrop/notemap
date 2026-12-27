import "@hono/zod-openapi";
import { z } from "zod";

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
