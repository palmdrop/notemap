import type { ManualMark, ManualPlace } from "@notemap/client";
import { fold, match, search } from "@notemap/text";

import type { Takeable } from "./processing";

/** One suggestion for where a Manual mark went. */
export type PlaceRow =
  | {
      readonly kind: "destination";
      readonly id: string;
      readonly label: string;
    }
  | {
      readonly kind: "words";
      readonly label: string;
      /** What was typed, offered as words of the person's own. */
      readonly fresh?: true;
    };

const same = (a: string, b: string): boolean => fold(a) === fold(b);

/**
 * The destinations first, then the words earlier marks used, both narrowed by
 * what is typed. Typed words no suggestion spells are a row of their own,
 * after what begins with or holds them and before what only holds their
 * letters in order, as a fresh tag is.
 */
export function placeRows(
  destinations: readonly Takeable[],
  words: readonly string[],
  draft: string,
): readonly PlaceRow[] {
  const typed = draft.trim();
  const usable = destinations.filter((one) => one.retired !== true);
  const named = search(usable, typed, (one) => [one.name]).map(
    (one): PlaceRow => ({ kind: "destination", id: one.id, label: one.name }),
  );
  // Words that name a destination are that destination.
  const own = words.filter(
    (one, at) =>
      !usable.some((destination) => same(destination.name, one)) &&
      !words.slice(0, at).some((before) => same(before, one)),
  );
  const earlier = search(own, typed, (one) => [one]).map((one): PlaceRow => ({
    kind: "words",
    label: one,
  }));
  const rows = [...named, ...earlier];
  if (typed === "" || rows.some((row) => same(row.label, typed))) return rows;

  // A name that merely holds the typed letters in order is not taken in their place.
  const close = (row: PlaceRow) => {
    const found = match(row.label, typed);
    return found === "prefix" || found === "within";
  };
  return [
    ...rows.filter(close),
    { kind: "words", label: typed, fresh: true },
    ...rows.filter((row) => !close(row)),
  ];
}

/** What taking a row says; no row at all is by hand. */
export function placeOf(row: PlaceRow | undefined): ManualPlace | undefined {
  if (row === undefined) return undefined;
  return row.kind === "destination"
    ? { destination: row.id }
    : { words: row.label };
}

/** A mark as the pool takes it: an empty note is no note. */
export function markOf(
  place: ManualPlace | undefined,
  note: string,
): ManualMark {
  const said = note.trim();
  return {
    ...(place === undefined ? {} : { place }),
    ...(said === "" ? {} : { note: said }),
  };
}
