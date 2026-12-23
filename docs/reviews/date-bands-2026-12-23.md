# Review: Bands by how recent (PR #177)

**Date**: 2026-12-23
**Status**: Partially addressed
**Scope**: `apps/ui/src/lib/time/`, `apps/ui/src/components/{list,queue,log,item,frame,primitives}/`, `git diff main...agent/date-bands`
**Plan**: `docs/plans/date-bands.md`
**Spec**: `docs/specs/shell/row.md`, `docs/specs/shell/log.md`, `docs/specs/shell.md`

---

## Overall

The change does what the plan says it does. `headingOf` gets the week, the 12 whole months and the
year edges right, including January's months running back into the previous year. `headed()`
replaces both `byDay` and the log's own loop. Every derived that needs `today.now` reads it. No
behaviour bug was found. The gaps were in the tests and in leftovers: nothing checked that a list
re-bands at midnight, which was the main reactivity claim. The new item-header and log tests
passed only in time zones near UTC. One test still selected `[data-day]`, which no longer exists,
so it checked nothing. The index's gap was removed, but its token, `Body`'s prop and two spec
sentences describing it were left behind. Findings 1–10 are fixed. 11–14 are for the developer.

---

## Bugs

None.

---

## Design

### 1. Nothing proved a list moves its bands at midnight

`listing.svelte.ts:199`, `Index.svelte:75`, `Log.svelte:97`, `ItemHead.svelte:137`. Each reads
`today.now`, and that read is what makes it redraw when the day turns. The only test was of the
clock itself (`today.svelte.test.ts`). Replacing `today.now` with `Date.now()` in any of the four
files left every test green, so the plan's "the labels change at local midnight with no reload"
had no test behind it outside `Glance`.

Fixed: rollover tests at 23:59:30 that advance a minute and expect the week-old day to join its
month. They are `List.test.ts:830` (timeline and index), `log.test.ts:758` and
`ItemHead.test.ts:249`. Each one fails when its file's `today.now` becomes `Date.now()`.

### 2. New tests depended on the reader's time zone

`ItemHead.test.ts` (header words) used `QUEUED`, captured at `10:00Z`. The log's two band tests used
`…Z` instants. Under `TZ=Pacific/Kiritimati` or `TZ=Pacific/Pago_Pago`, all five failed: the
header read `tuesday`/`Nov 03`, and the log split or merged days. Bands are read on the local
calendar, so the fixtures have to be local too.

Fixed: `ItemHead.test.ts:219` (`CAPTURED`, local) and `log.test.ts:711` (`local()`). All pass in
both zones and in the default one.

### 3. A test asserted that an attribute no longer drawn was absent

`Item.test.ts:315` asserted `[data-day]` is absent from the item view. Nothing draws `data-day` any
more, so the assertion could not fail.

Fixed: it now checks `[data-heading]`, the attribute `Heading.svelte` draws.

### 4. The index's gap was removed, but parts of it were left behind

The PR removed the index's gap between lines more than half a day apart. Still left:
`Body.svelte`'s `gap` prop, which no caller passed; `--spacing-gap-time` in `tokens.css`, whose last
user was that prop; `shell.md`'s token list (`gap-time`, "after a gap in the day"); `log.md`'s "so no
gap opens under it" and the matching comment in `Log.svelte`; and the log test's
`className.includes("gap-time")` check on `.col-start-1` rails, which never carried that class.

Fixed: all removed. The log test is now "heads each day with how many it holds"
(`log.test.ts:719`).

---

## Minor

### 5. The spec said the day is bold. On the index it is not.

`row.md:238` said "the day bold and the time not", then "On the index the day and the time share a
line". `Stamp.svelte` draws the index's inline day in normal weight (the plan's "As built" says
so), and `marks.test.ts` asserts it.

Fixed: `row.md:239` adds "and neither is bold".

### 6. Stale "day" names where a band now heads more than a day

`dayAt`/`dayAtFor` (`headed.ts`, `listing.svelte.ts`, `Index.svelte`, `List.svelte`); "a later day's
heading" (`Heading.svelte:33`); "The day headings" (`stuck.svelte.ts:69`); "a day's band"
(`tokens.css`); "a held day band" (`shell.md:796`); "The day bands count their rows" (`log.md`).

Fixed: `headedAt`/`headedAtFor` (`headed.ts:70`), and the comments and spec lines say "band" or
"heading".

### 7. Tests were not next to the code they test

`weekdayOf` was tested in `headed.test.ts` (a leftover from `days.test.ts`), and `shortDayOf` in
`heading.test.ts`. Both live in `stamp.ts`.

Fixed: moved to a new `lib/time/stamp.test.ts`.

### 8. Rows under a year band were never checked for their own date

`headed.ts:62` sets `dated: heading.span !== "day"`. Changing it to `=== "month"` left every test
green.

Fixed: `headed.test.ts:65` heads a month, then a year, and expects every row under them to be
dated. It fails with that mutation.

### 9. Fake timers leaked when a test failed

`ItemHead.test.ts` and `frame.test.ts` (the midnight `Glance` test) called `vi.useRealTimers()` and
`mockRestore()` as the last lines of the test. A failed assertion skips those lines, so the rest
of the file ran on fake timers.

Fixed: restored in `afterEach` (`ItemHead.test.ts:56`, `frame.test.ts:17`).

### 10. Dead branch in the item header

`ItemHead.svelte` derived `heading` as `undefined` when there was no item, then checked
`heading === undefined` inside `{#if item !== undefined}`, where that can never be true.

Fixed: `{@const heading = headingOf(item.createdAt, today.now)}` inside the block
(`ItemHead.svelte:137`).

---

## Open questions

Design calls for the developer. Nothing was changed for these.

### 11. The item header drops the year for a month band from last year

In January 2027, an item from 2 November 2026 sits under the `november 2026` band, but its header
reads `Nov 02 10:00`. `row.md` says both "the item's day as its band would say it" and "`Sep 03`
within the 12 months". The code follows the second. `Nov 02 2026 10:00` would follow the first.

### 12. A batch under a month band mixes two date forms

`BatchRow` shows `Sep 03` over its time. A `BatchEntry` whose day differs from the batch's still
shows the whole `2026-09-04 07:02` (`date="whole"`), so one row has a lettered date and an ISO date.
The plan says to keep it this way. Whether an entry under a month band should use `short` is open.

### 13. Not yet looked at on a phone

The plan's "Staged and looked at on a phone width" is unchecked. It is the only check left on three
unknowns:

- Whether bold `Sep 03` fits `--spacing-time` beside the round check.
- How much one `Sep 03 14:02` line widens the index's shared stamp column.
- Whether the band transition at midnight jars (the plan's Midnight unknown).

jsdom does no layout, so no test here can answer these.

### 14. In processed order, the stamp is still the capture time

A row under `november` (processed) can read `Oct 14`. The plan's Unknowns leave this to the
developer. `shell.md` now says it outright.

---

## Non-issues

- **An instant ahead of the clock reads `today`** — deliberate and tested, as `whenOf` does. Two
  `today` bands would need a capture dated tomorrow.
- **Up to a minute's lag after midnight** — `today.svelte.ts` checks once a minute. That is enough
  for a band, and a hidden tab's timers are throttled to about that anyway.
- **Heading keys and row keys share one keyed `each`** — headings are `day:`/`month:`/`year:`-prefixed
  and rows are ids or `batch:<id>`, so they cannot collide. A band read twice out of order gets a
  `:n` suffix.
- **`text-weekday` now sizes month and year words** — the token was already used for headings that
  are not weekdays (`this item`, `How.svelte`). It names a size, not its content.
- **`List.test.ts`'s `j`/`k` tests fail far from UTC** — they compare a local stamp against
  `createdAt.slice(0, 10)`. They are older than this PR and unchanged by it.
- **The index groups its lines itself, apart from `listing.headed`** — it did so before this PR. Both
  read `today.now`, so they turn together.

---

## Resolution

1. **Fixed.** Midnight rollover tests for the timeline, the index, the log and the item header.
2. **Fixed.** The item header's and the log's fixtures are local instants.
3. **Fixed.** `Item.test.ts` checks `[data-heading]`.
4. **Fixed.** `Body`'s `gap`, `--spacing-gap-time`, its spec line, `log.md`'s gap clause, the
   `Log.svelte` comment and the log test's gap assertion removed.
5. **Fixed.** `row.md` says the index's day is not bold.
6. **Fixed.** `headedAt`/`headedAtFor`; comments and spec lines say band or heading.
7. **Fixed.** `lib/time/stamp.test.ts`.
8. **Fixed.** A year band's rows are checked for their date in `headed.test.ts`.
9. **Fixed.** Timers and mocks restored in `afterEach`.
10. **Fixed.** `{@const}` in `ItemHead.svelte`.
11. **Fixed.** The header adds the year wherever it is not this year's; `row.md` says so.
12. **Fixed.** An entry from another day than its batch's says `Sep 04`, as the row does; `log.md` says so.
13. **Looked at.** Screenshots at 390px with the browser clock moved forward. The bold date fits the
    column but leaves about 6px before the words, where a time leaves 12px. Still open: whether that
    is tight enough to widen `--spacing-time`. The midnight transition was not watched.
14. **Open.** For the developer: the plan's processed-order unknown. Unchanged, as `shell.md` says.

The `j`/`k` tests in `List.test.ts` that failed far from UTC compare against the local day now; the
UI suite passes under `TZ=Pacific/Kiritimati` and `TZ=Pacific/Pago_Pago`.
