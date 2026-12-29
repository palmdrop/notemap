import { onMount, tick, untrack } from "svelte";

/**
 * Whether the rows a list is about to draw or drop got there by a read — a
 * page, a re-read, the pool's first answer over the cache, the cache itself
 * filling an empty list — or by the list being read through something else —
 * a filter put on or taken off, an order turned — and so draw still. A read
 * starts and lands in the update that flips `loading`, another reading is one
 * that changes `through`, and a list going from nothing to something was
 * filled rather than added to — unless its nothing was the pool's own answer,
 * as a drained queue's is, when the first capture into it is a change — so
 * those updates and only those are still; every other change is one a person
 * should see move.
 */
export function moving(of: {
  readonly loading: () => boolean;
  /** What the list is read through, the same text for the same reading. */
  readonly through: () => string;
  readonly count: () => number;
  /** Whether what is drawn is the pool's own answer. */
  readonly answered?: () => boolean;
}): { readonly still: boolean } {
  const answered = of.answered ?? (() => false);
  let still = true;
  let was = untrack(of.loading);
  let read = untrack(of.through);
  let held = untrack(of.count);
  let settled = untrack(answered);

  function settle(): void {
    still = true;
    void tick().then(() => (still = false));
  }

  $effect.pre(() => {
    const now = of.loading();
    const reading = of.through();
    const size = of.count();
    const filled = held === 0 && size > 0 && !settled;
    const turned = now !== was || reading !== read;
    was = now;
    read = reading;
    held = size;
    settled = answered();
    if (filled || turned) settle();
  });

  onMount(settle);

  return {
    get still() {
      return still;
    },
  };
}
