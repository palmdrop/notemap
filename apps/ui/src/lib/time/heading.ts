import { dayOf, weekdayOf } from "./stamp";
import { daysAgo } from "./when";

/**
 * How much of the calendar one band heads. A week back each day is told
 * apart; then a month is; past a year, a year.
 */
export type Span = "day" | "month" | "year";

export type Heading = {
  readonly span: Span;
  /** The same for every instant the band heads, so it stays put while its rows come and go. */
  readonly key: string;
  /** In the display face: `today`, `monday`, `november`, `2025`. */
  readonly word: string;
  /** The date beside the word, on a day's band alone. */
  readonly date?: string;
};

const DAYS_TOLD_APART = 7;
const MONTHS_TOLD_APART = 12;

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

const pad = (value: number) => String(value).padStart(2, "0");

/** The band an instant falls under, read on the reader's own calendar. */
export function headingOf(at: string, now: number): Heading {
  const when = new Date(at);
  const ago = daysAgo(when.getTime(), now);

  if (ago < DAYS_TOLD_APART) {
    const day = dayOf(at);
    return {
      span: "day",
      key: `day:${day}`,
      word: ago <= 0 ? "today" : ago === 1 ? "yesterday" : weekdayOf(at),
      date: day,
    };
  }

  const today = new Date(now);
  // Whole months, so no month is split between its own band and its year's.
  const earliest = new Date(
    today.getFullYear(),
    today.getMonth() - (MONTHS_TOLD_APART - 1),
    1,
  );
  const year = when.getFullYear();
  if (when < earliest) {
    return { span: "year", key: `year:${String(year)}`, word: String(year) };
  }

  const month = MONTHS[when.getMonth()] ?? "";
  return {
    span: "month",
    key: `month:${String(year)}-${pad(when.getMonth() + 1)}`,
    word: year === today.getFullYear() ? month : `${month} ${String(year)}`,
  };
}
