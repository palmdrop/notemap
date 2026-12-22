import { SvelteSet } from "svelte/reactivity";

import { MAX_BATCH } from "@notemap/client";

/**
 * How a row was picked: with `mod` held, with `shift` held, or plainly; or
 * pointed at alone, by a hold or its circle, which marks that row and nothing
 * the selection was on.
 */
export type Picked = {
  readonly toggle: boolean;
  readonly range: boolean;
  readonly alone: boolean;
};

export const PLAINLY: Picked = { toggle: false, range: false, alone: false };

export const ALONE: Picked = { toggle: true, range: false, alone: true };

export function pickedBy(event: MouseEvent | KeyboardEvent): Picked {
  return {
    toggle: event.metaKey || event.ctrlKey,
    range: event.shiftKey,
    alone: false,
  };
}

/**
 * The rows a surface has marked for a batch, at most `limit` of them. Marking
 * is a mode: entered by a pick with `mod` or `shift` held, or by `space`, and
 * on for as long as anything is marked, so a plain pick while it is on marks
 * rather than starting over.
 */
export class Marking {
  readonly #marked = new SvelteSet<string>();
  readonly #limit: number;

  constructor(limit = MAX_BATCH) {
    this.#limit = limit;
  }

  get on(): boolean {
    return this.#marked.size > 0;
  }

  get count(): number {
    return this.#marked.size;
  }

  /** As many as a batch takes: nothing more is marked until one is let go of. */
  get full(): boolean {
    return this.#marked.size >= this.#limit;
  }

  has(id: string): boolean {
    return this.#marked.has(id);
  }

  /** The marked rows, in the order they are drawn, so a batch reads as the surface does. */
  inOrder(rows: readonly { readonly id: string }[]): readonly string[] {
    return rows.map((row) => row.id).filter((id) => this.#marked.has(id));
  }

  toggle(id: string): void {
    if (this.#marked.has(id)) this.#marked.delete(id);
    else this.mark(id);
  }

  mark(id: string): void {
    if (!this.full) this.#marked.add(id);
  }

  /** Every row from one to the other, inclusive, added to what is marked while there is room. */
  range(rows: readonly string[], to: string, from: string): void {
    const one = rows.indexOf(from);
    const other = rows.indexOf(to);
    if (other === -1) return;
    const start = one === -1 ? other : Math.min(one, other);
    const end = one === -1 ? other : Math.max(one, other);
    for (const id of rows.slice(start, end + 1)) this.mark(id);
  }

  /** Lets go of rows no longer drawn, so a count never says more than is there. */
  keepOnly(rows: readonly string[]): void {
    for (const id of [...this.#marked]) {
      if (!rows.includes(id)) this.#marked.delete(id);
    }
  }

  clear(): void {
    this.#marked.clear();
  }
}

/**
 * What a pick does to a surface that may be marking: whether it marks, and
 * which row it leaves selected. A plain pick outside the mode is the surface's
 * own, and is answered `undefined`.
 */
export function picked(
  marking: Marking,
  rows: readonly string[],
  id: string,
  how: Picked,
  selected: string | undefined,
): string | undefined {
  if (how.range) {
    marking.range(rows, id, selected ?? id);
    return id;
  }
  if (how.toggle || marking.on) {
    // A row already selected when `mod` enters the mode is the first one
    // marked: the person was already pointing at it.
    if (
      !marking.on &&
      !how.alone &&
      selected !== undefined &&
      selected !== id
    ) {
      marking.mark(selected);
    }
    marking.toggle(id);
    return id;
  }
  return undefined;
}
