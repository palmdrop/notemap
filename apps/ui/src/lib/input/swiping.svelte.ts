import { untrack } from "svelte";

import { duration } from "../motion/motion";
import {
  FLICK_WINDOW,
  flickOf,
  glideMs,
  readingOf,
  speedOf,
  type Reading,
  type Sample,
} from "./swipe";
import { swiped } from "./swiped.svelte";

/** One that starts within the edge's 24px is the system's back gesture, not the row's. */
const EDGE = 24;
/** How far a swipe goes before letting go of it opens what it uncovered. */
export const ENOUGH = 80;

type Swipe = {
  readonly from: Sample;
  readonly base: number;
  readonly dx: number;
  readonly reading: Reading;
  /** Where the finger was when it became a swipe: the row moves from there, not with a jump. */
  readonly follows?: number;
  /** The start, and the moments the flick is read from. */
  readonly samples: readonly Sample[];
};

export type SwipingOf = {
  readonly id: () => string;
  /** Whether a touch may move the row at all. */
  readonly swipes: () => boolean;
  /** Whether a swipe right stands the row open on its actions. */
  readonly shelves: () => boolean;
  /** How far a row swiped right stands open. */
  readonly shelf: number;
  /** A swipe left far enough, or flicked. */
  readonly onroute: () => void;
  /** The touch has been told apart as a swipe or a scroll. */
  readonly ondecided?: () => void;
};

/**
 * A swipe left on a row opens the quick route, the row following the finger.
 * Where it shelves, a swipe right stands the row open on Manual and Discard,
 * until one is taken, the row is tapped or the list moves. A touch read as a
 * scroll leaves the row where it is until it lifts.
 */
export class Swiping {
  #of: SwipingOf;
  #swipe = $state<Swipe | undefined>(undefined);
  /** How long the glide to rest takes, timed as the row is let go. */
  #glideFor = $state<number | undefined>(undefined);
  /** Where a row let go set out from: what it uncovered stays under it until it is home. */
  #gliding = $state<number | undefined>(undefined);
  #rested = 0;
  #glided: ReturnType<typeof setTimeout> | undefined;
  #timed: ReturnType<typeof setTimeout> | undefined;
  /** A tap on one row while another stands open only puts that one back. */
  #swallowing = false;

  readonly shelved = $derived.by(
    () => this.#of.shelves() && swiped.id === this.#of.id(),
  );
  readonly offset = $derived.by(
    () => this.#swipe?.dx ?? (this.shelved ? this.#of.shelf : 0),
  );
  /** How far what is under the row shows: the offset, or where a glide home set out from. */
  readonly uncovers = $derived.by(() =>
    this.offset !== 0 ? this.offset : (this.#gliding ?? 0),
  );
  readonly moving = $derived(this.#swipe !== undefined);
  readonly glide = $derived(
    this.#glideFor === undefined ? undefined : `${String(this.#glideFor)}ms`,
  );

  constructor(of: SwipingOf) {
    this.#of = of;

    $effect.pre(() => {
      const now = this.offset;
      const was = this.#rested;
      this.#rested = now;
      untrack(() => {
        clearTimeout(this.#glided);
        const home =
          now === 0 &&
          was !== 0 &&
          this.#swipe === undefined &&
          duration("long") > 0;
        this.#gliding = home ? was : undefined;
        if (home) {
          this.#glided = setTimeout(
            () => (this.#gliding = undefined),
            this.#glideFor ?? duration("long"),
          );
        }
      });
    });

    $effect(() => () => {
      clearTimeout(this.#glided);
      clearTimeout(this.#timed);
    });
  }

  start(event: PointerEvent): void {
    if (!this.#of.swipes() || event.pointerType === "mouse") return;
    this.#swallowing = swiped.id !== undefined && !this.shelved;
    if (this.#swallowing) swiped.shut();
    const x = event.clientX;
    if (x < EDGE || x > window.innerWidth - EDGE) return;
    const base = this.shelved ? this.#of.shelf : 0;
    const from = sampled(event);
    this.#swipe = {
      from,
      base,
      dx: base,
      reading: "undecided",
      samples: [from],
    };
  }

  move(event: PointerEvent): void {
    const swipe = this.#swipe;
    if (swipe === undefined || swipe.reading === "scroll") return;
    const at = sampled(event);
    const reading =
      swipe.reading === "undecided" ? readingOf(swipe.from, at) : swipe.reading;
    if (reading !== "undecided") this.#of.ondecided?.();
    if (reading === "scroll") {
      this.#swipe = { ...swipe, reading, dx: swipe.base };
      return;
    }
    const samples = [
      swipe.from,
      ...swipe.samples.slice(1).filter((one) => one.t >= at.t - FLICK_WINDOW),
      at,
    ];
    if (reading === "undecided") {
      this.#swipe = { ...swipe, samples };
      return;
    }
    const follows = swipe.follows ?? at.x;
    const moved = at.x - follows;
    this.#swipe = {
      ...swipe,
      reading,
      follows,
      samples,
      // From an open row a drag left only puts it back.
      dx: Math.max(
        swipe.base > 0 ? 0 : -Infinity,
        Math.min(this.#of.shelves() ? this.#of.shelf : 0, swipe.base + moved),
      ),
    };
  }

  end(): void {
    const was = this.#swipe;
    this.#swipe = undefined;
    if (was === undefined) return;
    const shelves = this.#of.shelves();
    const flick = was.reading === "swipe" ? flickOf(was.samples) : 0;
    const open = was.base > 0;
    if (was.dx <= -ENOUGH || (!open && flick === -1)) {
      swiped.shut();
      this.#of.onroute();
    } else if (
      shelves &&
      flick !== -1 &&
      (flick === 1 || was.dx >= was.base + (open ? -ENOUGH : ENOUGH))
    ) {
      swiped.open(this.#of.id());
    } else if (this.shelved) {
      swiped.shut();
    }
    const rest = shelves && swiped.id === this.#of.id() ? this.#of.shelf : 0;
    const glideFor = glideMs(rest - was.dx, speedOf(was.samples));
    this.#glideFor = glideFor;
    clearTimeout(this.#timed);
    this.#timed = setTimeout(() => (this.#glideFor = undefined), glideFor);
  }

  /** The touch is no longer the row's: a hold took it, or the browser did. */
  cancel(): void {
    this.#swipe = undefined;
  }

  /** A tap while a row stands open puts it back, and opens nothing. */
  readonly clicked = (event: MouseEvent): void => {
    if (!this.shelved && !this.#swallowing) return;
    event.stopPropagation();
    event.preventDefault();
    this.#swallowing = false;
    swiped.shut();
  };
}

function sampled(event: PointerEvent): Sample {
  return { x: event.clientX, y: event.clientY, t: event.timeStamp };
}
