import { type Heading, headingOf } from "./heading";

/** A heading over the first of its rows, or one of the rows it heads. */
export type Drawn<T> =
  | {
      readonly kind: "heading";
      readonly key: string;
      readonly heading: Heading;
      /** How many rows the heading heads, as drawn. */
      readonly count: number;
    }
  | {
      readonly kind: "row";
      readonly key: string;
      readonly row: T;
      /** The first row under its heading, whose top edge lies on the heading's rule. */
      readonly opens: boolean;
      /** Under a heading wider than a day, so the row says its own. */
      readonly dated: boolean;
    };

/**
 * A register's rows with a heading before the first of each band, in the
 * order they are read. A heading is keyed by its band, so it stays put while
 * the rows under it come and go. `at` is the instant a row is headed by, the
 * one its list is ordered on.
 */
export function headed<T>(
  rows: readonly T[],
  now: number,
  at: (row: T) => string,
  keyOf: (row: T) => string,
): readonly Drawn<T>[] {
  const drawn: Drawn<T>[] = [];
  const seen = new Map<string, number>();
  let current: string | undefined;
  let counting: { count: number } | undefined;

  for (const row of rows) {
    const heading = headingOf(at(row), now);
    const opens = heading.key !== current;
    if (opens) {
      // A band read twice, out of order, still needs a key of its own.
      const times = seen.get(heading.key) ?? 0;
      seen.set(heading.key, times + 1);
      const entry = {
        kind: "heading" as const,
        key: times === 0 ? heading.key : `${heading.key}:${String(times)}`,
        heading,
        count: 0,
      };
      drawn.push(entry);
      counting = entry;
      current = heading.key;
    }
    if (counting !== undefined) counting.count += 1;
    drawn.push({
      kind: "row",
      key: keyOf(row),
      row,
      opens,
      dated: heading.span !== "day",
    });
  }

  return drawn;
}

/** The instant a list read by this key is headed by: when each row was processed, read by it. */
export function headedAtFor(
  by: "capture" | "processed",
): (row: {
  readonly createdAt: string;
  readonly processedAt: string;
}) => string {
  return by === "processed" ? (row) => row.processedAt : (row) => row.createdAt;
}
