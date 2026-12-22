/**
 * A list whose order is fixed by the first read it is given: later reads keep
 * what is still there where it was, add what is new at the end, and drop what
 * has gone. What an open picker draws, so a list read again under it does not
 * move a row out from under the pointer.
 */
export type Steady<T> = {
  hold(next: readonly T[]): readonly T[];
  /** Forgets the order, so the next read is taken as it comes. */
  reset(): void;
};

export function steady<T>(keyOf: (one: T) => string): Steady<T> {
  let order: Map<string, number> | undefined;

  return {
    hold(next) {
      if (order === undefined) {
        order = new Map(next.map((one, at) => [keyOf(one), at]));
        return next;
      }
      const known = order;
      const fresh = next.filter((one) => !known.has(keyOf(one)));
      for (const one of fresh) known.set(keyOf(one), known.size);
      return [...next].sort(
        (a, b) => (known.get(keyOf(a)) ?? 0) - (known.get(keyOf(b)) ?? 0),
      );
    },
    reset() {
      order = undefined;
    },
  };
}
