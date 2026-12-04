const FIRST_MS = 2_000;
const MOST_MS = 60_000;

/** The pause before trying again: two seconds, doubling to a minute. */
export function nextPause(previous: number | undefined): number {
  return previous === undefined ? FIRST_MS : Math.min(previous * 2, MOST_MS);
}

/** Every five minutes at most, the tags and templates are read again. */
export const REFRESH_MS = 5 * 60_000;

export function refreshDue(last: number | undefined, now: number): boolean {
  return last === undefined || now - last >= REFRESH_MS;
}
