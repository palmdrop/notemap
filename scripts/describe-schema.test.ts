import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";

import { describe as described } from "./describe-schema.ts";

const schemaOf = (sql: string) => {
  const database = new DatabaseSync(":memory:");
  database.exec(sql);
  const description = described(database);
  database.close();
  return description;
};

describe("describe", () => {
  it("reads a schema the same however its statements are laid out and commented", () => {
    assert.equal(
      schemaOf(`CREATE TABLE t (
        a TEXT CHECK (a IN ('x', 'y')), -- why
        /* and how */ b INTEGER
      )`),
      schemaOf(`CREATE TABLE t(a TEXT CHECK(a IN('x','y')),b INTEGER)`),
    );
  });

  it("keeps whitespace inside a literal, which is part of what it says", () => {
    assert.notEqual(
      schemaOf(`CREATE TABLE t (a TEXT CHECK (a IN ('x  y')))`),
      schemaOf(`CREATE TABLE t (a TEXT CHECK (a IN ('x y')))`),
    );
  });

  it("keeps a literal that holds what would elsewhere start a comment", () => {
    assert.match(
      schemaOf(
        `CREATE TABLE t (a TEXT CHECK (a <> '-- not a comment /* nor this */'))`,
      ),
      /CHECK\(a <> '-- not a comment \/\* nor this \*\/'\)/,
    );
  });
});
