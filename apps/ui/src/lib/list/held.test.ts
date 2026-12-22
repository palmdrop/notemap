import { expect, test } from "vitest";

import { anItem } from "@notemap/client/testing";

import { besideTaken, heldIn, placeOf } from "./held";

const at = (hour: number) =>
  `2026-09-12T${String(hour).padStart(2, "0")}:00:00.000Z`;
const one = anItem("one", { createdAt: at(8) });
const two = anItem("two", { createdAt: at(9) });
const three = anItem("three", { createdAt: at(10) });

test("puts a row back where the order reads it, either way round", () => {
  expect(placeOf([one, three], two, "oldest-first")).toBe(1);
  expect(placeOf([three, one], two, "newest-first")).toBe(1);
});

test("puts a row past every other at the end", () => {
  expect(placeOf([one, two], three, "oldest-first")).toBe(2);
  expect(placeOf([], three, "newest-first")).toBe(0);
});

test("puts a row back by when it was processed on a list read by it", () => {
  const decided = anItem("decided", { createdAt: at(7), processedAt: at(11) });
  expect(placeOf([three, two], decided, "newest-first", "processed")).toBe(0);
  expect(placeOf([three, two], decided, "newest-first")).toBe(2);
});

const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id);
const byCapture = { order: "newest-first", by: "capture" } as const;

test.each([
  ["nothing selected", undefined, undefined, undefined, "three two one"],
  [
    "a selected row with no copy yet",
    "two",
    undefined,
    undefined,
    "three two one",
  ],
  ["a selected row still listed", "two", two, 0, "three two one"],
])("draws the list as it is, %s", (_, selected, copy, stood, drawn) => {
  expect(
    ids(heldIn([three, two, one], { ...byCapture, selected, copy, stood })),
  ).toEqual(drawn.split(" "));
});

test.each([
  ["where it stood, not where the order puts it", 0, "two three one"],
  ["at the end, where it stood past the rows left", 5, "three one two"],
  ["where the order puts it, where it never stood", undefined, "three two one"],
])(
  "puts back a selected row the list no longer holds %s",
  (_, stood, drawn) => {
    expect(
      ids(
        heldIn([three, one], {
          ...byCapture,
          selected: "two",
          copy: two,
          stood,
        }),
      ),
    ).toEqual(drawn.split(" "));
  },
);

test("on a list read by processed time, keeps a selected row where it stood until let go", () => {
  const decided = anItem("two", { createdAt: at(9), processedAt: at(11) });
  const read = { order: "newest-first", by: "processed" } as const;
  const live = [decided, three, one];

  expect(
    ids(heldIn(live, { ...read, selected: "two", copy: decided, stood: 1 })),
  ).toEqual(["three", "two", "one"]);
  expect(
    ids(
      heldIn(live, { ...byCapture, selected: "two", copy: decided, stood: 1 }),
    ),
  ).toEqual(["two", "three", "one"]);
  expect(
    ids(
      heldIn(live, {
        ...read,
        selected: "two",
        copy: decided,
        stood: undefined,
      }),
    ),
  ).toEqual(["two", "three", "one"]);
});

test.each([
  [
    "the first row after it the batch leaves",
    ["a", "b", "c", "d"],
    "b",
    ["a", "b", "c"],
    "d",
  ],
  [
    "the last row before it, where none is left after",
    ["a", "b", "c"],
    "c",
    ["b", "c"],
    "a",
  ],
  [
    "nothing, where the batch takes every row",
    ["a", "b"],
    "a",
    ["a", "b"],
    undefined,
  ],
] as const)(
  "a selection on a row a batch takes goes to %s",
  (_, rows, selected, taken, next) => {
    expect(besideTaken(rows, selected, taken)).toBe(next);
  },
);
