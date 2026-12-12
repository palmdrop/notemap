import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { migrate } from "@notemap/sqlite";
import { describe, expect, it } from "vitest";

import { describe as described } from "../../../../scripts/describe-schema";
import { BASELINE, MIGRATIONS } from "./migrations";

const AT_37 = readFileSync(
  new URL("testing/schema-v37.txt", import.meta.url),
  "utf8",
);

describe("the baseline", () => {
  it("builds exactly the schema the 37 migrations before it built", () => {
    const database = new DatabaseSync(":memory:");

    migrate(database, [], "pool", BASELINE);

    expect(described(database)).toBe(AT_37);
  });

  it("is checked against the schema the 37 migrations build", () => {
    const database = new DatabaseSync(":memory:");
    database.function("notemap_fold", (text) => String(text));

    migrate(database, MIGRATIONS, "pool");

    expect(described(database)).toBe(AT_37);
  });
});
