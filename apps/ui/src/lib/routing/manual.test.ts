import { expect, test } from "vitest";

import { markOf, placeOf, placeRows } from "./manual";

const VAULT = { id: "vault", name: "Vault" };
const BOARD = { id: "board", name: "Old boards" };

const labels = (rows: ReturnType<typeof placeRows>) =>
  rows.map((row) =>
    row.kind === "destination"
      ? `d:${row.label}`
      : `${row.fresh === true ? "+" : "w"}:${row.label}`,
  );

test("offers the destinations first, then the words earlier marks used", () => {
  expect(labels(placeRows([VAULT, BOARD], ["obsidian"], ""))).toEqual([
    "d:Vault",
    "d:Old boards",
    "w:obsidian",
  ]);
});

test("leaves out a retired destination, and words that name a destination", () => {
  expect(
    labels(placeRows([VAULT, { ...BOARD, retired: true }], ["vault", "x"], "")),
  ).toEqual(["d:Vault", "w:x"]);
});

test("reads words and a destination's name as the same where they fold alike", () => {
  const ECLAIR = { id: "eclair", name: "Éclair", retired: false };
  expect(labels(placeRows([ECLAIR], ["eclair"], ""))).toEqual(["d:Éclair"]);
});

test("offers earlier words that fold alike once, as the most used spelling", () => {
  expect(
    labels(
      placeRows([], ["Apple Notes", "x", "apple notes", "Äpple notes"], ""),
    ),
  ).toEqual(["w:Apple Notes", "w:x"]);
});

test("marks a destination whose name was typed whole, rather than the same words", () => {
  const rows = placeRows([VAULT], [], "vault");
  expect(labels(rows)).toEqual(["d:Vault"]);
  expect(placeOf(rows[0])).toEqual({ destination: "vault" });
});

test("offers what was typed after what begins with or holds it, before what only holds its letters", () => {
  const JOBS = { id: "jobs", name: "Jobs" };
  expect(labels(placeRows([VAULT, JOBS, BOARD], ["obsidian"], "ob"))).toEqual([
    "d:Jobs",
    "w:obsidian",
    "+:ob",
    "d:Old boards",
  ]);
});

test("takes a row as a place, and no row as by hand", () => {
  expect(placeOf({ kind: "words", label: "Apple Notes" })).toEqual({
    words: "Apple Notes",
  });
  expect(placeOf(undefined)).toBeUndefined();
});

test("keeps no note that is only spaces", () => {
  expect(markOf(undefined, "  ")).toEqual({});
  expect(markOf({ words: "x" }, " p.12 ")).toEqual({
    place: { words: "x" },
    note: "p.12",
  });
});
