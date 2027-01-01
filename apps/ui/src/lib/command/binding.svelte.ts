import { createSubscriber } from "svelte/reactivity";

import type { ChosenKeys } from "@notemap/client";

import { client } from "../client/client";

import { CATALOGUE, COMMAND_IDS, RENAMED, type CommandId } from "./catalogue";

/** The pool setting the keys are held in. */
export const KEYS = "keys";

const NONE: ChosenKeys = {};

const watch = createSubscriber((update) => {
  // Subscribing answers at once, which is not a change.
  let subscribed = false;
  const held = client.settings.all.subscribe(() => {
    if (subscribed) update();
  });
  subscribed = true;
  return () => held.unsubscribe();
});

/** The keys chosen in place of their defaults, as the pool last said, and none before it has. */
function chosenKeys(): ChosenKeys {
  watch();
  const held = client.settings.value(KEYS);
  return typeof held === "object" ? held : NONE;
}

/** The ids a command's key may be held under: its own, then what it was called before. */
function idsOf(id: CommandId): readonly string[] {
  return [id, ...Object.keys(RENAMED).filter((was) => RENAMED[was] === id)];
}

/** Those of a command's ids the pool holds a choice under, which putting its default back removes. */
export function chosenUnder(id: CommandId): readonly string[] {
  if (CATALOGUE[id].fixed) return [];
  const keys = chosenKeys();
  return idsOf(id).filter((each) => Object.hasOwn(keys, each));
}

/** The chord a command answers to: the one chosen for it, else its default. */
export function chordFor(id: CommandId): string | undefined {
  const under = chosenUnder(id)[0];
  return under === undefined
    ? CATALOGUE[id].chord
    : (chosenKeys()[under] ?? undefined);
}

/** The other commands on a chord. */
export function othersOn(chord: string, id: CommandId): readonly CommandId[] {
  return COMMAND_IDS.filter(
    (other) => other !== id && chordFor(other) === chord,
  );
}

/**
 * The commands to ask about before one takes a chord: all on it, less one that
 * shares it with this one by default.
 */
export function clashes(chord: string, id: CommandId): readonly CommandId[] {
  const own = CATALOGUE[id].chord === chord;
  return othersOn(chord, id).filter(
    (other) => !(own && CATALOGUE[other].chord === chord),
  );
}
