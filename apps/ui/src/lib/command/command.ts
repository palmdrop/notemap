import type { Item } from "@notemap/client";

import { CATALOGUE, type CommandId } from "./catalogue";

type Doable = {
  readonly run: () => void | Promise<void>;
};

type Goes = {
  readonly href: string;
};

/** What a command acts on. */
export type Subject =
  | { readonly kind: "capture"; readonly item: Item }
  | { readonly kind: "batch"; readonly items: readonly Item[] }
  | {
      readonly kind: "record" | "destination" | "template" | "account";
      readonly id: string;
      readonly name: string;
    };

/**
 * A deed a person can take, published by whatever is on screen: an id from
 * the catalogue, the deed, and why it cannot be taken. `run` or `href`, never
 * both — `open` and `history` are places rather than deeds, so a key on one
 * is a `goto`. `primary` and `alarm` are how the shell draws it, held here so
 * a button and a key never learn two different answers.
 */
export type Command = {
  readonly id: CommandId;
  /** The word a person reads, where it is not the catalogue's name. */
  readonly label?: string;
  /** Absent on a command about the surface itself. */
  readonly on?: Subject;
  readonly primary?: boolean;
  readonly alarm?: boolean;
  readonly refusal?: string;
  /** What a surface is searched by, for the header to draw the line that searches it. */
  readonly field?: {
    readonly words: string;
    readonly onsearch: (words: string, push: boolean) => void;
  };
  /** How many of it there are, drawn beside its icon: the tags a filter holds. */
  readonly count?: number;
  /** Fires even while a field has the caret: a `commit`. */
  readonly whileWriting?: boolean;
} & (Doable | Goes);

export function labelOf(command: Command): string {
  return command.label ?? CATALOGUE[command.id].name;
}
