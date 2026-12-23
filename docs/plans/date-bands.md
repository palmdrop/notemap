# Bands by how recent

**Date**: 2026-12-23
**Status**: In progress
**Spec**: `docs/specs/shell/row.md`, `docs/specs/shell/log.md`, `docs/specs/shell.md`
**Closed**:

---

## Goal

The queue, the feed (rows and index), and the log head the last seven days with a band per day
(`today`, `yesterday` or the weekday, then the date and the count). Each of the current and 11
preceding calendar months gets one band. Anything older gets one band per year. A row under a month
or year band shows a lettered date (`Sep 03`), bold, over its time in normal weight, inside the
existing time column. The labels change at local midnight with no reload. The item's header follows
the same words.

Option E5 of the `date-bands` mockup is the picture of this.

---

## Tasks

### Phase 0: branch

- [x] Worktree on `agent/date-bands`

### Phase 1: the vocabulary, pure (no dependencies)

- [x] In `$lib/time/`, a heading for an instant read against now: its span (day, month or year), a
      stable key (`day:2026-12-21`, `month:2026-11`, `year:2025`), and its words. Day: `today`,
      `yesterday`, weekday under 7 days. Month: `november`, plus the year outside the current year.
      Year: `2025`. Built from `when.ts`'s local `startOfDay` rather than a second copy.
- [x] The lettered short date, `Sep 03`, beside `dayOf`/`timeOf` in `stamp.ts`.
- [x] The item header's words: `today 14:02`, `monday 14:02`, `Sep 03 14:02` in the 12-month window,
      `Sep 03 2025 14:02` past it.
- [x] One local-day clock (`$lib/time/today.svelte.ts`) that changes at midnight. `Glance.svelte`
      moves onto it instead of keeping its own interval.
- [x] Tests at the edges: 6 vs 7 days, the first of the month 11 months back vs the day before it,
      a year boundary, midnight. The clock reads `Date`, so fake timers drive it.
- [x] Commit

Verify: `pnpm --filter ui test`; mutation run over `lib/time` if it is opted in.

### Phase 2: grouping (depends on 1)

- [x] `byDay` in `days.ts` becomes grouping by heading, taking `now`. A heading carries its span,
      and a row knows whether its heading is a day.
- [x] The log drops its own heads loop in `Log.svelte` for the shared grouping. That loop is a
      near-copy of `byDay` keyed by row rather than by heading.
- [x] Remove `plain` and the Index's `byDay` prop. No caller passes `byDay={false}`; it is the
      rail's leftover since ADR 73.
- [x] `days.test.ts` and `log.test.ts` pin the clock. Their fixtures are September 2026, so on the
      wall clock they would fall under month bands.
- [x] Commit

Verify: `pnpm --filter ui test`; reverting the span rule fails the new tests.

### Phase 3: drawing (depends on 2)

- [x] `Day.svelte` draws each span: word, date and count for a day; the band's words and count for
      a month or year.
- [x] `Stamp.svelte`'s `dated` draws the lettered date over the time, the date bold and the time
      normal, stacked at every width on a row. It stays one line in the index. The `sr-only` and
      `datetime` still name the whole instant.
- [x] `Row`, `IndexLine`, `LogRow` and `BatchRow` pass `dated` from their heading's span.
      `BatchEntry` keeps dating an entry whose day differs from its batch's.
- [x] `ItemHead.svelte` uses phase 1's header words.
- [x] Component tests: a dated row under a month band, an undated row under a day band, a band's
      words at each span, the header past the window.
- [x] Commit

Verify: `pnpm check`; `agent stage agent/date-bands` and scroll a seeded queue, feed and log on a
phone width.

- [ ] Staged and looked at on a phone width

### Phase 4: docs (lands with 3)

- [x] An ADR amending ADR 73's "each day has a heading", and a line for it in the ADR README
- [x] `row.md` Rows by day (and "the row keeps only its time"), `log.md` The log, and
      `shell.md`'s processed-order bullet say what is built
- [x] `pnpm lint`; commit

---

## As built

- The grouping is `headed()` in `$lib/time/headed.ts` (was `days.ts`), its entries `heading` or
  `row`. The band is `register/Heading.svelte` (was `Day.svelte`), marked `data-heading`.
- Removing `plain` also removed the index's gap between lines more than half a day apart, which
  only the un-banded index drew.
- The date is in the display face, in the time's weight, and the time column is 3.75rem, up from
  3.25rem: bold in a 3.25rem column, it crowded the words beside it. A stamp is not
  underlined under the pointer. The time's line height is the body's, so a stamp sits on the
  baseline of the words beside it.
- The index took the fallback: a lettered date, inline, in the index's own weights.

## Unknowns

- **Weights in the index.** The index spends bold on the selected line, which clashes with "date
  bold, time normal". Fallback: index lines keep the index's own weight rule and only gain the
  lettered date, inline.
- **Fit.** `Sep 03` in bold `text-time` was measured in the mockup, not in the app, against
  `--spacing-time` (3.25rem), which also holds the selection circle. Fallback: normal-weight date,
  or a wider token, raised with the developer before choosing.
- **Processed order.** `shell.md` says on purpose that a row's time stays its capture time. Under
  `november` (processed), a row captured in October reads `Oct 14`. This plan keeps that. A dated
  stamp makes the mismatch visible rather than hidden, which is either an improvement or a reason
  to revisit; that is the developer's call.
- **Midnight.** At midnight a row moves from a day band to a month band and its stamp gains a date.
  The heading's key changes, so the band transitions. Fallback if it jars: no motion when a
  heading changes key because of the clock.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Every test that touches a band pins `now`. The current fixtures pass only because nothing reads the
clock yet.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
