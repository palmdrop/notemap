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
/**
 * How much more sideways than up or down a swipe has to be: as much as the
 * browser asks before it declines to scroll a row that pans only up and down,
 * so every touch moves either the row or the list.
 */
export const SIDEWAYS = 1;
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

/** How fast the finger was going as it let go, in px/ms, signed; `0` where it cannot be read. */
export function speedOf(samples: readonly Sample[]): number {
  const last = samples.at(-1);
  if (last === undefined) return 0;
  const since = samples.find((one) => one.t >= last.t - FLICK_WINDOW) ?? last;
  const elapsed = last.t - since.t;
  return elapsed <= 0 ? 0 : (last.x - since.x) / elapsed;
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

  const speed = speedOf(samples);
  if (Math.abs(speed) < FLICK_SPEED || Math.sign(speed) !== Math.sign(travel)) {
    return 0;
  }
  return travel < 0 ? -1 : 1;
}

/** How steeply `--ease-glide` sets out: the speed it starts at, over the average. */
export const GLIDE_SLOPE = 4;
export const GLIDE_SHORTEST = 120;
export const GLIDE_LONGEST = 320;
const GLIDE_UNHURRIED = 240;

/**
 * How long a row let go takes to glide `distance` px to where it rests, so it
 * sets out at the speed the finger left it at and slows into place. A finger
 * still, or going the other way, gets an unhurried glide.
 */
export function glideMs(distance: number, speed: number): number {
  if (distance === 0) return GLIDE_SHORTEST;
  if (Math.sign(speed) !== Math.sign(distance)) return GLIDE_UNHURRIED;
  const ms = (GLIDE_SLOPE * Math.abs(distance)) / Math.abs(speed);
  return Math.min(GLIDE_LONGEST, Math.max(GLIDE_SHORTEST, Math.round(ms)));
}
