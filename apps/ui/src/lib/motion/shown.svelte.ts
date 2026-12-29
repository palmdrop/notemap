import { onMount, tick } from "svelte";

import { afterPaint } from "$lib/frame/painted";
import { begin } from "$lib/frame/under-way.svelte";

export type Shown = {
  /** Whether what was held back may be drawn. */
  readonly ready: boolean;
  /** Settled once it is drawn: a place in it can be scrolled to. */
  readonly drawn: Promise<void>;
};

/**
 * Holds a long list back until its surface has been on screen once, so a move
 * to it lands at once and says it is drawing, rather than standing still while
 * hundreds of rows are built. Called while a component is being set up.
 */
export function shownFirst(long: boolean): Shown {
  let ready = $state(!long);
  let settle: () => void = () => undefined;
  const drawn = new Promise<void>((done) => (settle = done));

  if (!long) settle();
  else {
    onMount(() => {
      const letGo = begin();
      const cancel = afterPaint(() => {
        ready = true;
        void tick().then(() => {
          letGo();
          settle();
        });
      });
      return () => {
        cancel();
        letGo();
      };
    });
  }

  return {
    get ready() {
      return ready;
    },
    drawn,
  };
}
