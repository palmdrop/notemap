import type { DatabaseSync, StatementSync } from "node:sqlite";

/** What SQLite accepts as a bound parameter. */
export type Bindable = string | number | null;

/**
 * A prepared statement that knows what it returns and what it binds.
 *
 * `node:sqlite` types every row as `unknown`, so without this the assertion
 * would be repeated at each of ~20 call sites. Here it happens once per
 * statement, next to the SQL it belongs to.
 */
export type Query<Row, Params extends readonly Bindable[] = Bindable[]> = {
  all(...params: Params): Row[];
  get(...params: Params): Row | undefined;
  run(...params: Params): void;
};

/**
 * More than every fixed statement a store prepares, so those stay prepared;
 * the cap is for the text an `IN` list or a search's terms vary.
 */
export const PREPARED_CAP = 256;

/**
 * Statements are prepared lazily and kept, because preparing is the expensive
 * half and the pool issues the same handful of queries forever. Past the cap,
 * the one least recently asked for goes.
 */
export function statements(connection: DatabaseSync): {
  query: <Row, Params extends readonly Bindable[] = Bindable[]>(
    sql: string,
  ) => Query<Row, Params>;
} {
  const prepared = new Map<string, StatementSync>();

  const prepare = (sql: string): StatementSync => {
    const existing = prepared.get(sql);
    if (existing) {
      prepared.delete(sql);
      prepared.set(sql, existing);
      return existing;
    }

    const statement = connection.prepare(sql);
    prepared.set(sql, statement);
    if (prepared.size > PREPARED_CAP) {
      const oldest = prepared.keys().next();
      if (oldest.done !== true) prepared.delete(oldest.value);
    }
    return statement;
  };

  return {
    query: <Row, Params extends readonly Bindable[] = Bindable[]>(
      sql: string,
    ): Query<Row, Params> => ({
      all: (...params: Params) => prepare(sql).all(...params) as Row[],
      get: (...params: Params) =>
        prepare(sql).get(...params) as Row | undefined,
      run: (...params: Params) => {
        prepare(sql).run(...params);
      },
    }),
  };
}

/**
 * Expands to `?, ?, ?` for an `IN` clause. SQLite has no array binding, so the
 * statement text varies with the count, and each count is prepared apart.
 */
export function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}
