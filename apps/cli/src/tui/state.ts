import type { Attachable } from "@notemap/capture";
import { match } from "@notemap/text";

import type { Draft } from "./draft";

/** Where `Tab` stops: the note, the tags, each asked field, and the attachments where there are any. */
export type Stop =
  | { readonly kind: "note" }
  | { readonly kind: "tags" }
  | { readonly kind: "field"; readonly key: string }
  | { readonly kind: "files" };

const NOTE: Stop = { kind: "note" };

export const stopsOf = (
  fields: readonly string[],
  hasFiles: boolean,
): readonly Stop[] => [
  NOTE,
  { kind: "tags" },
  ...fields.map((key) => ({ kind: "field" as const, key })),
  ...(hasFiles ? [{ kind: "files" as const }] : []),
];

/** The stop at `focus`, or the last where stops have gone from under it. */
export const stopAt = (stops: readonly Stop[], focus: number): Stop =>
  stops[Math.min(focus, stops.length - 1)] ?? NOTE;

/** `by` stops on from `focus`, round from the last to the first. */
export const moved = (focus: number, by: number, count: number): number =>
  (Math.min(focus, count - 1) + by + count) % count;

/** A key, as much of it as the box decides on. */
export type Pressed = {
  readonly name: string;
  readonly ctrl: boolean;
  readonly shift: boolean;
  readonly sequence: string;
};

export type Action =
  | "capture"
  | "leave"
  | "next"
  | "previous"
  | "edit"
  | "find"
  | "open"
  | "clipboard"
  | "clear";

/** What a key does wherever the focus is. */
export function actionOf(key: Pressed): Action | undefined {
  if (key.name === "escape") return "leave";
  if (key.name === "tab") return key.shift ? "previous" : "next";
  if (!key.ctrl) return undefined;
  const byName: Readonly<Record<string, Action>> = {
    s: "capture",
    return: "capture",
    c: "leave",
    e: "edit",
    f: "find",
    o: "open",
    v: "clipboard",
    d: "clear",
  };
  return byName[key.name];
}

/** `↓` or `Ctrl+N` is 1, `↑` or `Ctrl+P` is -1, through what is offered. */
export function stepOf(key: Pressed): 1 | -1 | undefined {
  if (key.name === "down" || (key.ctrl && key.name === "n")) return 1;
  if (key.name === "up" || (key.ctrl && key.name === "p")) return -1;
  return undefined;
}

/** The offer highlighted after a step; -1 is none highlighted. */
export function cycled(choice: number, count: number, step: 1 | -1): number {
  if (count === 0) return -1;
  if (choice < 0) return step === 1 ? 0 : count - 1;
  return (choice + step + count) % count;
}

/** The highlight kept within what is offered now. */
export const clamped = (choice: number, count: number): number =>
  count === 0 || choice < 0 ? -1 : Math.min(choice, count - 1);

/**
 * Where the highlight starts: on the default where it is offered; on nothing
 * where nothing is typed, so `Enter` moves on, or leaves a field to its
 * default; otherwise on the first offer, where it starts with or holds what
 * was typed. One that only holds its letters is not taken in place of them.
 */
export function firstChoice(
  offeredNow: readonly string[],
  typed: string,
  fallback?: string,
): number {
  const at = fallback === undefined ? -1 : offeredNow.indexOf(fallback);
  if (at !== -1) return at;
  const clean = typed.trim();
  if (clean === "") return -1;
  const first = offeredNow[0];
  return first === undefined || match(first, clean) === "scattered" ? -1 : 0;
}

const MORE_BEFORE = "‹ ";
const MORE_AFTER = " ›";
const GAP = "  ";

/**
 * The offers drawn on one line `width` wide, the highlighted one in brackets.
 * The line scrolls from where it was drawn last, `start`, only as far as it
 * takes to show the highlighted offer; arrows say there is more either side.
 */
export function windowed(
  offers: readonly string[],
  choice: number,
  width: number,
  start: number,
): { readonly line: string; readonly start: number } {
  if (offers.length === 0) return { line: "", start: 0 };
  const shown = offers.map((one, at) => (at === choice ? `[${one}]` : one));
  const fits = (from: number, to: number) =>
    (from > 0 ? MORE_BEFORE.length : 0) +
      shown.slice(from, to + 1).join(GAP).length +
      (to < shown.length - 1 ? MORE_AFTER.length : 0) <=
    width;

  let from = Math.min(Math.max(start, 0), shown.length - 1);
  if (choice >= 0 && choice < from) from = choice;
  while (choice > from && !fits(from, choice)) from += 1;
  let to = from;
  while (to + 1 < shown.length && fits(from, to + 1)) to += 1;

  return {
    line:
      (from > 0 ? MORE_BEFORE : "") +
      shown.slice(from, to + 1).join(GAP) +
      (to < shown.length - 1 ? MORE_AFTER : ""),
    start: from,
  };
}

export type TagEntered =
  { readonly kind: "next" } | { readonly kind: "add"; readonly tag: string };

/**
 * `Enter` in the tags: with nothing typed, the highlighted offer, or the next
 * stop where none is highlighted; on a tag offered or none to offer, what was
 * typed; otherwise the highlighted offer.
 */
export function tagEntered(
  typed: string,
  known: readonly string[],
  offeredNow: readonly string[],
  choice: number,
): TagEntered {
  const clean = typed.trim();
  if (clean === "") {
    const highlighted = offeredNow[choice];
    return highlighted === undefined
      ? { kind: "next" }
      : { kind: "add", tag: highlighted };
  }
  if (known.includes(clean) || offeredNow.length === 0) {
    return { kind: "add", tag: clean };
  }
  return { kind: "add", tag: offeredNow[choice] ?? clean };
}

/**
 * `Enter` in an asked field: the highlighted offer where what was typed is not
 * one of the field's values; nothing where it is, or where nothing is
 * highlighted, which keeps what was typed, or the default.
 */
export function fieldEntered(
  typed: string,
  values: readonly string[],
  offeredNow: readonly string[],
  choice: number,
): string | undefined {
  if (values.includes(typed.trim())) return undefined;
  return offeredNow[choice];
}

/** The attachments without the picked one, and what is picked after. */
export function removed<T>(
  files: readonly T[],
  picked: number,
): { readonly files: readonly T[]; readonly picked: number } {
  const left = files.filter((_, at) => at !== picked);
  return {
    files: left,
    picked: Math.max(Math.min(picked, left.length - 1), 0),
  };
}

/** The picked attachment after a step, held within the row. */
export const stepped = (picked: number, by: number, count: number): number =>
  Math.max(Math.min(picked + by, count - 1), 0);

/**
 * The clear key takes two presses in a row. The first arms it; the second
 * clears; any other key in between disarms it.
 */
export function clearing(
  armed: boolean,
  action: Action | undefined,
): { readonly armed: boolean; readonly clear: boolean } {
  if (action !== "clear") return { armed: false, clear: false };
  return armed ? { armed: false, clear: true } : { armed: true, clear: false };
}

/** What the draft keeps: an attachment that is a path, and not one only in memory. */
export const draftOf = (
  text: string,
  tags: readonly string[],
  files: readonly Attachable[],
): Draft => ({
  text,
  tags,
  files: files.filter((file) => typeof file === "string"),
});
