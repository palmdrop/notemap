import { waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect } from "vitest";

import type { CommandId } from "$lib/command/catalogue";
import type { Choice, Command } from "$lib/command/command";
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

/** What the live command with this id offers to pick from, or nothing where it is not listed. */
export function choicesOf(id: CommandId): readonly Choice[] {
  const found = commandOf(id);
  return found !== undefined && "choices" in found ? found.choices : [];
}

/** Picks one by what it is called, once the command can be taken. */
export async function picking(id: CommandId, label: string): Promise<void> {
  const choice = await waitFor(() => {
    expect(commandOf(id)?.refusal).toBeUndefined();
    const one = choicesOf(id).find((each) => each.label === label);
    if (one === undefined) throw new Error(`${id} offers no ${label}`);
    return one;
  });
  await choice.run();
  await tick();
}
