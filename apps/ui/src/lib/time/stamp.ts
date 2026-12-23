/**
 * How the register writes a time: fixed width, so a column of them is countable.
 * Local, because the reader's day is what a dated entry is about.
 */
const pad = (value: number) => String(value).padStart(2, "0");

export function dayOf(at: string): string {
  const when = new Date(at);
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
}

export function timeOf(at: string): string {
  const when = new Date(at);
  return `${pad(when.getHours())}:${pad(when.getMinutes())}`;
}

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export function weekdayOf(at: string): string {
  return WEEKDAYS[new Date(at).getDay()] ?? "";
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Under a band that says the month or the year: the rest of the date, narrow enough for the time's column. */
export function shortDayOf(at: string): string {
  const when = new Date(at);
  return `${MONTHS[when.getMonth()] ?? ""} ${pad(when.getDate())}`;
}

/** Inside a line of prose, where the year is already implied by the row. */
export function briefly(at: string): string {
  const when = new Date(at);
  return `${pad(when.getMonth() + 1)}-${pad(when.getDate())} ${timeOf(at)}`;
}

/** Coarse past a minute: a reader wants to know whether it was just now. */
export function since(at: string, now: number = Date.now()): string {
  const seconds = Math.max(
    0,
    Math.round((now - new Date(at).getTime()) / 1000),
  );

  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return briefly(at);
}
