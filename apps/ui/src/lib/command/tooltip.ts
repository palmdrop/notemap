import { chordFor, type CommandId } from "./catalogue";
import { labelOf, type Command } from "./command";
import { spoken } from "./keys";

/** What a control says on hover: its word, and the key that does the same. */
export function tooltip(word: string, id: CommandId): string {
  const chord = chordFor(id);
  return chord === undefined ? word : `${word} (${spoken(chord)})`;
}

/** What a control drawn for a command says on hover: why it cannot be taken, or its word and key. */
export function titleOf(command: Command, word = labelOf(command)): string {
  return command.refusal ?? tooltip(word, command.id);
}
