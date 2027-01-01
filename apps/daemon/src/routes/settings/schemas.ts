import "@hono/zod-openapi";
import { z } from "zod";

/** Each command given another key than its default, by id: `null` is no key at all. */
const chosenKeysSchema = z
  .record(z.string(), z.string().nullable())
  .openapi("ChosenKeys");

const poolSettingSchema = z
  .object({
    name: z.string(),
    value: z.union([z.boolean(), chosenKeysSchema]),
  })
  .openapi("PoolSetting");

export const poolSettingsSchema = z
  .object({ values: z.array(poolSettingSchema) })
  .openapi("PoolSettings");

/**
 * Every value is `unknown` here and checked by core against the setting's own
 * type: a schema that already typed it `boolean` would turn a wrong type into
 * a `400` this route never gets to answer as `pool-setting-invalid`.
 */
export const updatePoolSettingsRequestSchema = z
  .record(z.string().min(1), z.unknown())
  .refine((body) => Object.keys(body).length === 1, "exactly one pool setting")
  .openapi("UpdatePoolSettingsRequest");
