import { DatabaseSync } from "node:sqlite";

/**
 * Prints the shape of a SQLite database: every table, index, trigger and view,
 * each table's columns, indexes and foreign keys, and `user_version`. No row is
 * ever read, so the output can be shared without sharing what the database
 * holds. `--counts` adds how many rows each table has, and nothing more.
 *
 * Two databases with the same output have the same schema. Comments and
 * whitespace inside a statement are left out, outside its quoted literals, so a
 * schema written differently but built the same compares equal. Anything that depends on the order objects
 * were created in is sorted for the same reason.
 *
 *   node scripts/describe-schema.ts <database> [--counts]
 *
 * Self-contained, needing only Node 22.13 or later, so it can be copied next to
 * a database and run there. The database is opened read-only.
 */

type Row = Record<string, unknown>;

export function describe(database: DatabaseSync, counts = false): string {
  const lines: string[] = [];
  const all = (sql: string): Row[] => database.prepare(sql).all() as Row[];
  const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

  const version = all("PRAGMA user_version")[0]?.["user_version"];
  lines.push(`user_version ${String(version)}`);

  const objects = all(
    `SELECT type, name, tbl_name, sql FROM sqlite_schema
     WHERE name NOT LIKE 'sqlite_stat%'
     ORDER BY type, name`,
  );
  for (const object of objects) {
    lines.push(
      "",
      `${String(object["type"])} ${String(object["name"])} on ${String(object["tbl_name"])}`,
    );
    if (typeof object["sql"] === "string")
      lines.push(`  ${normalised(object["sql"])}`);
  }

  const tables = all(
    `SELECT name, type, ncol, wr, strict FROM pragma_table_list
     WHERE schema = 'main' AND name NOT LIKE 'sqlite_%'
     ORDER BY name`,
  );
  for (const table of tables) {
    const name = String(table["name"]);
    lines.push(
      "",
      `table ${name}: type=${String(table["type"])} ncol=${String(table["ncol"])} without_rowid=${String(table["wr"])} strict=${String(table["strict"])}`,
    );

    for (const column of all(`PRAGMA table_xinfo(${quoted(name)})`)) {
      lines.push(
        `  column ${fields(column, ["cid", "name", "type", "notnull", "dflt_value", "pk", "hidden"])}`,
      );
    }

    const indexes = all(`PRAGMA index_list(${quoted(name)})`).sort((a, b) =>
      String(a["name"]).localeCompare(String(b["name"])),
    );
    for (const index of indexes) {
      lines.push(
        `  index ${fields(index, ["name", "unique", "origin", "partial"])}`,
      );
      for (const part of all(
        `PRAGMA index_xinfo(${quoted(String(index["name"]))})`,
      )) {
        lines.push(
          `    ${fields(part, ["seqno", "cid", "name", "desc", "coll", "key"])}`,
        );
      }
    }

    const keys = all(`PRAGMA foreign_key_list(${quoted(name)})`)
      .map(
        (key) =>
          `  foreign_key ${fields(key, ["table", "from", "to", "on_update", "on_delete", "match"])}`,
      )
      .sort();
    lines.push(...keys);

    if (counts) {
      const rows = all(`SELECT count(*) AS n FROM ${quoted(name)}`)[0]?.["n"];
      lines.push(`  rows ${String(rows)}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

/** Every character of a quoted literal or identifier is part of what it says. */
function normalised(sql: string): string {
  const parts: string[] = [];
  let code = "";
  let at = 0;
  while (at < sql.length) {
    const char = sql[at] ?? "";
    if (sql.startsWith("--", at)) {
      const end = sql.indexOf("\n", at);
      at = end === -1 ? sql.length : end;
    } else if (sql.startsWith("/*", at)) {
      const end = sql.indexOf("*/", at + 2);
      at = end === -1 ? sql.length : end + 2;
    } else if (char === "'" || char === '"') {
      const end = sql.indexOf(char, at + 1);
      const close = end === -1 ? sql.length : end + 1;
      parts.push(collapsed(code), sql.slice(at, close));
      code = "";
      at = close;
    } else {
      code += char;
      at += 1;
    }
  }
  parts.push(collapsed(code));
  return parts.join("").trim();
}

function collapsed(code: string): string {
  return code.replace(/\s+/g, " ").replace(/\s*([(),;])\s*/g, "$1");
}

function fields(row: Row, names: readonly string[]): string {
  return names.map((name) => `${name}=${String(row[name])}`).join(" ");
}

if (import.meta.main) {
  const [path, ...rest] = process.argv.slice(2);
  if (path === undefined || rest.some((flag) => flag !== "--counts")) {
    process.stderr.write(
      "usage: node describe-schema.ts <database> [--counts]\n",
    );
    process.exit(2);
  }
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    process.stdout.write(describe(database, rest.includes("--counts")));
  } finally {
    database.close();
  }
}
