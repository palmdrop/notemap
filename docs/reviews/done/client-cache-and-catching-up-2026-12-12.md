# Review: the client's cache and catching up (PR #151)

**Date**: 2026-12-12
**Status**: Resolved
**Scope**: `packages/client/src/{client.ts,types.ts}`, `packages/client/src/state/{read-back,state,persist,hydrate}.ts`, `packages/client/src/outbox/{outbox.ts,kinds/*}`, `packages/client/src/surfaces/reads.ts`, `packages/client/src/actions/{actions,watching}.ts`, `packages/client/src/routing/routing.ts`, `apps/ui/src/lib/firing.ts`, `apps/ui/src/components/item/editing.svelte.ts`, tests beside them, `CONTEXT.md`, `docs/specs/{client,shell}.md`
**Plan**: `docs/plans/done/client-cache-and-catching-up.md`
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

---

## Resolution

*2026-12-12.* Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files,
98 tests) are green. Each new test was run against its fix reverted, and fails, except where noted.

1. **Fixed.** An edit's undo restores the words it replaced only where its own words are still
   drawn. The words of a refused edit are remembered as taken back, so a later edit refused after
   it restores past them to the words the pool holds. Tests: a later edit's words stay drawn, and two
   refused edits leave the pool's words (both fail without the fix). A later edit refused after an
   earlier one landed keeps the landed words; it passes either way and is kept as a guard.
2. **Fixed.** A refused archive's undo leaves the row off every page where the copy it leaves is
   still processed. Test: discard while sending, undiscard, discard again, the first discard
   refused; the row stays off the queue and archived.
3. **Fixed, without an interface change.** A landed entry the store would not remove is kept in a
   set of entries still to remove. The removal is tried again at every drain, and before anything
   else about its items is sent; until it succeeds, what follows on the item waits for the next
   drain, so an untag cannot overtake a tag that might be replayed. `close()` tries once more and
   reports any entry still held. Its bytes are released only once it is gone. So while the store
   works at any point before the process ends, the entry is never sent again by this process or by
   one started after it. Where the store never recovers, another process over the store may take
   it up once the lease lapses, and so may the next start; `client.md` says so and cites ADR 48.
   Tests: removed at the next drain the store allows, and not resent; the untag behind it held back
   until then; `clearLanded` reports, then removes; a client's close removes it.
4. **Fixed.** An optimistic capture's `modifiedAt` is the epoch, before any instant the pool
   stamps, so every pool answer stands against it. Nothing else reads it but retention, which
   never evicts an unprocessed capture. Test: a device clock five minutes ahead of the pool. The
   plan's unknown is corrected.
5. **Fixed.** `tagged()` returns at once where `tag()` queued nothing, and the edit sheet's tag-only
   save fires only for tags that made an operation. Capture and edit callers still pass no id and
   wait for the item. Test: a trigger tag that cancelled out against an unsent untag asks for no
   records and draws no older firing that is still in its window.
6. **Fixed.** The other-process re-read is one `rereadAll` per drain, and `rereadAll` now asks a
   hundred ids per request, as `hold` does. It is still awaited inside the drain: it is one request
   now, and the tests rely on the read having landed when the drain answers. Tests: two items in one
   read; a 150-item batch read as 100 and 50.
7. **Documented.** `types.ts` and `client.md` say `drained` answers once the operation has left the
   outbox (landed, cancelled out, recalled or dismissed) or been refused, and never while it stays.
   `firing.ts` awaits it under `firings.awaiting(item)`. Out of reach, that holds the row until the
   drain that sends the tag, where the queue draws the row anyway with its tag unsent. The web shell
   never closes its client, so the hang the finding describes cannot happen there. `shell.md` says
   so. Test: `drained` answers on a recall.
8. **Fixed.** The duplicated clause is gone.
9. **Fixed.** The comment says the filter skips the hydrated object itself, by identity.
10. **Fixed.** **Hydration** states the exception: an operation given after `close()` reaches the
    outbox, but not the cache it drew. Making `logout` on a closed client clear the store was not
    done.
11. **Fixed.** The Shipped entry names the watcher's error report.


---

## Second pass (2026-12-12)

**Scope**: the commits after `0765544c`, `9ed2933c..6cc800e4`: the edit and archive undos, the
landed entries the store kept, the optimistic capture's `modifiedAt`, `rereadAll`'s chunks, and
`tagged()` with the edit sheet's tag-only save. The watcher's `more` (decision 2) stays open and
was not reviewed.

### Overall

The undo fixes are right. Twelve orderings of two or three unsent operations were scratch-tested
against them: edit/edit/edit refused in order, a recall between two refusals, edit and archive
either way round, tag then edit, an edit carrying a tag, a later edit landing, a fresh edit after a
refused one, and discard/undiscard/edit/discard with the first discard refused. All draw what the
pool holds plus what is still to send. The test file was restored afterwards. The `modifiedAt`
sentinel breaks no reader. The 100-id chunk matches the daemon. `tagged()` cannot return early
after an operation was queued. Typecheck, lint, `pnpm -r --no-sort --silent test` and
`pnpm test:stack` (23 files, 98 tests) are green.

One problem: the landed-but-kept entry is retried only by a drain, and nothing schedules one. So
the spec's guarantee about it is false (#12).

### Bugs

#### 12. A removal that failed is retried only when something else drains, so the spec's guarantee does not hold

`packages/client/src/outbox/outbox.ts:263-268`, `:491`, `:515`; `docs/specs/client.md:471-477`.
`landedHere` puts the entry in `unremoved`, and nothing else happens until the next `drain()`. In
the web shell, a drain starts only on a mutation, a return of reach, the browser's `online` event
or a lease of another process lapsing. The shell never closes its client, so `clearLanded` never
runs there. The store meanwhile still holds the entry as `sending` under this process's 60 s
lease. Three consequences:

- Another tab over the same IndexedDB takes the entry up once the lease lapses and sends it again,
  even if the store recovered seconds after the failure. All it takes is no gesture in this tab
  for a minute.
- A reload ends the process without a retry. The next page hydrates the entry and sends it again
  once the lease lapses.
- What waits behind it on the item, including an edit's follow-up tags queued by `landedHere`
  itself, sits until an unrelated gesture drains. A tag-only save waiting on `drained(id)` holds
  its row in `firings.awaiting` for that time.

`client.md` says "while the store works at any point before the process ends, nothing sends the
entry twice". That is true only where a drain happens to run while the store works, before the
lease lapses. Reachability is low, since `removeOperation` has to fail. But this is the replay the
mechanism exists to prevent, and in the multi-tab case nothing makes it unlikely once a failure
has happened. Fix: when a removal fails, schedule a drain (or a bare `cleared()`) well inside
`LEASE_MS`, as `drainWhenLapsed` does for a foreign lease. Or narrow the spec sentence to what
the code keeps.

### Design

None.

### Minor

#### 13. The epoch on a drawn capture is visible and undocumented

`packages/client/src/capture/envelope.ts:51`. `capture()` answers the optimistic item, and `item`,
`held`, `feed` and `queue` hand it out, all with `modifiedAt: 1970-01-01T00:00:00.000Z`.
`client.md:1520-1522` describes the effect ("never newer than any answer") but not the value.
CONTEXT.md's gloss, "`modifiedAt` is the last change of any kind", reads as a fact about the item,
and for a drawn capture it now says something false. No reader misbehaves (see Non-issues).
Today's honest fix is one sentence in `client.md` and on `capture` in `types.ts`: a capture's
drawn copy carries the epoch as `modifiedAt`, because it was never the pool's. A shell that one
day shows "edited at" would otherwise print 1970.

#### 14. `rereadAll` reads its chunks one after another and stops at the first failure

`packages/client/src/client.ts:442-450`. The chunks are awaited in turn inside the drain, so 150
departures cost two round trips before the drain answers. If chunk two fails, chunk three is never
asked. Chunk one's answer is already applied. That is consistent: each chunk is a whole
read-back. But `client.md:1163` says "a read that fails leaves the cache as it stands", which is
now true only per chunk. Fix: `Promise.allSettled` over the chunks, or say so in the spec. The
watcher's `applied` (`client.ts:249`) shares this path. Low stakes either way.

#### 15. A landing settles over a later unsent operation's drawing (not in this pass's diff)

`packages/client/src/outbox/handler.ts:24-26`, `state/state.ts:1006`. Found while scratch-testing
#4: with a tag sending and an edit queued behind it, the tag's answer replaces the cached copy
whole. The edit's words disappear until the edit lands (reproduced: `"first"` → `"one"`). The
2026-12-12 sentence "a second operation … still to send, stays drawn" covers refusals only, and
this is the same class landing instead. The window is usually one round trip, and longer when the
later operation is held back: behind #12, or out of reach after the first landed. This predates
the PR. Decide whether it belongs to this plan or a later one.

### Non-issues

- **Deadlock in the removal wait.** `cleared()` awaits store calls only, never a chain, and
  `removing` collapses concurrent attempts into one. An entry turned away is in `attempted`, so the
  drain's loop cannot spin.
- **Starving other items.** `cleared(targets)` filters `unremoved` by target. An item with nothing
  kept passes on `Promise.all([])`. A batch's entry holds back exactly the items it names.
- **An entry restored from the store that another process also takes.** `seen` keeps it out of
  `fromStore`. `removeOperation` is idempotent in all three stores (IndexedDB `delete`,
  `rm --force`, the memory map). A second `release` removes blobs already gone. A replay whose
  bytes were released skips the upload (`uploaded` continues on a missing file) because the pool
  already holds the asset.
- **`close()` ordering.** It aborts first, so no new drain starts. It waits for the queued drain,
  which runs every chain to the end, then `clearLanded`, then the persister. `clearLanded` sends
  nothing, and bytes go only after the removal succeeds. A follow-up held behind a kept entry stays
  in the store for the next start. Nothing is lost or double-sent by this process. The cross-process
  window is #12.
- **Readers of `modifiedAt`.** In `packages/client` there are only `answerStands` and retention.
  Nothing in `apps/ui`, `apps/cli`, `apps/raycast-extension` or `packages/capture` reads it: they
  take only `.id` from `capture()`. Feed and queue keys are `createdAt`/`processedAt`. Persistence
  writes whole items and hydration compares nothing. Retention never evicts an unsent capture,
  because outbox targets are `drawn`. A landed capture whose answer could not be drawn sorts first
  for eviction, and that costs only a re-read.
- **100 ids.** `MAX_ITEMS_READ = 100` (`apps/daemon/src/constants.ts:20`) and http-v1.md "at most
  100 ids, counted after duplicates" agree. The outbox passes a `Set`'s values. An empty list
  sends no request, so the removed early return is not missed.
- **The drawn state after #2's scenario.** A first discard refused `already-archived` means the
  pool is archived. One refused `no-such-item` is forgotten at the next read. Either way the row,
  drawn archived and off the queue, matches the pool.
- **`tagged()` and the tag-only save.** `enqueue` answers `undefined` only on its two early returns
  (lost to a newer opposite, cancelled out), and neither queues anything. Every other path records
  and answers the id, or throws. The edit sheet's `operations` stay index-aligned with `waiting`.
  A rewrite passes none, so it still waits for the item.

---

## Resolution (second pass)

*2026-12-12.* Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` are green.
Each new test was run against its fix reverted, and fails, except where noted.

12. **Fixed.** While a landed entry the store kept is waiting, a drain answers a retry ten seconds
    out (`REMOVAL_RETRY_MS`, well inside the 60 s lease), and the client drains then through
    `drainWhenLapsed`, as it does for another process's lease. Retries that fail again are not
    reported each time: the landing reports the failure, and the close reports an entry still
    held. Test, on the fake clock: an edit whose store refuses removals for five seconds; with
    nothing asked, the edit's entry is gone and its follow-up tag is sent within fifteen seconds,
    inside the lease. `client.md` is narrowed. It now says a recovered store has the entry removed
    before another process may take it up, provided this one lives ten seconds past the recovery
    or closes, and that a reload before then may send it again.
13. **Documented.** `client.md`, `capture` in `types.ts` and CONTEXT.md's `modifiedAt` gloss say
    a capture's drawn copy carries the epoch until the pool's copy replaces it. The gloss now reads
    "as the pool stamped it".
14. **Fixed, all or nothing.** `rereadAll` asks every chunk at once and reads them back together
    once all have answered. One that fails leaves the cache as it stands, which is what the spec
    already said, so the spec needed only a clause saying how the chunks are asked. Test: 150
    items, the second chunk failing, and none of the 100 the first chunk answered is applied. It
    failed before with those 100 applied.
15. **Fixed, as decided (option a).** A landing draws the pool's answer, then every operation about
    its items still to send, again, in outbox order, by each kind's own apply (`outbox/redrawn.ts`).
    `routing.landed` (a cancel of many) does the same. An archive's undo now recognises its own
    archive by value, so one drawn again is still taken back on a refusal. Edit's undo already
    matched by the operation's own payload object, which a redraw reuses. Read-backs are unchanged:
    they never replace a copy with operations still to send, and the other-process path reads back
    through them. Tests:
    - a tag lands while an edit is unsent, and the words stay;
    - an edit lands while a tag is unsent, and the tag stays;
    - an archive lands while an unarchive is unsent, and the row is back on the queue;
    - a tag redrawn over an archive's answer and then refused is taken off;
    - an archive redrawn over a tag's answer and then refused is taken back (fails with the old
      identity check);
    - a cancel of many keeps an unsent tag;
    - unit tests of `redrawn`, which bring its mutation score to 100%.

    The rule is stated once in `client.md`, and the plan records it as decision 7.

Also landed on this branch, as the developer decided: decision 2, option (a). A watcher read that
misses its mark reads every drawn surface again from its first page, answered ones included.
Tests:

- the plan's 30-actions test;
- a guard that a read reaching its mark reads nothing again;
- a UI test that the rows still on the queue keep their elements and order, with none dropped and
  re-added.

A surface walked past its first page is cut back to it, as that walk does after a return.

---

## Third pass (2026-12-12)

**Scope**: the commits after `1d84716e`, `ac23a5e8..931ac563`: #12's ten-second retry, #13's
documented epoch, #14's all-or-nothing `rereadAll`, decision 2's re-read of every drawn surface, and
#15 / decision 7's `outbox/redrawn.ts` with the archive undo matched by value.

### Overall

Each kind's apply is idempotent over its own drawing, so drawing again over an answer gives the
right state on landing. The retry timer cannot leak or spin. `rereadAll` is clean on a partial
failure. Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files, 98
tests) are green.

There are two bugs. A refusal after a redraw restores the base the operation was enqueued over,
not the answer it was redrawn over, so the spec's "takes back only its own change" is false
exactly when the refusal is most likely (#16). Decision 2 cuts a deep feed or queue back to 25
rows on an event that is common, and the person loses their place and their marks (#17). Both
were reproduced in scratch tests, which were then removed.

### Bugs

#### 16. A refusal after a redraw restores the enqueue-time base over the pool's answer

`packages/client/src/outbox/redrawn.ts:19`, `outbox.ts:456`, `kinds/archive.ts:38`,
`kinds/edit.ts:80`. `redrawn` calls each kind's `apply` again and drops the undo it returns, so
the undo kept in `undos` is still the one made at enqueue. That undo captured `previous` as the
item stood then. Once the redraw has put the operation's own value back over the answer, the
"is it still ours" check passes, and the undo writes the enqueue-time value over whatever the
answer said about the same field.

Reproduced. A tag is sending and an archive is queued behind it. Another device archives the item,
so the tag's answer comes back archived (`reason: "other"`). The archive is redrawn over that
answer, sent, and refused `409 already-archived`, which is the refusal this ordering produces.
After the undo the item is drawn **unarchived and back on the queue**, while the pool holds it
archived. Before `d8f98a3f` the same sequence left it archived, because the answer replaced the
drawing and the identity check failed. The edit case behaves the same way: an answer carrying
other words (`"elsewhere"`), then the queued edit redrawn and refused, leaves the pre-edit words
(`"base"`) drawn and not the pool's. The new test "takes back an archive redrawn over a tag's
answer" passes only because a tag's answer does not touch `archived`.

Unarchive's and tag's undos already had this shape before the PR: they restore `previous.archived`
and remove the tag by name. The redraw does not make them worse, and the fix below covers them too.

This contradicts `client.md:1532` ("A refusal of one drawn again still takes back only its own
change"). Reachability: an operation in flight on the item, another device changing the same field
meanwhile, then this operation refused. That is rare, but the refusal is the likely outcome of that
interleaving, and the wrong state stays drawn until the item is next read.

Fix: keep the undo the redraw's `apply` returns, since it describes the answer as its base. The
outbox would replace `undos` for each entry it redraws. `routing.landed` would reach this through
the outbox, for example `outbox.redrawn(state, items)`, rather than calling the pure function. One
caveat: a batch's `apply` draws over every item it names, not only the landed ones. A fresh undo
for an item not in the landing would treat the batch's own drawing as the base and keep it on a
refusal. So a batch has to be redrawn over the landed items alone, or keep its old per-item undo
for the rest.

#### 17. A watcher read that misses its mark cuts a deep feed or queue back to 25 rows

`packages/client/src/surfaces/reads.ts:391`, `client.ts:238`; `client.md:809`, `shell.md:9`.
`readAfterReturn(…, true)` walks every drawn surface from `emptyPage` with `rejoining` false. So
`extended(stillHeld(empty, held), slice)` is the first page alone. A queue walked to 60 rows is 25
rows after one such read (reproduced: before 60, after 25). `walk` does not read back to the depth
the page had. The rest returns only as `More` asks for it, one page at a time.

What the person sees in the web shell:

- **Feed, deep in it.** Every row past 25 disappears from the DOM. The scroll position clamps to
  the end of what is left. `More`'s observer (`rootMargin` 100%) then pulls pages back in, but the
  view stays near row 25, not where the person was. The feed is cut even while the person is on
  the queue, so a later return to it "as it stood" restores to a 25-row page.
- **Queue with endless scroll.** The same loss of place. The selected row survives through
  `heldRow`, but it is drawn at `min(stood, 25)`, at the end of the cut list, until its page loads
  again. **Marked rows past 25 are dropped for good**: `marking.keepOnly(drawn)`
  (`Queue.svelte:332`) runs on the shrunken list and nothing restores the marks when the rows come
  back.
- **A permanent gap.** `readAfterReturn` does not honour `loading`, which `loadMore` and `enter`
  both do. A `loadMore` in flight for page 3 that answers after the fresh head lands
  `rows 1–25, 51–75` with `after` at 75. Rows 26–50 are never read until the surface is entered
  again. This was reasoned from `stillHeld`/`extended`, not reproduced.

How often: the watcher's log page is 25 actions (`actions.ts:24`) and it ticks every 10 s. Any of
these triggers it: a batch of more than 25 made in this tab (its own actions come through the
log), one made on another device, a few captures routed by trigger tags (several actions each),
or a hidden tab coming back after more than 25 actions, since the watcher pauses while hidden and
keeps its mark. That is everyday use, and before decision 2 none of it moved the page.

The smallest fix is one argument: walk a pool-answered surface with `rejoining`, as `enter` does
for the queue.

```ts
await walk(state, api, surface, emptyPage(page.order, page.filter, page.by), all && !fromCache(page));
```

`rejoined` keeps the walked tail below the fresh head and the walked position, so depth, scroll,
the selection and the marks all stay. It also closes the gap, because a late `loadMore` then
extends a page that still holds rows 26–50. Tried on a scratch copy: the 60-row queue stays 60,
and the client and UI suites stay green. The cost is that a tail row processed by an action older
than the 25 read stays until it is next read. The shell already accepts this on every arrival at
the queue (`enter` rejoins) and on a return from out of reach (an answered surface keeps its walked
pages). If that is not acceptable, the alternative is to re-walk to the depth the page had, with the
pages gathered off-surface and swapped in at once so nothing shrinks in between. That costs depth/25
reads and more code. Either way `client.md:809` and `shell.md:9` change with it. `shell.md:9`
already says "its rows keeping their place", which is false today past row 25.

### Design

None.

### Minor

#### 18. The narrowed #12 sentence assumes the lease is fresh when the entry lands

`docs/specs/client.md:473-478`, `outbox.ts:390-393`. The lease is taken when the send starts, not
when it lands. A send that uploads bytes can use most of the minute. ADR 48 allows a send that
runs longer than the lease, and only each request is capped at 30 s. So "every ten seconds, well
inside its minute's lease" is not guaranteed. Neither is "a store that recovers within the lease has
the entry removed before any other process may take it up, provided this one lives ten seconds
past the recovery". A recovery in the lease's last ten seconds is retried only after the lease has
lapsed. Fix: say "recovers at least ten seconds before the lease, counted from when the send
began, lapses", or schedule the retry at `min(now + 10 s, until − margin)`. Separately, each retry
is a full drain, so while the store refuses, parked `unreachable` entries are sent at the pool
every ten seconds as well. That is harmless and worth one clause at most.

#### 19. The re-read covers the page being read, not the whole page kept under a filter

`packages/client/src/surfaces/reads.ts:386-391`. `reading()` answers the filtered page where a
filter is on, so the whole page kept beside it is not read again. On the feed, lifting the filter
goes back to the whole page "as it stood" (`enter`), which still holds what the missed actions
changed. `client.md:804` says "every surface something has read". Either read both pages or say
"the page each surface is being read through".

#### 20. A redraw draws another process's operations this process never drew

`packages/client/src/outbox/outbox.ts:204-211`, `redrawn.ts:16`. `fromStore` appends entries
another process enqueued without applying them. `redrawn` treats them as waiting, so they first
appear here when one of this process's own operations about the item lands. This process holds no
undo for them, and a refusal in the other process is not re-read here (only `gone` is). So one the
other process saw refused stays drawn until the item is next read. That is arguably right as
drawing, but it is new and the spec is silent on it. A sentence in "how the cache is written"
would do.

### Non-issues

- **Idempotence of the redraw.** Tag, untag, edit (its added tags are filtered against those
  carried), archive (`processedLater`, `leaving`), unarchive and batch (`withBatch` by id) each
  give the same state when applied over their own drawing. That matters where `settle` did not
  replace the item: an edit's revision reverts and then redraws.
- **Capture passed over.** Nothing about a capture's own item can land ahead of the capture:
  chains drain in order. The deferred kinds are never in the outbox, because `enqueue` throws
  `Unencodable` before recording, so `redrawn` cannot throw on them.
- **Edit's undo keyed by payload identity.** The entry in `state.outbox` keeps the enqueue-time
  operation object. Only the entry being sent is swapped for the leased copy, and chains mean that
  entry is never the one redrawn.
- **Archive matched by value.** The redraw uses `entry.at`, so `archivedAt` and `reason` equal the
  enqueue-time drawing. Two archives with the same millisecond and reason are indistinguishable,
  and so is their undo.
- **Read-back, the other-process re-read and #12's kept entries.** A read-back never replaces an
  item with an operation still to send, so it needs no redraw. A kept entry has left
  `state.outbox`, so it is not redrawn. It landed, so that is right.
- **Cost.** Per landing: one scan of the outbox, plus one `apply` (one copy of the items map) per
  operation still waiting on the landed items. It is quadratic only in a backlog about one item,
  and that is small.
- **#12's timer.** `close()` aborts and clears `lapsing`. A drain that finishes after the close hits
  the aborted guard in `drainWhenLapsed`. While the store refuses it is at most one drain per ten
  seconds, never a tight loop. Two processes each holding a kept entry each retry their own. Each
  sees the other's as a foreign lease, which is the replay window the spec already states.
- **#14.** `Promise.all` rejects on the first failure and nothing is applied. The other chunks
  finish and are ignored, and no rejection is unhandled. Nothing aborts the chunks on `close()`;
  an answer arriving after the close updates memory only.
- **Spec trail.** `client.md` and `shell.md` carry the dated entries for this work.

---

## Resolution (third pass)

*2026-12-12.* Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files,
98 tests) are green. Each new test was run against its fix reverted, and fails, except where noted.

16. **Fixed.** The outbox keeps each entry's whole `Applied` and replaces it with the one a redraw's
    `apply` returns, so a refusal goes back to the answer the operation was drawn over.
    - **Batches:** a batch is drawn again over the landed items alone, through a kind-level
      `redraw` that keeps the batch's undo for its other items. `Applied` carries the per-item
      undos as `parts`.
    - **Routing:** `routing.landed` goes through `outbox.drawnOver`.
    - **Tests:** the reviewer's reproduction (a tag sending, an archive waiting behind it, the item
      archived elsewhere, then the archive refused), which leaves the item archived as the pool
      said; the same for an edit, which leaves the pool's words; and a batch refused after being
      redrawn over one item, which leaves that item as the answer said and takes back the other.
    - All three fail without the fix.
17. **Fixed, as proposed.** `readAfterReturn(…, true)` walks a pool-answered page with `rejoining`,
    so the fresh head is joined to the walked tail.
    - **The gap was real:** without the rejoin, a `loadMore` for page 3 still in flight when the
      head answered left rows 26–50 missing. With the rejoin it lands below the joined page.
    - **Tests:** a client test where a 60-row queue keeps 59 rows after one is processed in the
      head, with its last row still drawn; a client test where the in-flight `loadMore` leaves no
      gap; and UI tests where a 60-row queue keeps every row, the marks past row 25, and the
      selected row at index 45.
    - **Spec:** `client.md` states the trade-off: a tail row changed by an action older than the
      log's page stays until that part is next read. `shell.md`'s Shipped line is exact, and the
      plan's decision 2 notes the refinement.
18. **Fixed.** The drain answers the earlier of ten seconds on and ten seconds before the entry's
    lease lapses, counted from when the send began. `client.md` now says a store recovering at
    least ten seconds before the lease lapses is cleared in time, and that each retry, being a
    drain, also re-sends parked unreachable entries. Test: a send that used 45 of its 60 s is
    retried at 50 s. A young lease is retried at +10 s, and that test is a guard.
19. **Fixed by covering it.** With a filter on, the re-read also walks the whole page kept beside
    the filtered one. Test on the feed, which is gone back to as it stood: a row the missed actions
    removed is gone once the filter is lifted.
20. **Documented.** `client.md` says a landing draws what another process enqueued, which this one
    never drew and holds no undo for, and that the read-back when it leaves this outbox corrects the
    copy. One refused in the other process stays in the outbox marked refused, so what it drew here
    stays until the item is next read.

---

## Final pass (2026-12-12)

**Scope**: the commits after `31ac5a41`, `0d36be24..e7434cab`: #16's kept `Applied`, batch
`redraw` and `outbox.drawnOver`; #17's rejoined re-read; #18's retry timing as far as it touches
parked entries.

### Overall

#16 holds on every path a landing or a refusal goes through. Tag, untag, edit, archive and
unarchive are redrawn by `apply`, and the `Applied` that replaces the kept one is computed over
the answer, so any number of redraws leaves the newest. A batch's `parts` stay in step: each redraw
replaces exactly the landed items' parts and keeps the rest. `drawnOver` treats a routing answer as
it treats an outbox answer: same `waiting` set, same `drawings.has` guard. #17's rejoin keeps
marks, selection, depth and order, cannot duplicate a row, and drops a head-window row the pool no
longer names. Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files, 98
tests) are green.

There are two bugs, both narrow and both reproduced in scratch tests that were then removed. One
undo path still uses the enqueue-time base (#21). A late page drops what the fresh head brought in
(#22).

### Bugs

#### 21. An enqueue whose store write fails takes back the enqueue-time drawing, not the redrawn one

`packages/client/src/outbox/outbox.ts:416-420`. `record` holds the entry in `state.outbox` before
the write, so a landing about the same item during the write redraws it and replaces
`drawings[id]`. If the write then fails, the catch applies `applied.undo`, the enqueue-time copy.
This is #16 again on the one path that was not moved over.

Reproduced. A tag is sending. An archive is enqueued and its write is held. The tag lands with the
item archived elsewhere, and the archive is redrawn over it. The write fails, and the item ends
**unarchived and back on the queue**, while the pool holds it archived. This needs a failing store
write that overlaps a landing, which is rare. The spec's "takes the answer it was drawn over as what
to go back to" is still false here. Fix: `deps.state.update(drawings.get(entry.id)?.undo ?? applied.undo)`.

#### 22. A page in flight across the re-read drops the rows the fresh head brought in

`packages/client/src/surfaces/reads.ts:202` (`extended(stillHeld(page, held), …)`). A `loadMore`
extends the page as it stood when the load *started*. `stillHeld` only takes rows away from that
snapshot. It never adds what landed since. When the rejoined head lands first, the late page puts
back the snapshot's head: rows the pool now names in the first page are dropped, and rows it moved
go back to their old place. The gap from #17 is closed, but the head the re-read fetched is lost.

Reproduced. A 60-row queue, page 3 held, and a row arrives at position 3. After the head lands the
row is drawn (51 rows). After page 3 lands it is gone (60 rows, no `row-02b`). It stays gone until
the queue is next entered, because the watcher already moved its mark past the action.

The reader scrolling during the re-read is safe: `whileReading` marks the page `loading`, so
`loadMore` returns. But a page that was already in flight clears `loading` when it lands. A scroll
after that starts another page from a snapshot taken before the head lands, and the same drop
follows. `client.md`'s "a read of the next page already on its way lands below it with nothing
skipped" is true of the gap only. Fix: where the held page is still at the position the load
started from (`held.after === page.after`, which `rejoined` keeps), extend `held` rather than the
snapshot.

### Design

None.

### Minor

None.

### Non-issues

- **#18 and parked entries.** The timer only runs while `unremoved` is non-empty, which means a
  store that will not remove a landed entry. `retried()` can bring the next drain forward, but only
  once per kept entry. After that the floor is ten seconds, and drains queue on `draining`, so a
  slow send pushes the next one back rather than overlapping it. Ten parked entries offline for an
  hour come to at most 360 drains, so at most 3,600 sends, each failing fast or capped at 30 s.
  That is a steady retry, not a storm. If the store is refusing writes too, `leaseOperation` throws
  before anything reaches the network, so no requests go out, but each parked entry is reported
  every ten seconds.
- **Batch redraw without `withBatch`.** Neither `settle` nor a routing answer touches
  `state.batches`, so the record from the first drawing stands. The composed undo still ends in
  `withoutBatch`.
- **A batch part over an item no longer cached.** It becomes an identity undo, which replaces an
  old part that would have resurrected the item through `unarchived`'s `previous` fallback. The new
  part is the right one.
- **The landed entry itself.** `leave` filters it out of `state.outbox` before `then` runs, so
  `drawnOver` never redraws what is landing. A routing answer has no such entry, and an entry
  sending about its items is redrawn, so its own landing reverts the redrawn copy.
- **`rejoined` and rows the head moved.** A tail row the head now names is filtered out, so it is
  never drawn twice. A row ranked inside the head window that the head no longer names is dropped.
  A row re-ranked within the tail keeps its old place, which is the stated cost.

---

## Resolution (final pass)

*2026-12-12.* Typecheck, lint, `pnpm -r --no-sort --silent test` and `pnpm test:stack` (23 files,
98 tests) are green. Each new test was run against its fix reverted, and fails.

21. **Fixed.** An enqueue whose write fails takes back the drawing the outbox holds for it, which a
    landing during the write may have replaced, rather than the one made at enqueue. The test is the
    reviewer's reproduction: a tag sending, an archive whose write is held, the tag landing with the
    item archived elsewhere, then the write failing. The item stays archived as the pool said and
    off the queue. `client.md`'s paragraph on an operation the store could not hold says so.
22. **Fixed, as the review suggested, with one correction.** Where the surface still stands at the
    position the read went on from, a read extends the page as it stood just before that answer,
    not the snapshot taken when the read began. That base is taken before the answer's own
    read-back, which places the answered rows by rank, so the rows are added once and in the order
    the pool gave them. That ordering is what two existing tests in `reads.test.ts` caught on a
    first attempt. A read from the start, or one the surface has moved on from, is unchanged.
    `reads.ts`: 12 lines added, 1 removed. Tests:
    - a row new on the first page survives a late page 3;
    - a row the first page moved, on the feed read by processed, keeps its new place and is drawn
      once;
    - a scroll asked for after the late page landed, while the head is still out, drops nothing.

    `client.md`'s "nothing skipped" sentence now says when the surface is extended as it stands and
    when it is extended from the rows it was asked from.
