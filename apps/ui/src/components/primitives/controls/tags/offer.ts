import type { CandidateEntry } from "@notemap/client";
import { match } from "@notemap/text";

import { narrowed, takenAs } from "$lib/destinations/candidate-list";

/** One row of the offer. */
export type Row = {
  readonly label: string;
  /** What taking it gives, where that is not the label: a heading's own words under its `#`s. */
  readonly value?: string;
  readonly fresh?: boolean;
  /** The first trigger tag of an empty line's offer, ruled off from the rest. */
  readonly apart?: boolean;
};

/** How many the offer holds while the line is empty; typing narrows the whole list. */
export const SHOWN = 8;

/**
 * A row for what was typed goes after what begins with or holds it, and
 * ahead of what only holds its letters in order or its words out of order:
 * the first row is the one marked, and a name that merely shares letters is
 * not taken in its place.
 */
function freshAmong(
  base: readonly Row[],
  fresh: Row,
  typed: string,
): readonly Row[] {
  const close = (row: Row) =>
    [row.label, row.value ?? row.label].some((name) => {
      const found = match(name, typed);
      return found === "prefix" || found === "within";
    });
  return [...base.filter(close), fresh, ...base.filter((row) => !close(row))];
}

/**
 * While the line is empty, a handful of the first offered, then every
 * trigger tag apart beneath them; typed into, every match in the order it
 * matched, plus a row for a name no offer holds — how a fresh tag is created.
 * It is the first row, and so the one marked, exactly where nothing begins
 * with or holds what was typed.
 */
export function tagRows(
  entries: readonly CandidateEntry[],
  carried: readonly string[],
  draft: string,
  fires?: (name: string) => string | undefined,
): readonly Row[] {
  const matched = narrowed(entries, draft);
  const typed = draft.trim();
  if (typed === "") {
    const firing = (entry: CandidateEntry) =>
      fires?.(entry.label) !== undefined;
    const ordinary = matched.filter((entry) => !firing(entry));
    const triggers = matched.filter(firing);
    return [
      ...ordinary.slice(0, SHOWN).map((entry) => ({ label: entry.label })),
      ...triggers.map((entry, at) => ({
        label: entry.label,
        apart: at === 0 && ordinary.length > 0,
      })),
    ];
  }

  const base: Row[] = matched.map((entry) => ({ label: entry.label }));
  const known = [...entries.map((entry) => entry.label), ...carried].some(
    (name) => name.toLowerCase() === typed.toLowerCase(),
  );
  return known ? base : freshAmong(base, { label: typed, fresh: true }, typed);
}

/**
 * A closed field offers only what it holds. A listed one offers what the
 * destination answered and, typed into, the typed words as a row of their
 * own, so a heading that is not there yet is taken knowingly.
 */
export function valueRows(
  values: readonly CandidateEntry[],
  draft: string,
  closed: boolean,
): readonly Row[] {
  const typed = draft.trim();
  const base: Row[] = narrowed(values, draft).map((entry) => ({
    label: entry.label,
    value: takenAs(entry),
  }));
  if (typed === "" || closed) return base;
  const known = values.some((entry) =>
    [takenAs(entry), entry.label].some(
      (one) => one.toLowerCase() === typed.toLowerCase(),
    ),
  );
  return known
    ? base
    : freshAmong(base, { label: typed, value: typed, fresh: true }, typed);
}

/** What a row puts in the line. */
export const lineOf = (row: Row): string => row.value ?? row.label;

/**
 * Where `⇥` turns to through the offer, and what it writes in the line: the
 * marked row on the first press, so the name marked is the name written, and
 * the next on every press after, wrapping.
 */
export function turned(
  rows: readonly Row[],
  at: number | undefined,
  turning: boolean,
): { readonly at: number; readonly line: string } | undefined {
  if (rows.length === 0) return undefined;
  const next = turning ? ((at ?? -1) + 1) % rows.length : (at ?? 0);
  const row = rows[next];
  return row === undefined ? undefined : { at: next, line: lineOf(row) };
}
