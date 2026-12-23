import { expect, test } from "vitest";

import { shortDayOf, weekdayOf } from "./stamp";

const local = (month: number, day: number) =>
  new Date(2026, month - 1, day, 12).toISOString();

test("names the weekday, lowercase", () => {
  expect(weekdayOf(local(9, 13))).toBe("sunday");
});

test("writes the day of a dated row as its month's letters and the day", () => {
  expect(shortDayOf(local(9, 3))).toBe("Sep 03");
  expect(shortDayOf(local(4, 23))).toBe("Apr 23");
});
