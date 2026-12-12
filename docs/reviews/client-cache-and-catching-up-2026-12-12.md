# Review: the client's cache and catching up (PR #151)

**Date**: 2026-12-12
**Status**: Open
**Scope**: `packages/client/src/{client.ts,types.ts}`, `packages/client/src/state/{read-back,state,persist,hydrate}.ts`, `packages/client/src/outbox/{outbox.ts,kinds/*}`, `packages/client/src/surfaces/reads.ts`, `packages/client/src/actions/{actions,watching}.ts`, `packages/client/src/routing/routing.ts`, `apps/ui/src/lib/firing.ts`, `apps/ui/src/components/item/editing.svelte.ts`, tests beside them, `CONTEXT.md`, `docs/specs/{client,shell}.md`
**Plan**: `docs/plans/client-cache-and-catching-up.md`
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`

---

## Overall

The PR does what the plan says, and the part it targets is right. Every read of items goes through
`readBack`: `reread`, `rereadAll`, `item()`, `routing.reread`, `rerouted` and `walk`'s item half.
The only direct `items` writes left are optimistic applies, operation answers (`settle`,
`routing.landed`, batch), the log-driven folds in `state.ts`, and `hold`, which writes only ids it
does not hold. The other-process re-read fires through both exits, and only for entries this
process did not land. It cannot loop. The spot-checked tests fail without their fixes.
`drained(id)` is correct for land, refusal and unknown ids. Typecheck, lint,
`pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files, 98 tests) are green.
`pnpm check` does not exist in this repo; the three commands it would stand for were run instead.

The main problem is that the new spec sentence "a second operation on the same item … stays drawn"
is false for two orderings the PR did not touch. An edit's undo still restores a payload snapshot
(#1), and an archive's undo puts the row back on the queue even where a later archive is kept
(#2). Both were reproduced. The implementer's resolution of the `modifiedAt` unknown is half wrong:
the pool stamps a capture with its own clock, not `capturedAt` (#4). A store failure after landing
leaves an entry that is replayed later, possibly after the person did the opposite (#3).

---

## Bugs

### 1. An edit's undo restores the payload snapshot, wiping a later unsent edit

`packages/client/src/outbox/kinds/edit.ts:50`. The undo writes `previous.payload` back whatever the
held copy now says. The plan's premise that edit's undo "already" reverts only its own change holds
for tags, not for the words. Reproduced with two applies and their undos:

```
edit P1 (unsent) → edit P2 (unsent) → P1 refused → undo → payload "one"   (P2 wiped while still to send)
                                     → P2 refused → undo → payload "P1"   (words the pool never took)
```

Nothing stops a second edit queueing behind an unsent one. This contradicts the sentence the PR
added at `docs/specs/client.md:1194`. Fix: restore `payload`/`contentUpdatedAt` only where the
held copy still carries what this edit drew (`held.payload === amended.payload`), as `unarchived`
does for `archived`. Add the edit/edit pair to the refusal tests.

### 2. A refused archive puts its row back on the queue while a later archive is kept

`packages/client/src/outbox/kinds/archive.ts:72`. `unarchived` keeps a later archive, but
`restored` re-inserts the id into `queue` (and the filtered queue) unconditionally. Reproduced:

```
archive A1 (unsent) → archive A2 drawn → A1 refused → item.archived = A2's, queue = ["one"]
```

This is reachable from the shell: discard, then undiscard while the discard is `sending` (the
unarchive cannot cancel it), then discard again (cancels the pending unarchive and draws a new
archive), then the first archive is refused. The result is an archived row drawn on the queue. It
is rare, but the state is self-contradictory. Fix: re-insert only where the undone copy is not
archived, or end with `placed`/`leaving` on the copy as it now stands.

---

## Design

### 3. An entry the store could not drop after landing is replayed later, possibly after its opposite

`packages/client/src/outbox/outbox.ts:251-256`. Treating this case as landed is right, and memory
stays consistent with itself: `seen` stops this process from taking the entry up again. The
store, though, still holds it as `sending` with a lease. Two consequences, and the spec
(`client.md:465`) names only part of the first:

- It is not only "a later process". Another process over the same store (a second tab) takes it up
  as soon as the lease lapses, a minute later.
- Idempotence under the operation id (client.md, ADR 48; ADR 41 is about deliveries and does not
  apply) covers a replay with nothing in between. It does not cover a replay that arrives after
  the person has done the opposite. Example: tag, store failure, untag, restart, the tag comes
  back. A trigger tag replayed after its route was cancelled files a second copy
  (`http-v1.md`, "tagging being idempotent only about the tag").

The trigger is a failing `removeOperation`, so this is rare. Fix, either: retry the removal (keep
the id in a landed-but-stored set and remove it in `fromStore`), or rewrite the entry as landed
so a reader drops it rather than sending it. Then state the remaining window in the spec.

### 4. The "newer copy" check compares a device clock with the pool's clock

`packages/client/src/state/read-back.ts:18`, `packages/client/src/capture/envelope.ts:61`. The
plan's resolved unknown says an optimistic capture's `modifiedAt` is "its capture time, which is
what the pool answers it with". The first half is verified: no other kind moves `modifiedAt`. The
second half is wrong. The sqlite store stamps an inserted item with `nextModifiedAt()` from the
pool's clock (`packages/adapters/store-sqlite/src/pool-store.ts:601`, `:1255`). `pool/capture.ts:95`
only uses `createdAt` for the firing check. On a device whose clock runs ahead of the pool's by
more than the send latency, an optimistic capture copy that its own answer did not replace refuses
every read-back until something newer arrives. Two cases: another tab's capture hydrated from the
shared store and landed elsewhere, or an answer `landedHere` could not draw. That is the
stale-row class this PR targets. Reachability is low. Fix: stamp an optimistic capture so that
any answer stands against it (it was never the pool's), and correct the plan's unknown.

### 5. `tagged()` treats "no operation" as "carried by something else"

`apps/ui/src/lib/firing.ts:159-160`, `:197`. `tag()` answers `undefined` when the tag cancelled out
against, or lost to, an unsent untag. `sayItFired` then falls back to `landed(item)`. In both
cases this gesture sent nothing. The shell still waits for the whole item to drain, which brings
back the second-operation hold this PR removes. It then polls `recordsFor` for up to 2 s and can
draw an older firing of the same template that is still in its window. The doc comment on
`sayItFired` describes only the capture/edit meaning of a missing id. Fix: in `tagged()` (and
the edit sheet's loop), return without `sayItFired` when `tag()` answers nothing. Keep
`landed(item)` for the capture and edit callers that pass no id by design.

### 6. The other-process re-read is serial and inside the drain

`packages/client/src/outbox/outbox.ts:180`, `:188-195`. `fromStore` awaits one `GET /v1/items/{id}`
per target, in turn, before the drain hands over anything restored. Each GET can take the full
`timeout`. `rereadAll` already reads up to 100 ids in one request through the same read-back.
Fix: pass the targets to one `rereadAll`-shaped dep, and consider not awaiting it inside `drain()`.

---

## Minor

### 7. `drained()` waits forever for an operation that never leaves, and resolves on more than it says

`packages/client/src/client.ts:865`. An operation that stays parked keeps its subscription, and the
caller's `firings.awaiting(item)`, until it leaves. This covers an operation held offline, and any
operation still in the outbox when the client closes. `landed(item)` had the same shape, so this
is not a regression. The promise also resolves when the operation is cancelled by an opposing
enqueue, recalled or dismissed. Both `types.ts` and `client.md` say only "landed or been
refused". Say "left the outbox or been refused".

### 8. A duplicated clause in shell.md

`docs/specs/shell.md:3255-3259`: "…and reads the item's log once for when its window closes.
**What carried…** … It reads the item's log once for when its window closes; …". The insertion
split the sentence and left both halves. Drop the first.

### 9. A comment says "by value" over an identity comparison

`packages/client/src/state/persist.ts:120-124`. `value !== held` compares references, which is
what makes the first emission (the hydrated object itself) drop out. Say "by identity", or say
what the filter skips.

### 10. CONTEXT.md's **Hydration** now has an exception it does not state

**Hydration** says what a pending operation changed "was written to the store along with
them". After `close()` that no longer holds (`client.md:503`). Every current caller closes last:
CLI capture/drain/outbox/watch/tui and Raycast capture/drain/outbox/submitting were checked, and
the UI never closes. So nothing breaks today. The same mechanism means a sign-out after
`close()` leaves cached items in the store, which matters for a privacy-first client and which
`client.md` states only as "leaves the store as the close left it". Either note the exception in
the glossary or make `logout` on a closed client clear the store directly.

### 11. The client.md `Shipped` entry leaves out the watcher's error report

`docs/specs/client.md:7-13`. The body documents "a read that answered and could not be applied is
reported", and the PR description lists it, but the dated entry does not.

---

## Non-issues

- **`hold` writes `cached` directly.** It writes only ids the cache does not hold, so it has
  nothing to replace. The spec says so.
- **`routing.landed`, batch outcomes and `handler.replacing` call `settle`.** These are operations'
  own answers, which is what `settle` is for.
- **`walk`'s `items.get(id) === item` identity test.** `cached` stores the object it is given, and
  retention runs after the updater returns.
- **Re-read loops.** `reread` never starts a drain. A return seen during one rides it
  (`refreshing > 0`). Entries read back are already out of the outbox, so a second `fromStore`
  finds nothing to re-read.
- **The re-read firing for this process's own landing.** `drop()` clears `restored` before it
  awaits, so `fromStore` never counts an entry being dropped here as theirs. The lease-failed
  branch can fire for an entry this process enqueued and another process landed, which is correct.
- **The newer-copy check between two pool answers.** `modified_at` increases strictly
  (`migrations.ts:114`), so it is sound wherever both stamps are the pool's.
- **The seven changed fixtures.** Each was checked, and each was a pool that cannot exist:
  `GET /v1/items/one` answered with a routing record (two `poolHolding` tests) or with
  `{ values: [] }` (the withdrawn-record test and `Queue.test.ts` 2422); an empty feed beside a
  queue of two (`catching-up.test.ts`); a newest-first feed served oldest-first whose cursor never
  matched and so served page one twice (`filter.test.ts`); an item in a pending route's window
  answered with no routing (`Queue.test.ts` 2926).
- **Tests that pass without their fix.** "tag, then archive, tag refused" and "a rebuild keeps
  batches" were declared as guards in the PR.
- **Fail-without-fix spot checks.** Removing `await readBackOf(gone)` fails both other-process
  tests (`outbox.test.ts`, `catching-up.test.ts`). Restoring `item()`'s old `cached` write fails
  "keeps an unsent tag drawn…" and "takes an item opened as processed…". Both files were restored.
- **Mechanism, not end state.** The new outbox tests assert `reread` was called with the target,
  the catching-up test asserts a `GET /v1/items` went out, and `drained`'s "does not answer while
  still to send" test is what stops an always-resolving `drained` from passing.
- **Renames.** Every name in the table, plus the extras the PR lists, is complete across
  `packages/client`. No old name survives in the UI, CLI, Raycast or tests (none of them reached
  these internals). The `settled` deps of destinations and templates keep their name. They
  collide with nothing.
- **`rebuilt()` keeps `batches`.** A batch may still be in the outbox, which ADR 23 keeps.
- **The watcher's `more`** (decision 2) is open on purpose. Nothing else here depends on it.

