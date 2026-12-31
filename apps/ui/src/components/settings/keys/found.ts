import { search } from "@notemap/text";

import { chordFor } from "$lib/command/binding.svelte";
import {
  CATALOGUE,
  COMMAND_IDS,
  saidUnder,
  type CommandId,
} from "$lib/command/catalogue";
import { spoken } from "$lib/command/keys";

/** The catalogue's order, with each group kept together. */
const GROUPED: readonly CommandId[] = [
  ...new Set(COMMAND_IDS.map((id) => CATALOGUE[id].group)),
].flatMap((group) => COMMAND_IDS.filter((id) => CATALOGUE[id].group === group));

/** One character is a key as it is spelled, `d` apart from `D`; more is a part of one. */
function onKey(id: CommandId, typing: string): boolean {
  const chord = chordFor(id);
  if (chord === undefined) return false;
  const said = spoken(chord);
  return typing.length === 1
    ? said === typing
    : said.toLowerCase().includes(typing.toLowerCase());
}

/** The commands whose name, with or without its group, or whose key is what is typed. */
export function commandsFound(typed: string): readonly CommandId[] {
  const typing = typed.trim();
  const named = new Set(
    search(COMMAND_IDS, typing, (id) => {
      const { name, group } = CATALOGUE[id];
      return [name, saidUnder(group, name)];
    }),
  );
  return GROUPED.filter((id) => named.has(id) || onKey(id, typing));
}
