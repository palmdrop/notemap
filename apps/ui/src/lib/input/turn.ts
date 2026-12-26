/** One place `⇥` turns a line to: a name offered, or what was typed. */
export type Stop<T> = { readonly line: string; readonly item?: T };

/** Where `⇥` has turned a line: what was typed, the stops it turns through, and the one written now. */
export type Turn<T> = {
  readonly typed: string;
  readonly stops: readonly Stop<T>[];
  readonly at: number;
};

/** Every match as a stop, then what was typed, unless a match is already exactly that. */
export function stopsOf<T>(
  items: readonly T[],
  lineOf: (item: T) => string,
  typed: string,
): readonly Stop<T>[] {
  const named = items.map((item) => ({ line: lineOf(item), item }));
  return named.some((stop) => stop.line === typed)
    ? named
    : [...named, { line: typed }];
}

/** Whether the line still holds what the turn last wrote; typing anything else ends it. */
export function holding<T>(
  turn: Turn<T> | undefined,
  line: string,
): turn is Turn<T> {
  return turn !== undefined && turn.stops[turn.at]?.line === line;
}

/**
 * The turn one more `⇥` makes: on to the stop after the last, wrapping, where
 * the line still holds it; otherwise a fresh turn from the first of `stops`,
 * which are only asked for then. Where the stops are drawn with a mark that
 * can be walked, `mark` is where the turn stands, so it starts on the marked
 * stop and goes on from wherever the walk left it. None where nothing matches.
 */
export function turnedOn<T>(
  turn: Turn<T> | undefined,
  line: string,
  stops: () => readonly Stop<T>[],
  mark?: number,
): Turn<T> | undefined {
  if (holding(turn, line)) {
    return { ...turn, at: ((mark ?? turn.at) + 1) % turn.stops.length };
  }
  const fresh = stops();
  if (!fresh.some((stop) => stop.item !== undefined)) return undefined;
  return {
    typed: line,
    stops: fresh,
    at: Math.min(mark ?? 0, fresh.length - 1),
  };
}
