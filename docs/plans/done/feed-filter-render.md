# A filter press answers at once

**Date**: 2026-12-28
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/row.md`
**Closed**: 2026-12-28

---

## Goal

On a phone, pressing an option in the filter panel paints its new state in the next frame however
many rows the feed has walked, a change still being drawn after 250ms shows the line along the
top, and taking a filter off a walked feed no longer costs seconds of frozen page.

Profiled in headless Chromium (390×844, CPU throttled 4×, 2,000 items, 500 routed), click to next
paint:

| rows walked | add tag | remove tag |
| --- | --- | --- |
| 25 | 96ms | 328ms |
| 125 | 112ms | 1.8s |
| 425 | 288ms | 17.9s |

Taking a filter off is the expensive direction: the whole page walked is drawn again.

---

## Tasks

### Phase 0: before anything

- [x] Branch `agent/feed-filter-render` _(2026-12-28)_
- [x] This plan. Commit. _(2026-12-28)_

### Phase 1: rows a change of filter brings draw still

Taking a filter off puts the whole page back without a read, from the filtered page's rows rather
than from none, so `moving` sees neither of the updates it draws still, and every row plays its
slide and fade.

- [x] `moving` takes the reading the list is drawn through as an input of its own, beside whether
      it is being read: a change of reading (filter, order, key) is a still update, as a read is.
      `listing` passes the client's filter, order and key.
- [x] Test: a change of reading with no read and a list that is not empty draws its rows still; a
      change after it moves again.
- [x] Spec: shell.md, **A page arrives still**, names a filter put on or taken off.
- [x] Verify, commit. _(2026-12-28)_

### Phase 2: one observer for every clamp

Each `Clamp` measures itself as it mounts and keeps a `ResizeObserver` of its own, so every row's
reads lay the page out again behind the row before it.

- [x] A small shared helper: one `ResizeObserver` for every element watched through it, handing the
      whole batch of entries to one callback, let go of once nothing is watched. `following` in
      motion.ts uses it instead of its own observer.
- [x] `Clamp` watches through it, measures every clamp heard before it tells any, and measures
      nothing as it mounts: the observer's first report is its first measure.
- [x] Tests: the Clamp tests' `ResizeObserver` double reports as the browser does, after mounting;
      many clamps share one observer; nothing is measured before the first report.
- [x] Verify, commit. _(2026-12-28)_

### Phase 3: growths are held, not searched for

`heard` asks `getAnimations({ subtree: true })` per entry, which walks every animation in the
document, the routed rows' breathing skeletons among them.

- [x] `grow` holds each growth it starts in a module-level map until it finishes or is cancelled.
      `settle`, `growingWithin` and `grown` answer from it.
- [x] Test doubles in `motion.test.ts`, `ManualFields.test.ts` and `TagSet.test.ts` hand back an
      animation from `animate`, rather than nothing.
- [x] Verify, commit. _(2026-12-28)_

### Phase 4: markdown is parsed once per text

- [x] `rendered` and `links` remember what they answered for the last couple of thousand texts.
- [x] Test: the same text is parsed once; the oldest is let go of past the bound.
- [x] Verify, commit. _(2026-12-28)_

### Phase 5: the press paints first

The option's state comes from the address, and the address changing draws the feed again in the
same task, before anything is painted.

- [x] `filtering` holds the address a press asked for while it is on its way, and `filter` and
      `words` read it, so the panel, the count on the filter control and the search line draw it at
      once. The surface goes on reading through the address.
- [x] The navigation waits past the next paint (a frame, then a task). Presses before it goes are
      one navigation, to the last; it pushes if any of them pushed, so search keeps its push and
      replace.
- [x] The held address is let go of once the address names it, or when the address moves somewhere
      else (back, forward), and the navigation not yet made goes with it.
- [x] The line along the top runs while a filter change is held, waiting as it always does, so
      only a slow one shows it.
- [x] Existing tests that read the navigation the moment after a press wait for it.
- [x] What counts as under way for the line is one counter, `$lib/frame/under-way`, which the long
      list's held-back drawing uses too; the wait past a paint is one helper, `afterPaint`, shared
      with it.
- [x] Tests: the panel shows a press before the navigation; presses in a row end in one
      navigation, to the last; back drops a held filter and its navigation; the line is there
      while a change is held and gone once the address names it.
- [x] Specs: row.md (**Tags, and a filter**: a press answers at once; the line while a slow
      change lands) and shell.md (the line along the top).
- [x] Verify, commit. _(2026-12-28)_

### Phase 6: close out

- [x] Measure the branch with the scratch harness at 25, 125 and 425 rows, add and remove. _(2026-12-28)_
- [x] `pnpm check`. Status Done, moved to `docs/plans/done/`. Commit. _(2026-12-28)_

---

## Result

Same harness, press to next paint, and the longest frame after that paint:

| rows walked | add, before | add, after | remove, before | remove, after |
| --- | --- | --- | --- | --- |
| 25 | 96ms | 32ms, then 130ms | 328ms | 16ms, then 111ms |
| 125 | 112ms | 32ms, then 86ms | 1.8s | 16ms, then 417ms |
| 425 | 288ms | 80ms, then 236ms | 17.9s | 16ms, then 1.5s |

Left open: during a long redraw the pressed box's fill fades on the compositor while its text and
border colours, which only the main thread moves, wait for the redraw to end, so the box reads
white on grey for that long. Either the box changes without a transition, or the navigation waits
out `--duration-short` as well as the paint.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
