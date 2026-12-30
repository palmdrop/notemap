import { goto } from "$app/navigation";

import type { Command } from "./command";
import { commandPalette } from "./command-palette.svelte";

/** An address with a scheme of its own, which the router does not go to. */
const OUTSIDE = /^[a-z][a-z\d+.-]*:/i;

/**
 * Does what a command does, whatever reached it: a key, a button, a list. One
 * with choices opens the command palette on them.
 */
export function take(command: Command): void {
  if (command.refusal !== undefined) return;
  if ("run" in command) void command.run();
  else if ("choices" in command) commandPalette.open(command);
  else if (OUTSIDE.test(command.href)) window.open(command.href, "_self");
  // Resolved where it was published.
  // eslint-disable-next-line svelte/no-navigation-without-resolve
  else void goto(command.href);
}
