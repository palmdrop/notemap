# Review: Fixes after the phone-first rebuild

**Date**: 2026-11-30
**Status**: Resolved — every finding taken on the branch, 2026-11-30; 3 by recording the behaviour rather than changing it
**Scope**: `git diff main...agent/new-design-fixes`, `apps/ui/src/**`, `apps/ui/static/manifest.webmanifest`, `docs/specs/shell.md`
**Plan**: `docs/plans/done/new-design-fixes.md`
**Spec**: `docs/specs/shell.md`

---

## Overall

The branch does what the plan asks for phases 1–5 and 7, and phase 6 is left open with the
measurement recorded. Typecheck, lint and `apps/ui`'s tests (129 files, 1674 tests) are green. I
found no broken behaviour. The swipe state machine holds up: a flick on an open row only puts it
back, hold-to-select and click swallowing behave as before, and `pointercancel` still resets both.
The `Unfurl` effect has no loop and its stale-url guard is sound. The `Item` effect rereads only
while a firing is unread. The main finding is a design question in the classifier: under the row's
`touch-pan-y`, a touch angled between about 27° and 45° is read as a scroll the browser will not
perform, so neither the row nor the list moves (2). The rest is small: one plan instruction not
carried out (3), a feed column narrower than the box it holds (4), test hygiene (6, 7, 8) and
comments (10).

The `Shipped:` entry for 2026-11-30 is in `shell.md`. The plan is still **In progress**, which is
right while phase 6 stays open.

---

## Bugs

None.

---

## Design

### 1. The feed's Copy column comes and goes with the row's words

`Row.svelte:676-680`: the feed draws an aside only where `copies` is true, so a row with no words
(an attachment or a picture with no caption) has no `w-11` column while its neighbours do.
`Body`'s `holds` doc says the column is "kept while it draws none", but on the feed it disappears
completely for those rows. The words keep `max-w-measure`, so the jump only shows where the pane
is narrower than measure plus aside. That will be rare, but it is the shifting the queue's
fixed-width aside was built to avoid. The spec says "the feed holds a column of one box's width for
it", which reads as every row. One way to fix it is to hand `copyBeside` to every feed row and let
the snippet draw nothing.

### 2. A touch between the browser's pan rule and the 2:1 swipe rule moves nothing

`lib/swipe.ts:30`, `Row.svelte:574`: the row is `touch-pan-y`, so the browser itself declines to
scroll a touch whose first movement is mostly sideways, and only cancels the pointer for one that
is mostly vertical. The classifier calls a swipe only at `dx >= 2·dy`. A touch whose sideways
travel is between one and two times its vertical travel (roughly 27°–45° off horizontal) is read
as `scroll` by the row and is not scrolled by the browser. The finger moves and nothing follows it.
Before this branch, the row followed that touch. The spec says "Anything else is the list's scroll"
(`shell.md`, the 2026-11-30 swipe paragraph), which is not true for that band.

This may be acceptable as tuning, since the plan lists the slop as a guess to be tried on a phone.
If so, the spec should say that a sloppy sideways touch does nothing. If not, `SIDEWAYS` near 1
would match the browser's own split. Worth trying on a device before choosing.

### 3. The filter panel's walk outline is not limited to the keys

`FilterPanel.svelte:270`: the plan's phase 1 says to draw the walk as an outline "only under
`modality.keys`". The code outlines the chip whenever `marked` is set, and typing into the line
sets `at = 0` (`FilterPanel.svelte:199`). Any search typed on a phone therefore outlines the first
chip. `shell.md` doesn't mention modality, so spec and code agree with each other but not with the
plan. Either follow the plan or record that the outline should show whenever a draft is typed,
since `⏎` takes that chip. The outline is arguably right, because it shows what `⏎` will take, but
the plan's box is ticked for something that wasn't done.

---

## Minor

### 4. The feed's aside is narrower than the box it holds

`Body.svelte:51`: `w-11` is 44px. An icon-only `Box` is `px-3.5` + an 18px icon + its border, which
is 48px (the `sr-only` label takes no flex room). With `justify-end`, the box overflows 4px into
the `gap-4` before it. The queue's `w-64` holds Copy + Manual + Discard + Route at about 246px, so
it is fine there.

### 5. Feed rows keep Copy while being edited; queue rows don't

`Row.svelte:637-642`: `copyBeside` checks `pointed && width.wide && !marking`. `routeBeside` also
requires `reach !== undefined`, which is undefined while editing. On the feed, a row open in its
editable shape still offers Copy, and Copy takes the saved words rather than what is in the field.

### 6. The Copy tests replace `navigator` wholesale, and restore it only if they pass

`Feed.test.ts:967,982`, `Queue.test.ts:2723,2737`: `{ ...navigator, clipboard }` copies no
prototype getters, so `onLine`, `userAgent` and the rest are `undefined` for the test.
`vi.unstubAllGlobals()` sits at the end of the test body, so a failing assertion leaves the stub in
place for every later test in the file. `lib/command/item.test.ts:15-21` already has the pattern
to use: `Object.defineProperty(navigator, "clipboard", …)`, removed in an `afterEach`. Another
option is `onTestFinished`, which `testing/highlights.ts` uses.

### 7. `drag` turns the clock back when it ends

`testing/dom.ts:135,146`: when no fake timers were in place, `drag` fakes `Date`, advances it by
`every` per step, then restores real timers. `Date.now()` and `event.timeStamp` then jump back by
the drag's whole length. Nothing leaks across tests, because the `finally` restores real timers
even on a throw. But `drag(…, { lift: false })` followed by a raw `pointerMove` would give the row
a sample older than the ones before it, and `flickOf` would read a negative elapsed time. No test
does this today. Inside a test that already faked timers without `Date`, `advanceTimersByTime`
moves nothing that `timeStamp` reads, so the drag silently takes no time. The helper's doc doesn't
mention either case.

### 8. Tests the plan asked for that are missing

- Phase 5's verify asks that "`asking` and `read` blocks report the same class-driven height". No
  test covers it.
- Phase 2's verify asks for Feed and Queue tests showing that a client which has not answered draws
  the skeleton and that the foot doesn't call `loadFeed`/`loadQueue`. Only `register.test.ts`
  covers this, through `More` alone. The `answered={!$feed.fromCache}` wiring in four places has
  no test. The existing popstate test (`Feed.test.ts:642`) passes with `loading: true` and so
  never reaches the new branch.
- A flick left on a row standing open, which the spec says puts it back, has no test. Only flicks
  from a closed row are tested.

### 9. The plan doesn't record the switch away from `endKept`

`lib/cut.ts`: the plan says to reuse `endKept`. The branch adds `folderCut` instead, which cuts at
the last `/` and is the better choice for a place, because the file name stays whole. The plan's
task line still says `endKept`. One related point: `folderCut` cuts at the last `/` anywhere in
the line, so a destination whose name contains `/` ("in Notes/Work") gets cut inside its name.

### 10. Comments that break the project's comment rules

- `FilterPanel.svelte:263-264`: "never by weight" describes a rejected alternative, and the rest
  describes `onhover` no longer being passed, which can't be seen at this point in the code.
- `Row.svelte:151`: "Only where there is a clipboard, and words for it to take." restates
  `copyable() && client.says(item) !== ""`.
- `Unfurl.svelte:86-87`: "rather than an empty square" describes the alternative. The comment above
  the block already says the square is always drawn.
- `Body.svelte:23`: the `aside` doc still says "a hovered row's Route". The feed's aside is now
  Copy.
- `Row.svelte:55-58`: "The queue's says nothing about what became of an item" is now further from
  the truth, because a held queue row draws its state word and its routing line.

---

## Non-issues

- **`Item.svelte`'s firing effect reruns on any firing change.** `flying` is a fresh array whenever
  `firings.open` is reassigned, but the effect reads only `flying` and calls `reread` only while a
  firing on this item is unread. `reread` changes `records`, which the effect reads under
  `untrack`, so there is no loop. The 1s countdown ticks `now`, not `open`.
- **`Unfurl.svelte`'s effect writes `drawn` without reading it**, and `unfurledNow` reads a plain
  `Map`, so nothing it writes triggers it again. The init uses `untrack` to read the prop once,
  without a `state_referenced_locally` warning. The `asking !== url` guard reads the prop outside
  the tracked scope, as it should.
- **`answered` in `lib/unfurls.ts` grows like `asked`**: both keep what was read or refused for
  what it is, for the client's lifetime. `"refused"` draws `nothing`, which is what the kept
  rejected promise drew before.
- **`More`'s new `!failed` clause**: the client drops `failure` when a read starts
  (`reads.ts:74-77`), so `failed && loading` can't occur. A failed first read draws `Load more`,
  which is how it gets retried.
- **The two Feed/Queue tests changed in phase 2** found `Load more` only before the first answer.
  Serving a page with `next` is the honest version.
- **A scroll read on a row standing open** keeps it at `SHELF`, and its `pointerup` would reopen
  it. In practice `touch-pan-y` cancels the pointer as soon as the browser scrolls, and the window's
  scroll listener shuts the row. This is unchanged from `main`.
- **Movement no longer reaches the hold timer when no swipe was started** (edge starts, wide,
  marking). This is unchanged from `main`. The branch improves the swiping case: a vertical move of
  10px now cancels the hold, which it didn't before.
- **`wrap-anywhere` on every `LinkRow` title and line** is an unplanned widening, but it only lets
  an unbroken word break where it would otherwise overflow.
- **Phase 6** was not reproduced. The code shows no cause specific to phone width beyond the
  plan's suspects (`Item.svelte:276`'s `h-28` together with `Sheet`'s `pb-24`). I have nothing to
  add without a device.

---

## Resolution

1. Every feed row holds the Copy column, words or none; the snippet draws nothing where there is
   nothing to copy. Tested.
2. `SIDEWAYS` is 1, the browser's own split under `touch-pan-y`, so every touch moves the row or
   the list. The spec says so.
3. Kept, and recorded in the spec and the plan: the outline shows whenever the line holds a word,
   on a phone too, since `⏎` takes that chip from any keyboard.
4. The feed's column is `w-12`, the box's 48px.
5. Copy is not offered on a feed row being edited. Tested.
6. The Copy tests define `navigator.clipboard` alone and remove it in `onTestFinished`.
7. `drag` fakes no clock: it stamps each event's `timeStamp` itself, so nothing is turned back and
   it works under any fake timers. Held with `lift: false`, it answers a handle that goes on at the
   same pace, which the tests that went on with raw events now use.
8. Added: the asking and read blocks keep the same words' and picture's room; Feed and Queue with a
   first read that has not set out draw the skeleton and ask for no next page (both fail on
   `main`); a flick left on a row standing open puts it back.
9. The plan names `folderCut`. `LinkRow` takes the place apart from the rest of the line, so a
   destination whose name holds a `/` is not cut. Tested.
10. The five comments are rewritten or gone.
