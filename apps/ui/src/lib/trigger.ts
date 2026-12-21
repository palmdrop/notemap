/** Where every trigger tag lives. A tag under it that no template declares is ordinary. */
export const TRIGGER_NAMESPACE = "route/";

/** What a trigger tag is called where it is drawn as one: its name without the namespace. */
export function triggerName(tag: string): string {
  return tag.startsWith(TRIGGER_NAMESPACE)
    ? tag.slice(TRIGGER_NAMESPACE.length)
    : tag;
}
