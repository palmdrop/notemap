/**
 * What to offer for what was typed: those starting with it, then those
 * holding it anywhere, leaving out what is already taken. Nothing typed
 * offers the first few.
 */
export function suggested(
  offered: readonly string[],
  typed: string,
  taken: readonly string[] = [],
  most = 6,
): readonly string[] {
  const free = offered.filter((one) => !taken.includes(one));
  const looked = typed.trim().toLowerCase();
  if (looked === "") return free.slice(0, most);

  const starting = free.filter((one) => one.toLowerCase().startsWith(looked));
  const holding = free.filter(
    (one) => !starting.includes(one) && one.toLowerCase().includes(looked),
  );
  return [...starting, ...holding].slice(0, most);
}
