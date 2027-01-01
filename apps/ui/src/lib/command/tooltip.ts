import { chordFor } from "./binding.svelte";
import type { CommandId } from "./catalogue";
import { labelOf, type Command } from "./command";
import { spoken } from "./keys";

/** What a control says on hover: its word, and the key that does the same. */
export function tooltip(word: string, id: CommandId): string {
  const chord = chordFor(id);
  return chord === undefined ? word : `${word} (${spoken(chord)})`;
}

/**
 * What a control drawn for a command says on hover: why it cannot be taken, or
 * the key that takes it. Nothing where there is neither, its word being on it.
 */
export function titleOf(
  command: Command,
  word = labelOf(command),
): string | undefined {
  if (command.refusal !== undefined) return command.refusal;
  return chordFor(command.id) === undefined
    ? undefined
    : tooltip(word, command.id);
}
