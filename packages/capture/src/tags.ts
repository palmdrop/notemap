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
