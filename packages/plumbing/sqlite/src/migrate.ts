import type { DatabaseSync } from "node:sqlite";

/**
 * One statement that builds the schema as it stood at `version`, run by a new
 * database in place of every migration before it.
 */
export type Baseline = {
  version: number;
  schema: string;
  /** The last release still carrying those migrations, named to a database too old to start from here. */
  upgradeThrough: string;
};

/**
 * Applied in order, tracked by `PRAGMA user_version`. A migration is never
 * edited once it has run anywhere real — a new statement goes in a new one.
 *
 * With a baseline, `migrations` are those that follow it.
 */
export function migrate(
  connection: DatabaseSync,
  migrations: readonly string[],
  /** Names the database in the errors a version this build cannot take raises. */
  label: string,
  baseline?: Baseline,
): void {
  const applied = (
    connection.prepare("PRAGMA user_version").get() as { user_version: number }
  ).user_version;
  const floor = baseline?.version ?? 0;
  const known = floor + migrations.length;

  if (applied < 0) {
    throw new Error(
      `${label} has schema version ${applied}, which no notemap writes`,
    );
  }

  if (applied > known) {
    throw new Error(
      `${label} was written by a newer notemap: schema version ${applied}, this build knows ${known}`,
    );
  }

  if (baseline !== undefined && applied > 0 && applied < baseline.version) {
    throw new Error(
      `${label} is at schema version ${applied}, older than this build upgrades from: upgrade through notemap ${baseline.upgradeThrough} first, which takes it to ${baseline.version}`,
    );
  }

  if (baseline !== undefined && applied === 0) {
    apply(connection, baseline.schema, baseline.version);
  }

  const from = Math.max(applied, floor);
  migrations.slice(from - floor).forEach((statement, index) => {
    apply(connection, statement, from + index + 1);
  });
}

function apply(connection: DatabaseSync, statement: string, version: number) {
  try {
    // `user_version` takes no parameter binding, and the value is a counter
    // rather than anything a caller supplies.
    connection.exec(
      `BEGIN IMMEDIATE; ${statement} PRAGMA user_version = ${version}; COMMIT;`,
    );
  } catch (cause) {
    try {
      // A failure mid-script leaves its transaction open on the connection.
      connection.exec("ROLLBACK");
    } catch {
      // It failed before BEGIN, or SQLite already rolled back on its own.
    }
    throw cause;
  }
}
