# 85. A band heads a day, a month or a year, by how recent

**Date**: 2026-12-23
**Status**: Accepted. Amends [ADR 73](0073-the-register-is-read-by-day-and-the-rail-goes.md)'s "each day has a heading".
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

ADR 73 gave every day a band: the weekday, the date and the count. On a long queue or feed the
weekday stops meaning anything a week back, and old captures sit one to a band. Each gets a rule
and a heading whose only job is the date. How should the register be headed once rows are
older than a week?

---

## Decision drivers

- **The weekday helps only while it names one day.** Within a week, `monday` is a day; past it,
  the date says the same, more precisely.
- **A relative word that repeats is noise.** Seven bands in a row reading `last week` tell the
  reader nothing about any one of them.
- **Each row keeps its date visible.** A band wider than a day must not leave a row's day to be
  worked out.
- **The time column stays the width of a time.** It also holds the round check while rows are
  being marked, and every row's words line up across it.

---

## Considered options

1. **Keep a band per day**, with `today`, `yesterday` and the weekday for the last week and the
   date alone after.
2. **Relative words all the way back**: `monday last week`, `earlier this month`, `last month`.
3. **Period headings over the day bands**: two sticky levels.
4. **Day bands for the last week, then a band per month, then a band per year**, with each row
   under a wider band saying its own day.

The mockups were drawn side by side at phone width and chosen from there.

---

## Decision outcome

Chosen: **Option 4**.

- **A band per day for the last seven days**: `today`, `yesterday` or the weekday, then the date
  and the count.
- **A band per month for this month and the 11 before it**, whole months: `november`, and
  `november 2025` for a month outside the current year.
- **A band per year before that**: `2025`.
- **A row under a month or a year says its day** in the time column, as the month's letters and the
  day (`Sep 03`) over the time. The day is bold and the time is not, until marking spends bold on
  saying what is marked. On the index the two share a line. Read aloud, the stamp is the whole
  instant, as it is under a day.
- **The bands move at the reader's midnight** with no reload.

### Consequences

- **Good**: a long list is a band per month rather than a band per row. Scrolling past the last
  week reads as the bands changing kind.
- **Good**: no word repeats from one band to the next.
- **Bad**: a row's day under a month is in two places, the band's month and the row's letters.
- **Neutral**: from January, the oldest of the 12 months is last year's, so its year's band can
  follow its own months' bands.

---

## Pros and cons of the options

### Option 1

- **Good**: the smallest change.
- **Bad**: old captures still sit one to a band.

### Option 2

- **Good**: every band has a word.
- **Bad**: the word repeats once per day for a week, and for every day of a month.

### Option 3

- **Good**: landmarks without dropping the day bands.
- **Bad**: two sticky headings hold the top of a phone's screen, and old captures still sit one to
  a band.

### Option 4

- **Good**: fewer bands the older the rows, each one named once.
- **Bad**: a row under a wider band draws two lines in its time column.
