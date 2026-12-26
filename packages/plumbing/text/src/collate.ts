import { fold } from "./fold";

/**
 * Name order: case, accents and separators set aside, the names as written
 * breaking a tie. The pool orders by the same rule in SQL.
 */
export function collate(a: string, b: string): number {
  return compare(fold(a), fold(b)) || compare(a, b);
}

function compare(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
