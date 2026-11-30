/** Where a finger was, and when, in the pointer's own clock. */
export type Sample = {
  readonly x: number;
  readonly y: number;
  readonly t: number;
};

/** What a touch on a row is: not yet known, a swipe of the row, or a scroll of the list. */
export type Reading = "undecided" | "swipe" | "scroll";

/** How far a finger goes before what it is doing is decided. */
export const SLOP = 10;
/** How much more sideways than up or down a swipe has to be. */
export const SIDEWAYS = 2;
/** Fast enough to be a flick, in px/ms: a deliberate one, not a scroll's drift. */
export const FLICK_SPEED = 0.6;
/** A flick goes at least this far, so a twitch is never one. */
export const FLICK_TRAVEL = 30;
/** How much of the end of a touch its speed is read from, in ms. */
export const FLICK_WINDOW = 100;

/**
 * Decided once, at the slop, and kept until the finger lifts: a scroll that
 * drifts sideways stays a scroll, and a swipe that drifts up stays a swipe.
 */
export function readingOf(from: Sample, at: Sample): Reading {
  const dx = Math.abs(at.x - from.x);
  const dy = Math.abs(at.y - from.y);
  if (Math.hypot(dx, dy) < SLOP) return "undecided";
  return dx >= SIDEWAYS * dy ? "swipe" : "scroll";
}

/**
 * Which way a swipe was flicked as it ended, `0` for none. Its speed is read
 * from its last moments, and has to agree with the way it went overall, so a
 * swipe pulled back before release is not flung forward.
 */
export function flickOf(samples: readonly Sample[]): -1 | 0 | 1 {
  const first = samples[0];
  const last = samples.at(-1);
  if (first === undefined || last === undefined) return 0;

  const travel = last.x - first.x;
  if (Math.abs(travel) < FLICK_TRAVEL) return 0;

  const since = samples.find((one) => one.t >= last.t - FLICK_WINDOW) ?? first;
  const elapsed = last.t - since.t;
  if (elapsed <= 0) return 0;

  const speed = (last.x - since.x) / elapsed;
  if (Math.abs(speed) < FLICK_SPEED || Math.sign(speed) !== Math.sign(travel)) {
    return 0;
  }
  return travel < 0 ? -1 : 1;
}
