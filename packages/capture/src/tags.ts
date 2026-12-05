import type { RoutingTemplate } from "@notemap/client";

/** What was picked and what was typed, comma separated, as one list without repeats. */
export function chosen(
  picked: readonly string[],
  typed: string,
): readonly string[] {
  const written = typed
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");

  return [...new Set([...picked, ...written])];
}

/**
 * The tags in use in the pool's order, then the trigger tags no item carries
 * yet: one set up today has filed nothing, and nothing has used it either.
 */
export function offered(
  inUse: readonly string[],
  templates: readonly RoutingTemplate[],
): readonly string[] {
  const triggers = templates.flatMap((one) =>
    one.triggerTag === undefined || inUse.includes(one.triggerTag)
      ? []
      : [one.triggerTag],
  );
  return [...new Set([...inUse, ...triggers])];
}
