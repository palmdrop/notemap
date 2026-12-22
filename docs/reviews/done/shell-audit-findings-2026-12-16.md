# Review: the web shell's audit findings

**Date**: 2026-12-16
**Status**: Resolved
**Scope**: `apps/ui/src/`, `docs/specs/shell.md`, `docs/specs/shell/*.md`, `main...agent/shell-audit-findings` (72e922e3..1dc09cd8)
**Plan**: `docs/plans/done/shell-audit-findings.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/capture.md`, `docs/specs/shell/row.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/actions.md`

---

## Overall

The six phases land what the plan asks, and the specs mostly describe what landed. `pnpm --filter
@notemap/ui test` is green. The most important finding is a regression in the route page's ways
out. Since every way off the page now goes through `held()`, answering **Leave** re-issues a plain
`goto(url)`. That drops the `replaceState` and `state.trail` the shell's own navigations were
called with: × on a deep-linked route page now leaves the route page in history, and `[`/`]` after
Leave breaks the trail's step count. The revision-following effect works for the tested paths, but
it can stay armed after an amendment and then follow somebody else's revision. The "saved as a
revision" line has no end.

`pnpm -s check` exited non-zero during this review. The only failures were check-docs broken links
to `done/shell-audit-findings.md` from an uncommitted edit to `docs/plans/done/audit-2026-12.md`, which
another session was making in this worktree while the review ran (the Closing phase). That edit is
not on the branch, so it is not a finding. Typecheck, eslint and prettier passed.

---

## Bugs

### 1. Leave on the route page re-issues the navigation without its options: replace becomes push, the trail is lost

`apps/ui/src/lib/leaving.svelte.ts:69-81`, with `lib/trail.svelte.ts:41-62` and
`components/process/Process.svelte:120-153`.

Before this branch, × and `esc` set `confirming` and called `back()` once answered, so
`trail.leave` ran with its own options. Now × and `esc` call `back()` straight away, and
`[`/`]` call `sending.walk`. Each of these is a `goto` with options, which `held()` cancels.
Once the question is answered it re-issues the navigation as `void goto(to.url)`. `BeforeNavigate`
carries neither `replaceState` nor `state`, so both are gone:

```
deep-linked route page, decision begun → × → trail.leave: goto("/", {replaceState: true})
  → held cancels → Leave → goto("/")  (a push)
  → the abandoned route page stays in history; the system's back returns to it
```

```
] with a decision begun → trail.step: goto(next, {state: {trail: {steps: n+1}}})
  → held cancels → Leave → goto(next)  (no state)
  → arrived() stamps {within: true, steps: 0}
  → × on the next item goes back one entry, to the route page just left,
    not past the walk
```

Popstate (`history.go(delta)`) is re-issued correctly. Only the shell's own `goto`s with options
are affected. No test answers Leave (see 8).

Fix: let the shell's own ways out ask through `leave(then)` before they navigate. Either wrap
`trail.step`, `trail.leave` and `trail.moveOn` in `leave(() => …)`, or have the route page's
`back`, `previous` and `next` do it. The original call then runs with its options, and `held()`
finds nothing unsaved when it passes. Keep `held()` for what only the router sees: links, the
menu and the system's back. That is still one guard (`leave`), and the spec's "the one guard every
navigation passes" stays true.

### 2. `following` stays armed after an amendment when the save's time in the outbox was never seen, and can then follow somebody else's revision

`apps/ui/src/components/item/Item.svelte:100-116`, `:137-145`.

`following` is cleared on an amendment only through `seen`: the outbox was seen holding the item,
then seen without it. `onsaved` runs after `await client.edit(...)`. The item enters `undrained`
at enqueue, before `edit` resolves, so in practice the effect sees it. But nothing guarantees
that: an outbox that settles before the effect's first run leaves `seen` false for good. The
follow branch also does not ask whether this save has settled. It follows as soon as
`revisedInto[at.revisions]` exists. Two ways that goes wrong:

- `following` is never cleared after the amendment. A revision of the item made later on another
  device moves the page and raises `Saved as a revision`, though this person's save was amended.
- A queued save while offline: another device revises the item first. The page follows to that
  revision and says this person's words were saved as one. In fact the pool refuses their edit
  `not-head` when it arrives.

`revisions` is also read after the `await` (`(item ?? saving).revisedInto.length`). A settlement
that lands before the continuation runs is then counted as already there and never followed.

Fix: take `revisions` before `client.edit` is called, by handing it to `onsaved` before the await
or having `Editing` call a `beforeSave`. Follow only once this save has left the outbox
(`!undrained.has(at.item)` in the follow branch as well). Clear `following` on the first drain
after the save whatever it shows, not only when `seen` was set.

### 3. The capture page's drop line never clears until Capture is pressed

`apps/ui/src/components/capture/Capture.svelte:87`, `:220`, `:255`, `:465`.

`heard` is set by `tell` and cleared only at the top of `capture()`. Its comment says "the latest
drop", but a later drop that attaches cleanly raises nothing, so the line keeps saying the earlier
drop's `1 hidden file or folder left out of notes` or `…: could not be read`. Removing the
attachments does not clear it, and neither does typing. It also outranks `told`, so it hides the
`Captured, …` line only while no capture has been pressed. That part is fine.

Fix: clear `heard` when a drop begins, by telling the receiver `undefined` at the start of
`settle`, or in `take`, and when the draft is emptied. Then say in `capture.md` how long the line
holds.

### 4. "Saved as a revision" stays on the revision's bar for as long as the history entry lives

`apps/ui/src/components/item/ItemBar.svelte:113`, `Item.svelte:108`.

The line reads `trail.revised`, which lives in `page.state`. SvelteKit keeps that across reloads
and back/forward, so the revision's bar says `Saved as a revision; …` after a reload and when the
entry is returned to days later. The Manual/Discard line it copies is bounded by
`notices.latest` ("while the line still says it"). This one has no bound at all.

Fix: bound it as `said` is. Draw it only while `notices.latest` is the `SAVED_AS_REVISION` notice
for this revision. That notice is already raised with `href: itemHref(revision)`, so match on
that, and `state.revised` becomes unnecessary. Say the bound in `row.md`.

---

## Spec mismatches

### 5. The route page now asks the browser's question on reload and tab close; no spec says so

`apps/ui/src/lib/leaving.svelte.ts:70-73`, `docs/specs/shell/routing.md:282`.

`held()` cancels `type === "leave"` whenever `unsaved()`. With `begun` registered, a route page
with a decision entered now raises the browser's "leave site?" on reload or close. Before this
branch it did not. `row.md:113` states this for an edit only. `routing.md`'s list of ways out
leaves it out. A begun route also now stops `loadInstead` from moving into a newer build
(`installed/version.ts:38`), which no spec mentions either.

Fix: decide whether that is wanted. If it is, add it to the route page's paragraph in
`routing.md`, as row.md does. If not, have `begun` opt out of the unload prompt, for example with
an `Open` flag `held()` reads for `willUnload`/`leave`.

### 6. An action with no icon still moves when its spinner appears

`docs/specs/shell.md:177-181`, `components/primitives/blocks/Box.svelte:53-58`,
`components/primitives/register/More.svelte:72`, `components/settings/Access.svelte:146,178-181,237-239`.

The spec says the mark "takes the place the answer will, from the start … so appearing moves
nothing". This branch edits that paragraph and adds "a box or a bar's action keeping its icon for
the same 250ms". `Box`es with no icon (Load more, Sign out, Revoke, Mint) now draw nothing for
250ms, then insert a 0.75rem spinner that pushes the label. Where there is an icon, `size-3`
replaces `size-5` or `size-[1.125rem]`, so the label shifts too. The second half predates the
branch, but the branch rewrote the sentence that says it does not happen.

Fix: have `Working` reserve its slot, with the spinner `invisible` until due, as `Asking` does,
sized to the icon it replaces. Or say in the spec that an icon-less box gains the mark beside its
word.

### 7. The sealed line and the status line disagree about a window the shell was never told of

`apps/ui/src/components/item/EditBar.svelte:15-22`, `lib/firings.svelte.ts` `phaseOf`,
`docs/specs/shell/row.md:399`.

`untried` counts a firing only where `left()` is defined, so a firing with no `until` makes
`sealed()` true. `phaseOf` calls the same firing `"window"` ("a window the shell was never told
of may still be open, so it is drawn as one"), and the status line offers Cancel on it. A person
can see `Sealed: saving makes a revision` over a bar while the line offers to cancel the same
route inside its window. row.md states the edit bar's half ("A route this shell never saw the
window of reads as sealed"), so code and spec agree with each other but not with the line.

Fix: read the same rule both places: `phaseOf(one, firings.now) === "window"` in `untried`.
That also reuses the helper instead of re-deriving it. Or keep it conservative on purpose, and
have `row.md` say the two differ and why.

---

## Test gaps

### 8. No test answers Leave on the route page, or checks where it goes

`apps/ui/src/components/process/Process.test.ts` (the `WAYS_OUT` table, after `:3412`).

Every way-out test presses **Stay**. Nothing checks that Leave reaches the destination with the
history the way took (finding 1 is exactly that). The `went` mock records URLs only, so it could
not see a lost `replaceState` or `state` anyway. Cancel-back-into-steps asking again, and Next item
after routing moving on without asking, are in the spec and untested. Only Manual is tested.

Fix: have the `goto` mock record `opts`. For × deep-linked, and for `]`, answer Leave and assert
`replaceState` or `state.trail`. Add a case where Cancel takes the route back and then `esc`
asks.

### 9. Following to a revision is not checked for its history state; "gone elsewhere" passes without its fix

`apps/ui/src/components/item/Item.test.ts:1141`, `:1178`.

- The revision test checks `went.to` and `notices.latest`, not that the navigation carries
  `{ revised: "one" }` and replaces. Dropping the state from `trail.moveOn` in `Item.svelte:108`
  passes every test. The bar test sets `address.state` by hand.
- "does not move a person who has gone to another item" passes with `following = undefined`
  removed from the id effect (`Item.svelte:121`), because `item.id !== at.item` already returns.
  What that reset guards is going back to `one` before the answer lands, and no test does that.
- No test for finding 2: an amended save, then a revision from elsewhere, and the page must not
  follow.

Fix: record `opts` in the mock and assert them. Rerender back to `one` before draining in the
"gone elsewhere" test. Add the amended-then-revised-elsewhere case.

### 10. Global state restored outside `finally` in two new tests

`apps/ui/src/components/queue/Queue.test.ts:3315-3334` (`vi.useRealTimers()` and `viewport(1024)`
after the assertions and the awaits), `components/process/Process.test.ts:2327-2335`
(`viewport(1024)` after the assertion).

A failure leaves fake timers or a phone viewport for every later test in the file, which turns
one failure into a cascade. The other new tests in this branch use `try/finally`.

Fix: wrap both in `try { … } finally { … }`, as `blocks.test.ts` does.

---

## Nits

### 11. `Holding`'s timer is not cleared on unmount

`apps/ui/src/lib/holding.svelte.ts:31-41`; `Row.svelte`, `IndexLine.svelte`. A row or index line
removed mid-hold, say processed on another device or by the list re-reading, still fires `onheld`
500ms later and selects an item no longer drawn. This predates the branch in `Row`, but
`IndexLine` now has it too. Fix: `onDestroy(holding.letGo)` in both, or let `Holding` take a
teardown through `$effect`.

### 12. Comments that claim more than the code does

- `lib/holding.svelte.ts:13`: "Holding a row or an index line selects it". The class selects
  nothing, and naming its callers is a claim no test backs. Say what it does: after a held finger
  or pen it calls `onheld` once and spends the tap that ends it.
- `lib/leaving.svelte.ts:64`: "The guard every navigation passes". `held()` is a function. That
  every navigation passes it is the layout's wiring, which no test covers. Drop "every".
- `components/settings/Destination.svelte:47`: "unread, each is said by its key". It is said by
  `labelFor({ name: key })`, which speaks the key (`baseUrl` → `base URL`). Write "by its name
  spoken", or drop the second clause.
- `components/process/Process.test.ts`, the doc on "e opens editing too…" restates the test name.

### 13. The token gate's widening exempts every test file

`apps/ui/src/tokens.test.ts:76`. Adding `lib/` turned up `lib/motion.test.ts`, and the fix
exempts every `*.test.ts` under components and routes as well, which had passed the gate until
now. The regex also allows `delay: 0` along with `duration: 0`. Both are probably fine, but they
are wider than what was found. Fix, if wanted: exempt `lib/motion.test.ts` alone.

---

## Non-issues

- **`at.seen = true` inside the following effect.** The run that writes `seen` does not read it, and `$effect` may write state, so there is no loop and no `state_unsafe_mutation`.
- **`begun` registered in `onMount`, keyed by item.** `ProcessPage` keys `Process` on `item.id`, so `movingOn` and `begun` are fresh per item. `opened()`'s release is a no-op if another `Open` replaced it, so the mount and unmount order does not matter.
- **`opened(begun)` clobbering Edit or settings' `Guard`.** Neither is drawn on the route page. The route page's words box is `decision.edit()`, not `Edit.svelte`.
- **Discard, Manual and Next item after routing do not ask.** `advance()` sets `movingOn` before `trail.moveOn`, and after a send `routed` is set and `decision.release()` clears `entered`. Cancel inside the window restores the decision and clears `routed`, so leaving asks again, as the spec says.
- **`sealed()` and core.md#editing.** Processed but unarchived, unrevised, with every standing record pending and in a known window: amended. Anything else: sealed. A window closed but not yet claimed reads as sealed, the cautious side. Withdrawn records are left out of the summary's counts (`STANDS`).
- **`Working`'s effect.** The timer is cleared on `working` going false and on unmount, and `shown` is reset. The test fails with the change reverted.
- **`Holding` and swipe.** `ondecided: () => holding.letGo()` is now passed by `IndexLine` too, so a decided swipe cancels the hold. `onheld` cancels the swipe.
- **Record page `{#if !byHand && delivered}`.** `RoutingRecordState` is `pending | delivered`, so this is exactly "no as written for pending".
- **Settings `folder` for WebDAV `root`.** It comes through the adapter's schema `title: "Folder"` via `labelFor`, as settings.md says.
- **Phase 5's forwarding not found.** Recorded in the plan as not found, with nothing removed. Nothing in `apps/ui` or `packages/client` navigates on `revisedInto` besides the new effect.

---

## Resolution

Addressed on the branch, 2026-12-16:

1. The route page's own ways out (×, `esc`, `[`, `]`) ask through `leave` before navigating, so
   Leave goes with the way's own options; `held()` stays for links, the menu and the browser's back.
   Tests answer Leave for every way and check where it went and what it carried.
2. The count of revisions is taken before the save is sent, the follow waits until the outbox no
   longer holds the item, and the first drain clears it either way. Tested against a revision made
   elsewhere after an amendment, and against leaving and coming back.
3. A drop tells the receiver nothing as it begins, and writing, taking off an attachment, Clear and
   Save clear the line; `capture.md` says so.
4. `revised` page state is gone: the bar says it while that notice is the latest.
5. Spec'd in `routing.md`: reload or closing asks in the browser's words, as for an edit, and a newer
   build waits.
6. `Working` holds a slot at the icon's size, hidden until due, for an action without an icon too;
   `shell.md` says so.
7. The edit bar uses `phaseOf(...) === "window"`; `row.md` says an unknown window is drawn as open.
8–10. Covered above, short of two gaps the second pass below found; `finally` restores fake timers
    and the viewport.
11. `Holding` lets its timer go when its component does.
12. Comments narrowed.
13. The gate scans tests again, `lib/motion.test.ts` excepted by name, and only `duration: 0` is
    allowed.

Not addressed: a save the pool refuses as `not-head` while another device's revision lands can still
follow that revision, since the shell cannot tell the two revisions apart without the edit's source
identity, which the client does not expose.

### Second pass

A second review of the fixes, 2026-12-16, found:

- An action without an icon widened on every press, its hidden slot drawn beside the word. The
  spinner now lies over the word, which keeps its room.
- The item page's own ways out (×, `[`, `]`) did not ask through `leave`, so Lose changes re-issued
  a plain navigation, the same defect as finding 1. They now do, tested from `ItemHead.test.ts`.
- The revision follow's tests passed against the old code. Two now model the answer landing while
  the save is still handed to the outbox, and fail against it.
- Untested and now tested: the edit bar with a route whose window is unknown, each way the capture
  page's drop line clears, Cancel back into the steps then `esc` asking, `Holding` letting go on
  unmount.
- Spec wording in `row.md`, `capture.md` and `routing.md` corrected.
