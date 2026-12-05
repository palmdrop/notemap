/** A settings list, which stays where a person left it however the pool ranks it. */
export function byName<T extends { readonly name: string }>(
  list: readonly T[],
): readonly T[] {
  return [...list].sort(
    (a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
      a.name.localeCompare(b.name),
  );
}
