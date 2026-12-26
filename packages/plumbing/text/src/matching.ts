import { fold, holds, termsOf } from "./fold";

export type Match = "prefix" | "within" | "scattered" | "words";

/** Whether `wanted` is in `held` from `at`, any space in `held` it does not ask for passed over. */
function passingOver(held: string, wanted: string, at: number): boolean {
  let from = at;
  for (const unit of wanted) {
    while (held[from] === " " && unit !== " ") from += 1;
    if (!held.startsWith(unit, from)) return false;
    from += unit.length;
  }
  return true;
}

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

/**
 * How a name answers what is typed, both folded as a search folds them. A
 * separator typed asks for one in the name, and one in the name that was not
 * typed is passed over, so `andso` begins `and-so`.
 */
export function match(name: string, typing: string): Match | undefined {
  const wanted = fold(typing);
  if (wanted === "" && typing.trim() !== "") return undefined;
  const held = fold(name);
  if (passingOver(held, wanted, 0)) return "prefix";
  for (let at = 1; at < held.length; at++) {
    if (passingOver(held, wanted, at)) return "within";
  }
  if (inOrder(held, wanted)) return "scattered";
  return holds(held, termsOf(typing)) ? "words" : undefined;
}

const BANDS: readonly Match[] = ["prefix", "within", "scattered", "words"];

/**
 * Every match, banded by how closely it answers — at the head of a name, then
 * whole inside one, then letter by letter, then only word by word in any
 * order — and in the order given within each band.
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
 * Whether the name begins with what is typed, as `match` reads a head, except
 * that a separator typed last still asks for one: `to ` does not begin `today`.
 */
export function begins(name: string, typing: string): boolean {
  const wanted = fold(typing);
  if (wanted === "") return typing.trim() === "";
  const asked = /[\s_-]$/u.test(typing) ? `${wanted} ` : wanted;
  return passingOver(fold(name), asked, 0);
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
