import { noteHeld } from "../list/held-hint.svelte";

/** How long a finger stays down before the press is a hold. */
const HOLD = 500;

type HoldingOf = {
  /** Whether a hold here does anything at all. */
  readonly holds: () => boolean;
  readonly onheld: () => void;
};

/**
 * A press held long enough by a finger or a pen, said to `onheld`, and the
 * first time on this device noted so the list stops offering its hint. The
 * tap that ends a hold is spent.
 */
export class Holding {
  #of: HoldingOf;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #held = false;

  /** Made as a component is, and let go with it. */
  constructor(of: HoldingOf) {
    this.#of = of;
    $effect(() => this.letGo);
  }

  start(event: PointerEvent): void {
    // A finger or a pen has no ctrl and no hover, at any width.
    if (event.pointerType === "mouse" || !this.#of.holds()) return;
    this.#held = false;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#held = true;
      this.#of.onheld();
      noteHeld();
    }, HOLD);
  }

  letGo = (): void => {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  };

  /** Whether the tap ending a hold is spent, the hold having done what it would. */
  spent(): boolean {
    if (!this.#held) return false;
    this.#held = false;
    return true;
  }
}
