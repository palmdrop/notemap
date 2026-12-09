import { search } from "@notemap/text";

/**
 * What to offer for what was typed, leaving out what is already taken.
 * Nothing typed offers the first few.
 */
export function suggested(
  offered: readonly string[],
  typed: string,
  taken: readonly string[] = [],
  most = 6,
): readonly string[] {
  const free = offered.filter((one) => !taken.includes(one));
  return search(free, typed.trim(), (one) => [one]).slice(0, most);
}
