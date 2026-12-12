# Review: the log leaves a row with an unsent operation on the queue (PR #147)

**Date**: 2026-12-11
**Status**: Open
**Scope**: `packages/client/src/state/state.ts`, `packages/client/src/client.ts`, `packages/client/src/actions/catching-up.test.ts`, `packages/client/src/state/membership.test.ts`, `apps/ui/src/components/queue/Queue.test.ts`, `docs/specs/client.md`
**Spec**: `docs/specs/client.md` ("It maintains the surfaces")

---

## Overall

The fix is correct for the bug it names, and it lines `caughtUp` up with `heard`, `rereadAll` and
`walk`/`withUnsent`, which already leave unsent items alone. In one process, every operation kind
answers with the item as the pool now holds it (tag, untag, archive, unarchive, edit amended or
revised, capture, batch). If that answer was made after the processing, it takes the row off in
the same emission that clears `undrained`. A stale row is left in two cases: (a) the answer was
made before the processing, which the PR accepts as a trade-off, and (b) the operation belongs to
another process sharing the store, which this process never settles. The PR doesn't mention (b),
and it is a regression (#1). The new comment and the spec sentence promise the answer will always
take the row off. The code doesn't guarantee that (#2). The UI test can stop exercising the race
without failing (#3). Typecheck, lint and `pnpm -r --no-sort --silent test` are green.

---

## Bugs

### 1. Another process's operation now pins a processed row on this process's queue

`packages/client/src/state/state.ts:852`, together with `packages/client/src/outbox/outbox.ts:152-162`
and `:126`. `undrained(current.outbox)` counts every entry that isn't refused, including the ones
this process restored from the shared IndexedDB store or found leased by another tab
(`hold(theirs)` at `outbox.ts:258-265`). Those entries never land here. They leave through
`reconciled()` or `forget()`, which only remove them from the outbox: nothing is settled and
nothing is reread.

```
tab A queues a trigger tag (offline, or B drains while A's is in the store)
→ B holds A's entry ("sending", leased) → both poll after A lands it
→ B's caughtUp skips template-fired (unsent), heard skips the reread (unsent)
→ ~60 s later B's lapse drain forgets the entry with no settlement
→ the row stays on B's queue until something reads the queue again
```

Before this PR, `caughtUp` was the one thing that cleared it. Fix: when the outbox drops an entry
it didn't land itself (the `theirs` branch of `reconciled()`, and `forget()`), reread its targets
through a path that settles. The existing `deps.reread` only caches the item and doesn't reconcile
pages, so it has to be `rereadAll`/`settle`, not `reread`. The other option is to narrow what
`caughtUp` and `heard` count as unsent to entries this process will settle. Either way, add a
catching-up test with a restored, leased entry.

---

## Design

### 2. The comment and the spec promise something the code doesn't enforce

`packages/client/src/state/state.ts:836-838`: "that operation's answer moves it, in the same change
that takes it out of the outbox". That only holds when the answer reflects the processing and the
operation is this process's own (see #1 and the PR's own trade-off). AGENTS.md: "A comment that
claims a guarantee must be one the code actually enforces." Fix: use the wording `heard` already
has, e.g. "Nor does an item with an operation still to send leave: that is left to the
operation's answer."

`docs/specs/client.md:763-767` says the same thing as an observable guarantee ("never sees it go
before" is fine, "its answer takes the row off" is not always true), and it leaves out the stale
row the trade-off causes. The last sentence ("A trigger tag's own firing … took the row off a turn
early") describes the bug's history, not the behaviour. Fix: state what is observable and what it
costs ("…is left to that operation's answer. Where that answer predates the processing, the row
stays until the queue is next read"), and drop the history sentence or move it to the `Shipped`
list.

### 3. A trigger tag followed by another operation on the same item still slides the row out and back (outside the diff)

`apps/ui/src/lib/firing.ts:214-226`. `landed()` waits for the whole item to leave `undrained`,
not for the tag's own operation. With [trigger tag, then any other tag or edit on the same item]
in the outbox, the trigger tag's answer settles the item off the queue (`replacing` → `settle` →
`reconciled`) while the second operation keeps the item in `undrained`. `landed()` doesn't hold
yet, so the Queue drops the row from `seen`, and then draws it again once the firing opens. This
is the symptom the PR fixes, reached another way. Adding two tags in a row from the tag sheet is
enough. Fix, as a separate change: take `firings.awaiting(item)` at the gesture, before
`client.tag`. The row is on the queue the whole time the operation is unsent, so holding it early
costs nothing visible. The other option is to resolve `landed` on the emission where that specific
operation leaves the outbox.

---

## Minor

### 4. The UI test doesn't confirm the poll was applied before the tag's answer

`apps/ui/src/components/queue/Queue.test.ts:2692-2698`. The test waits until the second
`GET /v1/actions` has been asked, then `tick()`, then `answer()`. Applying that response (body
parse, `applied` → `caughtUp`) runs in parallel with the tag's settlement. If it ever lands after
the tag's answer, the test still passes with or without the fix, so it stops pinning anything. Fix:
record what `client.actions.watch()` emits (`applied` runs before `reported.next`) and
`vi.waitFor` an emission whose actions include `a1` before calling `answer()`.

### 5. The client test doesn't assert that the poll happened

`packages/client/src/actions/catching-up.test.ts:266-268`. The `["one", "two"]` check is the only
evidence that `a1` was applied, and a skipped poll would satisfy it too. Fix: use the file's own
`watch(client, heard)` and assert that `heard` carries `a1` after `turn()`.

---

## Non-issues

- **`caughtUp` takes `unsent` rather than deriving it from `state.outbox`.** This matches `heard`'s
  signature, and `state.ts` importing `#outbox/undrained` would close an import cycle through the
  kinds.
- **`membership.test.ts` passes `new Set(["one"])` beside an outbox holding an untag of `one`.** It
  is what `client.ts` would derive. The tag path reads the outbox through `reclassifying` and
  ignores the set.
- **Refused operations.** `waiting()` leaves them out of `undrained`, so a refused tag doesn't pin
  the row. Where a refusal's undo puts the row back over a processing the log reported, the row
  came back before this PR too.
- **Deferred kinds (`accept-suggestion`, `reject-suggestion`).** `applyOperation` throws on
  enqueue, so they never sit in the outbox and can't pin anything.
- **Page reads and rereads while the tag is unsent.** `walk` keeps unsent items via `withUnsent`,
  and `rereadAll` skips them, so neither takes the row off before `landed()` holds it.
- **Leaks from the new tests.** The UI test's watcher is stopped by `client.close()` in the pool's
  `afterEach`, and the firing it opens is cleared by `firings.clear()` in `$testing/dom`. The client
  test's client is closed by the file's `afterEach`.
- **No `Shipped` entry.** Earlier fix PRs (#138) changed the behaviour bullet in place without
  adding one. There is no plan for this branch.
