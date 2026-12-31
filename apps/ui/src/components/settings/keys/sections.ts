import { search } from "@notemap/text";

import { chordFor } from "$lib/command/binding.svelte";
import {
  CATALOGUE,
  COMMAND_IDS,
  type CommandId,
  type Group,
} from "$lib/command/catalogue";
import { spoken } from "$lib/command/keys";

export type KeySection = {
  readonly heading: Group;
  readonly ids: readonly CommandId[];
};

/** One character is a key as it is spelled, `d` apart from `D`; more is a part of one. */
function onKey(id: CommandId, typing: string): boolean {
  const chord = chordFor(id);
  if (chord === undefined) return false;
  const said = spoken(chord);
  return typing.length === 1
    ? said === typing
    : said.toLowerCase().includes(typing.toLowerCase());
}

/** Every command under its heading, narrowed to those whose name or key is what is typed. */
export function keySections(typed: string): readonly KeySection[] {
  const typing = typed.trim();
  const named = new Set(
    search(COMMAND_IDS, typing, (id) => {
      const { name, group } = CATALOGUE[id];
      return [name, `${group}: ${name}`];
    }),
  );
  const shown = COMMAND_IDS.filter((id) => named.has(id) || onKey(id, typing));
  const headings = new Set(shown.map((id) => CATALOGUE[id].group));
  return [...headings].map((heading) => ({
    heading,
    ids: shown.filter((id) => CATALOGUE[id].group === heading),
  }));
}
