export const EXIT = {
  done: 0,
  /** Nothing was held. */
  nothing: 1,
  /** Used wrongly, or not configured. */
  usage: 2,
  /** Held, but not sent. */
  waiting: 3,
} as const;

/** Said to the person as it is, and exits 2. */
export class UsageError extends Error {}
