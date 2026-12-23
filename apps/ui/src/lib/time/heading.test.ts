import { expect, test } from "vitest";

import { headingOf } from "./heading";
import { shortDayOf } from "./stamp";

/** In the reader's own zone: a band is about the day on their calendar. */
const local = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).toISOString();

const NOW = new Date(2026, 11, 23, 9).getTime();
const read = (at: string) => {
  const { span, key, word, date } = headingOf(at, NOW);
  return [span, key, word, date];
};

test("names today, yesterday and the weekdays of the six days before", () => {
  expect(read(local(2026, 12, 23, 23))).toEqual([
    "day",
    "day:2026-12-23",
    "today",
    "2026-12-23",
  ]);
  expect(read(local(2026, 12, 22, 0))).toEqual([
    "day",
    "day:2026-12-22",
    "yesterday",
    "2026-12-22",
  ]);
  expect(read(local(2026, 12, 17))).toEqual([
    "day",
    "day:2026-12-17",
    "thursday",
    "2026-12-17",
  ]);
});

test("an instant ahead of the clock is today", () => {
  expect(read(local(2026, 12, 24))[2]).toBe("today");
});

test("seven days back is its month's, not a day of its own", () => {
  expect(read(local(2026, 12, 16, 23))).toEqual([
    "month",
    "month:2026-12",
    "december",
    undefined,
  ]);
});

test("a month outside this year says its year", () => {
  expect(read(local(2026, 1, 31))).toEqual([
    "month",
    "month:2026-01",
    "january",
    undefined,
  ]);
  expect(
    headingOf(local(2026, 12, 23), new Date(2027, 0, 9).getTime()).word,
  ).toBe("december 2026");
});

test("the twelve months back are months, whole, and before them a year", () => {
  expect(read(local(2026, 1, 1, 0))).toEqual([
    "month",
    "month:2026-01",
    "january",
    undefined,
  ]);
  expect(read(local(2025, 12, 31, 23))).toEqual([
    "year",
    "year:2025",
    "2025",
    undefined,
  ]);
});

test("a year back from January, the months run into the year before", () => {
  const now = new Date(2027, 0, 9).getTime();
  expect(headingOf(local(2026, 2, 1, 0), now).word).toBe("february 2026");
  expect(headingOf(local(2026, 1, 31), now).key).toBe("year:2026");
  expect(headingOf(local(2027, 1, 1), now).word).toBe("january");
});

test("writes the day of a dated row as its month's letters and the day", () => {
  expect(shortDayOf(local(2026, 9, 3))).toBe("Sep 03");
  expect(shortDayOf(local(2026, 4, 23))).toBe("Apr 23");
});
