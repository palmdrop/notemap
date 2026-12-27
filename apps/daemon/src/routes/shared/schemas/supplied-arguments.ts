import "@hono/zod-openapi";
import { z } from "zod";

/** Values for a template's asked arguments, by field. Taken literally, never expanded. */
export const suppliedArgumentsSchema = z
  .record(z.string(), z.string())
  .openapi("SuppliedArguments", {
    description:
      "Values for the template's asked arguments, by field name. Taken literally rather than expanded; a blank one falls back to the default. A field the template does not ask for is refused.",
    example: { heading: "Next" },
  });
