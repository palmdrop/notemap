import { noteHeld } from "./held-hint.svelte";

/** How long a finger stays down before the press is a hold. */
const HOLD = 500;

type HoldingOf = {
  /** Whether a hold here does anything at all. */
  readonly holds: () => boolean;
  readonly onheld: () => void;
};

/**
 * Holding a row or an index line selects it, and starts selecting: the first
 * time one is held the list says so once. The press that follows the hold is
 * not a tap.
 */
export class Holding {
  #of: HoldingOf;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #held = false;

  constructor(of: HoldingOf) {
    this.#of = of;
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
