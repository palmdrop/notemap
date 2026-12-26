import { expect, test } from "vitest";

import { SHOWN, tagRows, valueRows } from "./offer";

const entries = (...names: string[]) =>
  names.map((name) => ({ label: name, value: name }));

const labels = (rows: readonly { label: string; fresh?: boolean }[]) =>
  rows.map((row) => (row.fresh === true ? `+ ${row.label}` : row.label));

/** A long offer is a sample while the line is empty, and the whole list once typing narrows it. */
test("offers a handful while the line is empty, and the whole narrowed list once typing", () => {
  const many = entries(
    ...Array.from({ length: 12 }, (_, at) => `tag-${String(at)}`),
  );

  expect(tagRows(many, [], "")).toHaveLength(SHOWN);
  // "tag-1", "tag-10" and "tag-11" all match, and none is held back.
  expect(labels(tagRows(many, [], "tag-1"))).toEqual([
    "tag-1",
    "tag-10",
    "tag-11",
  ]);
});

test("a carried tag typed again is not offered as new", () => {
  expect(tagRows([], ["reading"], "reading")).toEqual([]);
  expect(tagRows([], ["reading"], "READING")).toEqual([]);
});

test.each([
  ["cat", ["cathedral", "+ cat", "chart"]],
  ["crt", ["+ crt", "chart"]],
  ["chart", ["chart"]],
])(
  "typed %s, a fresh name goes after what begins with or holds it, and ahead of the rest",
  (typed, offered) => {
    expect(labels(tagRows(entries("chart", "cathedral"), [], typed))).toEqual(
      offered,
    );
  },
);

test("a near-equal tag is marked first, and the fresh name is still offered beneath it", () => {
  expect(labels(tagRows(entries("to-watch"), [], "To watch"))).toEqual([
    "to-watch",
    "+ To watch",
  ]);
  expect(labels(tagRows(entries("café"), [], "cafe"))).toEqual([
    "café",
    "+ cafe",
  ]);
  expect(labels(tagRows(entries("and-so", "and so"), [], "andso"))).toEqual([
    "and-so",
    "and so",
    "+ andso",
  ]);
});

test("a fresh name goes ahead of a tag that holds its words only out of order", () => {
  expect(labels(tagRows(entries("to-watch"), [], "watch to"))).toEqual([
    "+ watch to",
    "to-watch",
  ]);
});

test("an empty line rules the first trigger tag off from the rest, and only where there is a rest", () => {
  const fires = (name: string) =>
    name.startsWith("route/") ? "a template" : undefined;

  expect(
    tagRows(entries("route/a", "plain", "route/b"), [], "", fires),
  ).toEqual([
    { label: "plain" },
    { label: "route/a", apart: true },
    { label: "route/b", apart: false },
  ]);
  expect(tagRows(entries("route/a"), [], "", fires)).toEqual([
    { label: "route/a", apart: false },
  ]);
});

test("a closed field offers only what it holds, whatever is typed", () => {
  const closed = entries("append", "prepend");

  expect(labels(valueRows(closed, "", true))).toEqual(["append", "prepend"]);
  expect(labels(valueRows(closed, "pre", true))).toEqual(["prepend"]);
  expect(labels(valueRows(closed, "middle", true))).toEqual([]);
});

test("a listed field offers what is typed as a row of its own, unless it is listed", () => {
  const listed = [
    { label: "## Inbox", value: "Inbox" },
    { label: "## Later", value: "Later" },
  ];

  expect(valueRows(listed, "", false)).toEqual([
    { label: "## Inbox", value: "Inbox" },
    { label: "## Later", value: "Later" },
  ]);
  expect(valueRows(listed, "inbox", false)).toEqual([
    { label: "## Inbox", value: "Inbox" },
  ]);
  expect(valueRows(listed, "Reading", false)).toEqual([
    { label: "Reading", value: "Reading", fresh: true },
  ]);
});
