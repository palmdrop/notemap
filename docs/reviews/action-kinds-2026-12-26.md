# Review: what a kind of action is, said once

**Date**: 2026-12-26
**Status**: Partially addressed
**Scope**: `git diff origin/main...HEAD` on `agent/action-kinds` (PR #183): `packages/client/src/actions/kinds.ts`, `apps/ui/src/lib/log/`, `apps/ui/src/components/log/`, `apps/ui/src/components/record/Record.svelte`, `docs/specs/`
**Plan**: `docs/plans/done/action-kinds.md`
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`, `docs/specs/shell/log.md`

---

## Overall

The table is right. `lib/log/kinds.ts` matches the old `FACTS`, `known`, `SAID`, `UNDRAWN`, word
map and `VIEWS` kind for kind: same facts, same flattened fallback, same notices, same undrawn
pair, and the same view order, now pinned by a test. The client's sets match the old UI literals.
Moving the end of a route to the `work-abandoned` is safe wherever core writes one beside the
final `delivery-failed`. That holds for every release back to v0.1.0, and for batches the
abandon has carried `batch` since the commit that added it to the failure.

The PR still says "no count, notice or view changes", and that is not true for one case.
`hasRetriedCode` knows only `unreachable`, but the daemon also retries `delivery-unprepared`.
Before, such a failure closed the route; now it leaves the route in flight while the
`Rejected by …, back in the queue` notice says it is over (1). Two smaller things: one new test
passes with the change reverted (4), and one spec sentence is slightly wrong (5).

---

## Bugs

### 1. A retried `delivery-unprepared` now leaves the route in flight beside a "Rejected" notice

`packages/client/src/actions/kinds.ts:42`, `apps/ui/src/lib/log/action-log.ts:124,166,306`. The
pool retries any outcome marked `retryable`, not just `unreachable`.
`apps/daemon/src/destinations/runner.ts:96` settles a delivery that could not be prepared as
`{ retryable: true, code: "delivery-unprepared" }`, so the pool writes a non-final
`delivery-failed` carrying that code and no `work-abandoned`.

```
before: delivery-failed(delivery-unprepared, not final)
  → ENDS has it, not RETRIED → firing closed, batch ending "failed", notice "Rejected by Vault … back in the queue"
  (wrong, but consistent; a later `routed` was then ignored by the tally)
after:  same entry
  → not endsRoute → firing stays open (no `retrying`, so no Cancel offer), no batch ending,
    notice still "Rejected by Vault: <why>, back in the queue", in the accent, with strip
```

The plan's constraint was to stop and report any change to what a person sees, and this case
was not reported. The status line now shows a route on its way next to news that it failed.
`docs/specs/shell.md:424` says that must not happen, and the item is not back in the queue. The
new counting is more correct than the old, but the notice and the firing now disagree. The same
false claim is written down three times: the client spec (`docs/specs/client.md:420`, "the one
failure the pool tries again"), the `RETRIED_CODE` doc comment, and `shell.md:345` ("One the pool
will try again — the destination could not be reached").

Fix: the developer decides. Either the client's retried predicate covers every code the pool
retries (`unreachable`, `delivery-unprepared`), which changes that notice to `retrying`, or the
`delivery-failed` entry says whether the pool will try again, so no shell has to infer it from a
code. That second option is a core and `/v1` change. Until then the PR description's "no count,
notice or view changes" is wrong.

---

## Design

### 2. The firing now closes one `await` later than before

`apps/ui/src/components/status/StatusLine.svelte:314`. `hear` awaits `whichCapture`, which is a
`client.item` read, before it gets to the next entry. A final failure used to close its firing in
`follow` before that await. Now the firing stays open until the `work-abandoned` is followed, after
the failure's lookup has finished. While that read is in flight, the status line still shows the
route as sending. No notice moves, and both entries arrive in one read. The PR names this gap,
but the plan's rule was to report it rather than ship it. Worth a word from the developer: they
may accept it, or want endings followed for the whole read before any notice is awaited.

### 3. `RETRIED_CODE` and `ROUTE_ENDINGS` are exported, and no shell uses them

`packages/client/src/index.ts:46-47`. Shells use only the predicates. Exporting the code fixes
it as public surface just when (1) argues it should become a set. `ROUTE_ENDINGS` has no reader
outside the client's own test. Exporting only what a shell reads leaves room to change both.

---

## Minor

### 4. The new batch test passes with the change reverted

`apps/ui/src/lib/log/batch-log.test.ts:196`. `batchSaid` collects endings in a map keyed by record
(`batch-log.ts:117-121`). Under the old `ENDS`, the `delivery-failed` and the `work-abandoned`
both set `r2 → "failed"`, so `"1 pending, 1 failed"` came out before as well. The test guards
that the abandon is counted now, but it cannot catch the change being reverted, and the PR says
every new test was checked that way. `action-log.test.ts`'s "a final failure leaves its firing
and its ending to the abandon" does fail when reverted, and it covers the behaviour.

### 5. "after its retries otherwise" is wrong for one code

`docs/specs/shell.md:414-416`. `delivery-outcome-unknown` (an adapter that threw, or a lease that
expired) is not retryable, so it is also given up on at once. Also, `shell.md:417` (171 columns)
and `shell.md:483` were left unwrapped. The spec already has a few long lines, so this is style
only.

### 6. Fallback counting when a batch read fails and the walk is narrowed by kind

`apps/ui/src/components/log/Log.svelte:122`, `BatchRow.svelte:41`. When `log.whole` failed, the
batch is counted from the walk's rows. If the reading is narrowed to `routing`, those rows hold
the `delivery-failed` but not the `work-abandoned` (in `pool`). A batch this client holds the
answer for then counts a rejected record as pending, where it used to count it as failed. This
needs a failed read and a narrowed view at the same time, so it is unlikely.

### 7. The failure code is parsed in three places

`hasRetriedCode` (client), `code()` (`lib/log/actions.ts`) and `failureIn()`
(`lib/log/action-log.ts`) each read `detail.failure.code` on their own. The second two are
older code. Leave them for now; fold them together if (1) moves the retried rule.

---

## Non-issues

- **View order derived from `Object.keys(KINDS)`.** No kind name looks like an integer, so key
  order is insertion order, and `views.test.ts` pins every view's kinds in URL order.
- **`Covering` removed.** `satisfies Record<ActionKind, Kind>` forces an entry for every kind. A
  kind can only go undrawn by leaving out `view`, which is an explicit choice.
- **`drawable` now takes `string`.** A kind newer than the shell is drawn with its detail
  flattened, as before (`TABLE[kind] === undefined`). A test covers it.
- **`Record.svelte`'s `endsRoute && !== "routed"`.** `findLast` already found the abandon written
  after the final failure, so the account reads the same. Abandons from before #87 carry no
  destination, so the code falls back to the first entry, as it did before.
- **Batch tallies.** `tallying.ended` ignores a second ending for the same record, so the batch
  notice is still raised once. It now comes from the abandon instead of the failure, in the same
  loop, with no notice in between, because `counts(record)` skips the failure.
- **`retrying` path.** A retried `unreachable` and a final `unreachable` (followed by its abandon)
  behave as before.
- **"every way a route ends closes its firing" lost `delivery-failed`.** This is the intended
  redefinition, not a weakened test. The new paired test covers what was removed.
- **`StatusLine.svelte` and `groups.ts` are not changed.** The plan's `rg` finds only comparisons
  against a single kind for its own wording in them.

---

## Resolution

1. **Still open**, as a question. The regression is fixed in 14ba8c59 by taking the plan's fallback: `ROUTE_ENDINGS`
   keeps `delivery-failed`, and `endsRoute(action)` leaves out one with the retried code, so a
   `delivery-unprepared` failure closes its route as it did on `main`. What remains is for the developer: on
   `main` too, a retried `delivery-unprepared` is said as `Rejected by …, back in the queue` and
   closes its route while the pool goes on trying. Should the client's retried predicate cover
   every code the pool retries, or should core's `delivery-failed` say whether it will try again?
   The second is a `/v1` change. The client spec no longer says `unreachable` is the only code the
   pool retries.
2. **Fixed** in 14ba8c59. The failure closes the firing again, before its notice's lookup, as on
   `main`.
3. **Fixed** in 14ba8c59. Neither `RETRIED_CODE` nor `ROUTE_ENDINGS` is exported. `failureOf`
   and `isRouteEnding` are, and the shell reads both.
4. **Won't fix.** With the fallback taken, the move this test was meant to guard is gone. The test
   now pins a count that `main` already has: a failure and its abandon are one failed ending. The
   fallback's own guards fail when it is reverted: the restored "every way a route ends closes
   its firing" and the client's `endsRoute` tests.
5. **Fixed** in 14ba8c59. The sentence is back to its wording on `main`, plus a link to the
   client's endings. The paragraphs are rewrapped.
6. **Fixed** in 14ba8c59, by the fallback: a final failure is an ending again whatever the
   narrowing.
7. **Fixed** in 14ba8c59. The client's `failureOf` reads the code and words. `actions.ts`,
   `action-log.ts`, `LogRow.svelte` and `Record.svelte` all use it.
