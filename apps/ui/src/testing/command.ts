import { waitFor } from "@testing-library/svelte";
import { tick } from "svelte";

import type { CommandId } from "$lib/command/catalogue";
import type { Command } from "$lib/command/command";
import { commandOf, published } from "$lib/command/stack.svelte";
import { take } from "$lib/command/take";

/** Takes the command a key would reach, once something on screen publishes it. */
export async function taking(id: CommandId): Promise<Command> {
  const found = await waitFor(() => {
    const live = commandOf(id);
    if (live === undefined) throw new Error(`nothing publishes ${id}`);
    if (live.refusal !== undefined) {
      throw new Error(`${id} is refused: ${live.refusal}`);
    }
    return live;
  });
  take(found);
  await tick();
  return found;
}

/** The ids of every command live right now, read as a list of them all reads them. */
export function live(): readonly CommandId[] {
  return published().flatMap((get) => get().map((command) => command.id));
}
