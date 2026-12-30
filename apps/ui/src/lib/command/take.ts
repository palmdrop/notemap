import { goto } from "$app/navigation";

import type { Command } from "./command";

/** Does what a command does, whatever reached it: a key, a button, a list. */
export function take(command: Command): void {
  if (command.refusal !== undefined) return;
  if ("run" in command) void command.run();
  // Resolved where it was published.
  // eslint-disable-next-line svelte/no-navigation-without-resolve
  else void goto(command.href);
}
