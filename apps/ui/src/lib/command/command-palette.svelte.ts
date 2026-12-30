import type { Command } from "./command";
import { openingOn, type Opening } from "./listed";
import { published } from "./stack.svelte";

let current = $state.raw<Opening | undefined>(undefined);

/** The command palette, open on what was live as it opened, or on one command's choices. */
export const commandPalette = {
  get current(): Opening | undefined {
    return current;
  },
  open(step?: Command): void {
    current = openingOn(published(), step);
  },
  close(): void {
    current = undefined;
  },
};
