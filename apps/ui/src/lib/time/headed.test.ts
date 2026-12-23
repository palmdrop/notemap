import { expect, test } from "vitest";

import { headedAtFor, headed } from "./headed";

const at = (month: number, day: number, hour: number) =>
  new Date(2026, month - 1, day, hour).toISOString();

/** A few days after the September rows, so each of them is a day of its own. */
const NOW = new Date(2026, 8, 14, 12).getTime();

const row = (id: string, day: number, hour: number, month = 9) => ({
  id,
  createdAt: at(month, day, hour),
});
type Row = ReturnType<typeof row>;

const byCapture = (rows: readonly Row[], now = NOW) =>
  headed(
    rows,
    now,
    (one) => one.createdAt,
    (one) => one.id,
  );

const read = (drawn: ReturnType<typeof byCapture>) =>
  drawn.map((one) =>
    one.kind === "heading"
      ? one.key
      : `${one.key}${one.opens ? "*" : ""}${one.dated ? "#" : ""}`,
  );

test("heads the first row of each day, oldest first", () => {
  expect(
    read(byCapture([row("a", 11, 9), row("b", 11, 16), row("c", 12, 8)])),
  ).toEqual(["day:2026-09-11", "a*", "b", "day:2026-09-12", "c*"]);
});

test("heads the first row of each day, newest first", () => {
  expect(
    read(byCapture([row("c", 12, 8), row("b", 11, 16), row("a", 11, 9)])),
  ).toEqual(["day:2026-09-12", "c*", "day:2026-09-11", "b*", "a"]);
});

test("past a week, heads a month once and dates the rows under it", () => {
  expect(
    read(
      byCapture([
        row("a", 13, 9),
        row("b", 2, 9),
        row("c", 1, 9),
        row("d", 30, 9, 8),
      ]),
    ),
  ).toEqual([
    "day:2026-09-13",
    "a*",
    "month:2026-09",
    "b*#",
    "c#",
    "month:2026-08",
    "d*#",
  ]);
});

test("past a year, heads the year once and dates the rows under it", () => {
  expect(
    read(
      byCapture([
        { id: "a", createdAt: new Date(2025, 9, 1, 9).toISOString() },
        { id: "b", createdAt: new Date(2025, 8, 30, 9).toISOString() },
        { id: "c", createdAt: new Date(2025, 0, 2, 9).toISOString() },
      ]),
    ),
  ).toEqual(["month:2025-10", "a*#", "year:2025", "b*#", "c#"]);
});

test("counts the rows each heading heads", () => {
  const counts = byCapture([
    row("a", 13, 9),
    row("b", 2, 9),
    row("c", 1, 9),
  ]).flatMap((one) => (one.kind === "heading" ? [one.count] : []));

  expect(counts).toEqual([1, 2]);
});

test("keys a heading by its band, so it stays put as the rows under it go", () => {
  const before = byCapture([row("a", 11, 9), row("b", 11, 16)]);
  const after = byCapture([row("b", 11, 16)]);

  expect(before[0]?.key).toBe(after[0]?.key);
  expect(read(after)).toEqual(["day:2026-09-11", "b*"]);
});

test("gives a band read twice out of order a key of its own", () => {
  const keys = byCapture([
    row("a", 11, 9),
    row("b", 12, 8),
    row("c", 11, 16),
  ]).map((one) => one.key);

  expect(new Set(keys).size).toBe(keys.length);
});

test("a day becomes its month's once the clock is a week past it", () => {
  const rows = [row("a", 11, 9)];
  expect(read(byCapture(rows))).toEqual(["day:2026-09-11", "a*"]);
  expect(read(byCapture(rows, new Date(2026, 8, 18, 0, 1).getTime()))).toEqual([
    "month:2026-09",
    "a*#",
  ]);
});

test("heads each row by the instant it is told, as a list read by when rows were processed is", () => {
  const processed = [
    { ...row("a", 2, 9), processedAt: at(9, 13, 9) },
    { ...row("b", 1, 9), processedAt: at(9, 12, 9) },
  ];
  const drawn = headed(
    processed,
    NOW,
    headedAtFor("processed"),
    (one) => one.id,
  );

  expect(read(drawn)).toEqual(["day:2026-09-13", "a*", "day:2026-09-12", "b*"]);
  expect(
    read(headed(processed, NOW, headedAtFor("capture"), (one) => one.id)),
  ).toEqual(["month:2026-09", "a*#", "b#"]);
});
