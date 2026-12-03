import type { Supplied } from "@notemap/capture";

const PREFIX = "asked:";

/** A form field's id for one tag's one field. JSON, since a tag may hold any character. */
export function fieldId(tag: string, field: string): string {
  return `${PREFIX}${JSON.stringify([tag, field])}`;
}

/**
 * What the form gave, for the tags still chosen and the fields given anything.
 * An empty one is left out, which is the default the pool fills in.
 */
export function suppliedFrom(
  values: Readonly<Record<string, unknown>>,
  tags: readonly string[],
): Supplied {
  const given: Record<string, Record<string, string>> = {};
  for (const [id, value] of Object.entries(values)) {
    if (!id.startsWith(PREFIX) || typeof value !== "string") continue;
    const [tag, field] = JSON.parse(id.slice(PREFIX.length)) as [
      string,
      string,
    ];
    if (!tags.includes(tag) || value.trim() === "") continue;
    given[tag] = { ...given[tag], [field]: value.trim() };
  }
  return given;
}
