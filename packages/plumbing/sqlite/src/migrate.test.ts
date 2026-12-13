import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { type Baseline, migrate } from "./migrate";

const BASELINE: Baseline = {
  version: 3,
  schema: "CREATE TABLE built (id INTEGER);",
  upgradeThrough: "v1.4.x",
};

const FOLLOWING = [
  "CREATE TABLE fourth (id INTEGER);",
  "CREATE TABLE fifth (id INTEGER);",
];

function at(version: number): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  database.exec(`PRAGMA user_version = ${version}`);
  return database;
}

function versionOf(database: DatabaseSync): number {
  return (
    database.prepare("PRAGMA user_version").get() as { user_version: number }
  ).user_version;
}

function tablesOf(database: DatabaseSync): string[] {
  return (
    database
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
      .all() as { name: string }[]
  )
    .map((row) => row.name)
    .sort();
}

describe("a database migrated from a baseline", () => {
  it("is built from the baseline when new, then takes what follows it", () => {
    const database = at(0);

    migrate(database, FOLLOWING, "pool", BASELINE);

    expect(tablesOf(database)).toEqual(["built", "fifth", "fourth"]);
    expect(versionOf(database)).toBe(5);
  });

  it("is stamped with the baseline's version when nothing follows it", () => {
    const database = at(0);

    migrate(database, [], "pool", BASELINE);

    expect(tablesOf(database)).toEqual(["built"]);
    expect(versionOf(database)).toBe(3);
  });

  it("runs nothing at the baseline's version but what follows it", () => {
    const database = at(3);

    migrate(database, FOLLOWING, "pool", BASELINE);

    expect(tablesOf(database)).toEqual(["fifth", "fourth"]);
    expect(versionOf(database)).toBe(5);
  });

  it("runs only what it has not yet run, past the baseline", () => {
    const database = at(4);

    migrate(database, FOLLOWING, "pool", BASELINE);

    expect(tablesOf(database)).toEqual(["fifth"]);
    expect(versionOf(database)).toBe(5);
  });

  it.each([1, 2])(
    "refuses one at version %i, older than the baseline, naming the release to upgrade through",
    (version) => {
      const database = at(version);

      expect(() => migrate(database, FOLLOWING, "pool", BASELINE)).toThrow(
        `pool is at schema version ${version}, older than this build upgrades from: upgrade through notemap v1.4.x first, which takes it to 3`,
      );
      expect(tablesOf(database)).toEqual([]);
      expect(versionOf(database)).toBe(version);
    },
  );

  it("refuses one written by a newer build, counting the baseline", () => {
    const database = at(6);

    expect(() => migrate(database, FOLLOWING, "pool", BASELINE)).toThrow(
      "pool was written by a newer notemap: schema version 6, this build knows 5",
    );
    expect(tablesOf(database)).toEqual([]);
  });
});

describe("a database migrated without a baseline", () => {
  const MIGRATIONS = [
    "CREATE TABLE first (id INTEGER);",
    "CREATE TABLE second (id INTEGER);",
  ];

  it("takes every migration when new", () => {
    const database = at(0);

    migrate(database, MIGRATIONS, "auth");

    expect(tablesOf(database)).toEqual(["first", "second"]);
    expect(versionOf(database)).toBe(2);
  });

  it("takes what follows any version it is at", () => {
    const database = at(1);

    migrate(database, MIGRATIONS, "auth");

    expect(tablesOf(database)).toEqual(["second"]);
    expect(versionOf(database)).toBe(2);
  });

  it("refuses one written by a newer build", () => {
    const database = at(3);

    expect(() => migrate(database, MIGRATIONS, "auth")).toThrow(
      "auth was written by a newer notemap: schema version 3, this build knows 2",
    );
  });
});

describe("a database at a negative version, which only a hand edit makes", () => {
  it("is refused with a baseline, rather than taken as at the baseline", () => {
    const database = at(-1);

    expect(() => migrate(database, FOLLOWING, "pool", BASELINE)).toThrow(
      "pool has schema version -1, which no notemap writes",
    );
    expect(tablesOf(database)).toEqual([]);
  });

  it("is refused without one, rather than migrated from the start", () => {
    const database = at(-1);

    expect(() =>
      migrate(database, ["CREATE TABLE first (id INTEGER);"], "auth"),
    ).toThrow("auth has schema version -1, which no notemap writes");
    expect(tablesOf(database)).toEqual([]);
  });
});

describe("a migration that fails", () => {
  it("leaves the database at the last version that committed", () => {
    const database = at(0);

    expect(() =>
      migrate(
        database,
        [...FOLLOWING, "CREATE TABLE fourth (id INTEGER);"],
        "pool",
        BASELINE,
      ),
    ).toThrow(/already exists/);

    expect(tablesOf(database)).toEqual(["built", "fifth", "fourth"]);
    expect(versionOf(database)).toBe(5);
  });
});
