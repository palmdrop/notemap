import { createSubscriber } from "svelte/reactivity";

const LOOKED_AT_EVERY = 60_000;

const dayOf = (millis: number) => new Date(millis).toDateString();

// Readers are woken when the local day turns, not every minute the clock is
// looked at: a list's bands are drawn again only when their words can change.
const turned = createSubscriber((update) => {
  let held = dayOf(Date.now());
  const ticking = setInterval(() => {
    const now = dayOf(Date.now());
    if (now === held) return;
    held = now;
    update();
  }, LOOKED_AT_EVERY);
  return () => clearInterval(ticking);
});

/** Now, read reactively: whatever reads it is drawn again once the day turns. */
export const today = {
  get now(): number {
    turned();
    return Date.now();
  },
};
