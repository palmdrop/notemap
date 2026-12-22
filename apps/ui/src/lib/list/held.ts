import { rank, type Item, type Key, type Order } from "@notemap/client";

/**
 * Where a list's order puts a selected row it no longer holds: a surface
 * arrived at with the row already gone never drew it anywhere to stand.
 */
export function placeOf(
  live: readonly Item[],
  kept: Item,
  order: Order,
  by: Key = "capture",
): number {
  const at = rank(kept, by);
  const after = live.findIndex((row) =>
    order === "oldest-first" ? rank(row, by) > at : rank(row, by) < at,
  );
  return after === -1 ? live.length : after;
}

/**
 * The rows drawn with the selected row held where it stood: its own copy, when
 * the list no longer holds it, and its place, when a list read by processed
 * time moved it for a decision made on it. It waits there until the selection
 * leaves it.
 */
export function heldIn(
  live: readonly Item[],
  held: {
    readonly selected: string | undefined;
    readonly copy: Item | undefined;
    readonly stood: number | undefined;
    readonly order: Order;
    readonly by: Key;
  },
): readonly Item[] {
  const { selected, copy, stood, order, by } = held;
  if (selected === undefined || copy === undefined) return live;

  const at = live.findIndex((row) => row.id === selected);
  if (at !== -1) {
    if (by !== "processed" || stood === undefined || stood === at) return live;
    const others = live.filter((row) => row.id !== selected);
    const place = Math.min(stood, others.length);
    return [...others.slice(0, place), live[at]!, ...others.slice(place)];
  }

  const place = Math.min(stood ?? placeOf(live, copy, order, by), live.length);
  return [...live.slice(0, place), copy, ...live.slice(place)];
}

/**
 * Where a selection on a row a batch takes goes: the first row after it the
 * batch leaves, which is what will stand where it stood, or else the last
 * one before it.
 */
export function besideTaken(
  rows: readonly string[],
  selected: string,
  taken: readonly string[],
): string | undefined {
  const at = rows.indexOf(selected);
  const left = (id: string) => !taken.includes(id);
  return (
    rows.slice(at + 1).find(left) ??
    rows.slice(0, Math.max(at, 0)).findLast(left)
  );
}
