# Review: A filter press answers at once

**Date**: 2026-12-28
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` on `agent/feed-filter-render` (PR #196): `apps/ui/src/lib/list/filtering.svelte.ts`, `apps/ui/src/lib/motion/{moving.svelte,motion,shown.svelte}.ts`, `apps/ui/src/lib/frame/{resizes,painted,under-way.svelte}.ts`, `apps/ui/src/components/primitives/text/{Clamp.svelte,clamped.ts}`, `apps/ui/src/lib/item/markdown.ts`, `apps/ui/src/components/list/listing.svelte.ts`
**Plan**: `docs/plans/done/feed-filter-render.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/row.md`

---

## Overall

The branch does what the plan set out to do, and the specs describe it. Rows a change of reading
brings draw still. Every clamp is measured by one observer, after layout. Growths are held in a map
instead of being searched for in the document. Markdown is parsed once per text. A press in the
panel paints before the address moves. `pnpm check` is green. One real defect is in the new held
navigation. When the deferred `goto` is cancelled, which the unsaved-edit guard does, nothing
releases the held change. The line along the top then runs, and the panel and search line show a
filter the list is not read through, until the address next moves.

---

## Bugs

### 1. A held change outlives a navigation that never lands

`apps/ui/src/lib/list/filtering.svelte.ts:136-164`. `wanted` is let go of in two places only: the
address effect, when `address` changes, and `ask`, when a press returns to the address. `go` fires
`goto` and forgets it. A navigation that is cancelled leaves the address where it was. The effect
never runs, so `wanted`, `sent` and the `begin()` held by the `waiting` effect all stay.

The guard in `+layout.svelte`'s `beforeNavigate` cancels such a navigation. `held()` cancels any
navigation while an edit has unsaved changes and asks save / revert / stay. `search` does not go
through `leave`, so this is reachable. Open an edit, change its words, then type in the header's
search line:

```
search(words) → ask → wanted set, line begun → afterPaint → goto
→ beforeNavigate → held() cancels, asks → "stay" (or a save that fails)
→ address unchanged → address effect never runs → wanted, sent, begin() all kept
→ line along the top runs indefinitely; panel count and search line show the held words
```

Before this branch the same "stay" left nothing behind: `search` called `goto` directly, and no
state outlived it. A failed or rejected `goto` gets stuck the same way.

Fix: settle the held change once the `goto` itself settles. Where the address does not name what
was sent, clear `sent` and let `wanted` go, for example in a `.finally` on the `goto` promise in
`go`. Add a test with a `goto` that resolves without moving the address.

**Outcome:** fixed in `14ef5851`. When `goto` settles without the address naming what was sent, and no newer navigation has gone since, the held change is dropped. Tested through `leave()`'s "stay"; the test fails with the fix reverted. `row.md` updated.

---

## Design

### 2. A held change is identified without its view or order

`apps/ui/src/lib/list/filtering.svelte.ts:78-80, 166-169`. `nameOf` is the place key plus the
words, so a navigation that changes only the view or the order does not move `address`.
`filterTo` builds `wanted.to` from `how()` at the moment of the press. A view change (`listing.read`)
made between the press and `go` (one frame and a task) lands without releasing `wanted`. `go` then
navigates to a URL that still carries the old view and turns the view back. The window is narrow,
so this goes under design rather than bugs. It is also the general shape of the problem: the held
address and the real one are compared through a key that leaves out part of the address.
Comparing the view and order as well as the place key, or rebuilding `wanted.to` on top of
`page.url` in `go`, would close it.

**Outcome:** fixed in `cf1e2c0e`. A press holds only the filter and words, and the URL is built with the current view and order when the navigation goes. Adding view and order to `nameOf` would never match, because `page.url` doesn't follow `replaceState`. Tested by turning the view before the navigation goes.

---

## Minor

### 3. A count in a comment that nothing backs

`apps/ui/src/lib/item/markdown.ts:9`. "Enough for every row a long walk of the feed draws" is a
claim about a bound. No test and no type checks it, and a walk past 2,000 rows breaks it. When a
whole walk is drawn again in order, eviction is first-in-first-out, so past the bound every
lookup misses. AGENTS.md says such a claim is backed or comes out. Keep the number and drop the
claim.

**Outcome:** fixed in `a1c4c4be`; the comment is gone.

### 4. `resizes` loses a holder when one element is watched twice

`apps/ui/src/lib/frame/resizes.ts:271-281`. A second `watch` of the same element overwrites the
first holder. Whichever cleanup runs first then unobserves the element for both. No caller does
this today: `Clamp` and `following` each have their own instance, and an effect's cleanup runs
before it runs again. Nothing in the type or a test says so, though.

**Outcome:** left. No caller watches one element twice, so supporting it would be speculative.

---

## Non-issues

- **The line is let go of in the same task that starts the slow redraw.** `wanted` is released as
  the address lands, before the rows are drawn, so `underWay` is false for the whole redraw. The
  line still shows during a long one. It was committed in the frame painted after the press, and
  its 250ms delay and fade are opacity, which the compositor runs while the main thread is busy.
  `shownFirst` already relies on this.
- **`links` hands every caller the same array.** The return type is `readonly string[]`, so no
  caller can corrupt the cache through it.
- **`moving`'s `through` key includes order and key as well as filter.** An order turned was
  already still through `loading`. Counting it twice changes nothing.
- **`grow`'s map holds elements strongly.** Each entry is removed when its animation finishes or is
  cancelled. Animations from `animate()` run on after their element leaves the document.
- **Clamp measures nothing as it mounts.** The browser calls a `ResizeObserver` after layout and
  before paint, and the Svelte update it causes flushes in the microtask after the callback, so the
  first measure lands before the first paint.
- **Presses made while a navigation is on its way send a second navigation.** The spec's "one
  change" covers presses made before the first goes. The test file covers presses made after it.

## Also fixed

Not found by the review: during a long redraw the pressed option read white on grey, because its colour transition stalls on the main thread. Fixed in `970f62cd`: the filter panel's boxes change instantly. `shell.md` updated.
