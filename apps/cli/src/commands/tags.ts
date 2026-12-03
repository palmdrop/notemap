import type { RoutingTemplate, TagUse } from "@notemap/client";

import { EXIT, UsageError } from "#system/exit";

import type { Context } from "./context";

/**
 * The tags in use as the pool last counted them, most used first, then the
 * trigger tags no item carries yet: one set up today has filed nothing.
 */
export function offered(
  inUse: readonly TagUse[],
  templates: readonly RoutingTemplate[],
): readonly string[] {
  const used = inUse.map((one) => one.name);
  const triggers = templates.flatMap((one) =>
    one.triggerTag === undefined || used.includes(one.triggerTag)
      ? []
      : [one.triggerTag],
  );
  return [...new Set([...used, ...triggers])];
}

export async function tags(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  if (argv.length > 0) throw new UsageError("tags takes nothing");
  const store = context.store();
  const [inUse, templates] = await Promise.all([
    store.readTags(),
    store.readTemplates(),
  ]);
  for (const name of offered(inUse, templates)) context.io.out(name);
  return EXIT.done;
}
