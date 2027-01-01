import type { Item } from "@notemap/client";

import { CATALOGUE, type CommandId, type Group } from "./catalogue";

type Doable = {
  readonly run: () => void | Promise<void>;
};

type Goes = {
  readonly href: string;
};

/** One of the several things, or values, a command is taken with. */
export type Choice = {
  /** Which one it is, while the list it stands in changes. */
  readonly key: string;
  readonly label: string;
  /** What tells it from its like, or what taking it does. */
  readonly said?: string;
  /** The value that holds now. */
  readonly on?: boolean;
  readonly refusal?: string;
  readonly run: () => void | Promise<void>;
};

type Offers = {
  readonly choices: readonly Choice[];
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
 * the catalogue, the deed, and why it cannot be taken. One of `run`, `href` and
 * `choices`: `open` and `history` are places rather than deeds, so a key on one
 * is a `goto`, and one with choices is done by picking among them. `primary` and
 * `alarm` are how the shell draws it, held here so a button and a key never
 * learn two different answers.
 */
export type Command = {
  readonly id: CommandId;
  /** The word a person reads, where it is not the catalogue's name. */
  readonly label?: string;
  /** What it is listed under, where that is not the catalogue's. */
  readonly group?: Group;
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
  /** Fires while a field has the caret too, on any key the field does not take: a `commit`. */
  readonly whileWriting?: boolean;
} & (Doable | Goes | Offers);

export function labelOf(command: Command): string {
  return command.label ?? CATALOGUE[command.id].name;
}
