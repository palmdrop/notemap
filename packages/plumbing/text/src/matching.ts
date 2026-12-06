export type Match = "prefix" | "within" | "scattered";

/** The letters typed, in the order typed, each somewhere after the one before. */
function inOrder(held: string, wanted: string): boolean {
  let at = 0;
  for (const letter of wanted) {
    at = held.indexOf(letter, at);
    if (at === -1) return false;
    at += letter.length;
  }
  return true;
}

export function match(name: string, typing: string): Match | undefined {
  const wanted = typing.toLowerCase();
  const held = name.toLowerCase();
  if (held.startsWith(wanted)) return "prefix";
  if (held.includes(wanted)) return "within";
  return inOrder(held, wanted) ? "scattered" : undefined;
}

const BANDS: readonly Match[] = ["prefix", "within", "scattered"];

/**
 * Every match, banded by how closely it answers — at the head of a name, then
 * whole inside one, then only letter by letter — and in the order given within
 * each band.
 */
export function search<T>(
  items: readonly T[],
  typing: string,
  namesOf: (item: T) => readonly string[],
): readonly T[] {
  if (typing === "") return items;

  const banded = BANDS.map((): T[] => []);
  for (const item of items) {
    const found = namesOf(item).map((name) => match(name, typing));
    const band = BANDS.findIndex((one) => found.includes(one));
    if (band !== -1) banded[band]?.push(item);
  }

  return banded.flat();
}

/**
 * Only what begins with the line, which is what a completion can continue: a
 * name holding it anywhere else has a head the person never typed.
 */
export function heads<T>(
  items: readonly T[],
  typing: string,
  namesOf: (item: T) => readonly string[],
): readonly T[] {
  return items.filter((item) =>
    namesOf(item).some((name) => match(name, typing) === "prefix"),
  );
}
