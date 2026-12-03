import type { AskedField, Supplied } from "@notemap/capture";
import type { RoutingTemplate } from "@notemap/client";

/** The template a tag triggers, among those cached. */
export const triggeredBy = (
  tag: string,
  templates: readonly RoutingTemplate[],
): RoutingTemplate | undefined =>
  templates.find((one) => one.triggerTag === tag);

/**
 * What a trigger tag's template asks, as far as the cache can say: each field
 * under the template's own word for it, starting on its default. What the
 * destination says of a field is asked of the pool and arrives later.
 */
export function askedOffline(
  tag: string,
  template: RoutingTemplate,
): readonly AskedField[] {
  return Object.entries(template.asked ?? {}).map(([field, asked]) => {
    const held = template.arguments[field];
    return {
      tag,
      field,
      label: asked.label ?? field,
      ...(typeof held === "string" && held !== "" ? { default: held } : {}),
    };
  });
}

/** One field's key, unique across the tags chosen. */
export const keyOf = (field: Pick<AskedField, "tag" | "field">): string =>
  JSON.stringify([field.tag, field.field]);

/** What was given, by tag and field, for the fields still asked; an empty one falls back to its default. */
export function suppliedFor(
  fields: readonly AskedField[],
  given: ReadonlyMap<string, string>,
): Supplied {
  const supplied: Record<string, Record<string, string>> = {};
  for (const one of fields) {
    const value = given.get(keyOf(one))?.trim() ?? "";
    if (value === "") continue;
    supplied[one.tag] = { ...supplied[one.tag], [one.field]: value };
  }
  return supplied;
}

/** The first field with neither a value nor a default, which the capture waits for. */
export function firstMissing(
  fields: readonly AskedField[],
  given: ReadonlyMap<string, string>,
): AskedField | undefined {
  return fields.find(
    (one) =>
      one.default === undefined && (given.get(keyOf(one))?.trim() ?? "") === "",
  );
}

/** The values a field offers: its schema's set, or what the destination holds. */
export const valuesOf = (field: AskedField): readonly string[] =>
  field.closed ?? field.listed?.map((entry) => entry.value) ?? [];
