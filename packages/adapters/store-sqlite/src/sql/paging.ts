import type { Page, Position, ReadOrder, Slice } from "@notemap/core";
import type { Bindable } from "@notemap/sqlite";

import { toMillis, toTimestamp } from "./values";

export function direction(order: ReadOrder): {
  readonly sql: "ASC" | "DESC";
  readonly comparison: "<" | ">";
} {
  return order === "newest-first"
    ? { sql: "DESC", comparison: "<" }
    : { sql: "ASC", comparison: ">" };
}

/** A position in the store's own units. */
export type Bound = { readonly at: number; readonly id?: string };

function bound(position: Position): Bound {
  return {
    at: toMillis(position.at),
    ...(position.id === undefined ? {} : { id: position.id }),
  };
}

/**
 * The comparison that continues a read past one position, in whichever
 * direction it runs. A row value rather than the `OR` form that spells out the
 * same thing: SQLite seeks straight to the position, where the `OR` form scans
 * the index from the end and costs a page its offset in rows.
 */
export function keysetClause(
  column: string,
  after: Bound,
  comparison: "<" | ">",
): { readonly sql: string; readonly params: Bindable[] } {
  if (after.id === undefined) {
    return { sql: `${column} ${comparison} ?`, params: [after.at] };
  }

  return {
    sql: `(${column}, id) ${comparison} (?, ?)`,
    params: [after.at, after.id],
  };
}

/**
 * Keyset, not offset: a row inserted behind the reader cannot make a page
 * skip or repeat. `fetch` is asked for one more row than the page holds, so
 * exhaustion is known rather than guessed.
 */
export function paged<Row, Value, P>(
  page: Page<P>,
  fetch: (after: P | undefined, limit: number) => readonly Row[],
  value: (row: Row) => Value,
  positionOf: (last: Value) => P,
): Slice<Value, P> {
  if (!Number.isInteger(page.limit) || page.limit <= 0) {
    throw new TypeError(`page limit must be a positive integer: ${page.limit}`);
  }

  const rows = fetch(page.after, page.limit + 1);
  const hasMore = rows.length > page.limit;
  const values = (hasMore ? rows.slice(0, page.limit) : rows).map(value);
  const last = values.at(-1);

  return {
    values,
    ...(hasMore && last !== undefined ? { next: positionOf(last) } : {}),
  };
}

/** `paged` over a read keyed on one millisecond column and the id. */
export function pagedByKey<Row extends { at: number; id: string }, Value>(
  page: Page,
  fetch: (after: Bound | undefined, limit: number) => readonly Row[],
  values: (rows: readonly Row[]) => readonly Value[],
): Slice<Value> {
  const slice = paged(
    page,
    (after, limit) => fetch(after && bound(after), limit),
    (row: Row) => row,
    (last): Position => ({ at: toTimestamp(last.at), id: last.id }),
  );
  return { ...slice, values: values(slice.values) };
}
