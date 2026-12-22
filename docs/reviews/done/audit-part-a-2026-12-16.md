# Review: Audit follow-ups, part A (#162)

**Date**: 2026-12-16
**Status**: Resolved
**Scope**: `git diff origin/main...HEAD` (PR #162, branch `agent/audit-2026-12`, 7ae7643c and d4c95adf)
**Plan**: `docs/plans/done/audit-2026-12.md` (the ticks marked #162)
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/mirror.md`

---

## Overall

Most of it holds up. The `COUNTS_AS_USE` simplification is sound: every path that sets
`abandoned_at` on a delivery job removes the record in the same transaction. That covers
`complete` → `concluded` and `claim` → `abandonUnknown`, and has since the delivery job was
introduced (69cba6f2, before the jobs lookup arrived in #40). Cancelling removes the record as
well, the mirror never carries a `pending` record (`readState` refuses one), no migration writes
`abandoned_at`, and integration tests pin the removal (`tests/integration/src/delivery.test.ts`:157, 286, 420). The live pool cannot hold the
state the dropped branch guarded against, so no counts change.

The observer, shutdown, statement cache, counts and mirror changes are correct, and their new
tests fail with the fix reverted. `pnpm check` is green. The relay deadlines are where the problem is. A transfer
deadline that lapses mid-upload is reported as the *pool* being unreachable, which ends the
whole poll. It is a total deadline, not an idle one, so a large enough attachment fails the same
way on every poll, and the relay never gets past it.

---

## Bugs

### 1. A transfer that outlasts its deadline ends every poll, blamed on the pool

`packages/relay/src/assets.ts:39`, `packages/relay/src/pool/pool.ts:121`,
`packages/relay/src/deadline.ts:5`. `place` opens the upstream bytes (arena/memos `open`, with
a `TRANSFER_DEADLINE_MS` signal) and streams them as the upload body. The download's deadline
starts first, so it always lapses first. Its abort errors the request body stream, and Node's
fetch then rejects the upload with `TypeError: fetch failed` (cause `TimeoutError`). I checked
this against a local server on Node 26. `request()` wraps everything that isn't `AbortError` as
`PoolUnreachable`:

```
attachment > ~5 min to move → upstream body aborts (TimeoutError)
  → upload fetch rejects TypeError "fetch failed"
  → PoolUnreachable → notThisItem() true
  → arena: whole run ends ("the relay stopped"/poll failed), later channels unread
  → memos: scan ends
  → next poll reaches the same block/memo first → same failure, forever
```

The daemon accepts uploads up to 256 MB (`DEFAULT_MAX_UPLOAD_BYTES`). Moving that in 300 s
takes about 0.85 MB/s end to end, which a home uplink to a remote daemon often does not have.
Before this PR such a file finished eventually. Now it wedges the relay permanently, and the log
says the pool could not be reached. The comment on `REQUEST_DEADLINE_MS` ("said nothing for
this long") describes an idle deadline, but `AbortSignal.timeout` is a total deadline.

Fix: make the transfer deadline an inactivity deadline, reset on each chunk (wrap the body
stream with a `TransformStream` that re-arms a timer). Then keep an upstream body failure from
being classified as the pool's: in `request()`, rethrow as-is when `cause.cause` is the upstream
stream's error, or tag the body's errors in `place` so they stay item failures. Add a run-loop
test where an attachment's body errors mid-upload and the scan carries on.

---

## Design

### 2. A pool that stalls after its headers is an item failure, not an unreachable pool

`packages/relay/src/pool/pool.ts:152,183,202,239`. The deadline signal also governs the body,
but the `response.json()` reads sit outside `request()`'s `try`, so a lapse there escapes as a
raw `TimeoutError` (checked: `TimeoutError The operation was aborted due to timeout`).
`notThisItem` reads that as this item's failure, so a pool that answers headers and then stalls
costs 30 s per remaining item with a `warn` each, the "thousand copies of one line" that
`run.ts` exists to prevent. Unlikely against the daemon (Hono writes small JSON bodies in one
go), but it is the same classification seam as #1.

Fix: read the body inside the guarded section (e.g. a `requestJson` helper that wraps both the
fetch and the `json()` in the same `PoolUnreachable` translation).

---

## Minor

### 3. The new `Operation` comment overclaims

`packages/client/src/outbox/operations.ts:11`. "The whole mutation vocabulary a shell can queue
for the pool." `accept-suggestion` and `reject-suggestion` are in the union with no encoder,
and `kinds/deferred.ts` says the outbox refuses them. The old comment was wrong about *which*
kinds; the new one says none are missing.

Fix: "The whole mutation vocabulary. `accept-suggestion` and `reject-suggestion` have no route
yet, and the outbox refuses them." Or drop the sentence.

### 4. `PREPARED_CAP`'s comment claims something LRU does not keep

`packages/plumbing/sqlite/src/statements.ts:20`. "More than every fixed statement a store
prepares, so those stay prepared." Under LRU, a fixed statement that is rarely used (a
migration-time or footprint query, say) is evicted by enough distinct `IN`-list or search texts
since its last use. The cap only bounds memory. Nothing counts the fixed statements either
(~82 `.query` sites in store-sqlite today), so the claim has no test or type behind it, which
AGENTS.md asks of a count claim.

Fix: "the cap bounds the texts an `IN` list or a search's terms vary; past it, the least
recently used goes", without the "stay prepared" promise.

### 5. daemon-logging review's Status is still `Open`

`docs/reviews/daemon-logging-2026-09-21.md:4`. The Resolution now says "Partly addressed", but
the header still reads `Open`. The template asks for `Partially addressed`, and for numbered
Resolution entries mirroring the findings (`2. **Fixed.** …`), not a `**Bug 2**` bullet.

Fix: flip Status to `Partially addressed`, and renumber the entry as `2.`.

### 6. The relay READMEs do not mention the deadlines

`apps/relay-arena/README.md` ("What it says"), `apps/relay-memos/README.md`. The deadlines can
be seen from outside: a read is given up after 30 s, and an attachment after 5 minutes. The
READMEs list which failure ends a block, a channel, or the poll, and a timeout belongs in that
list (an upstream read timeout ends the channel in arena and the scan in memos; see #1 for
transfers). These READMEs are hand-written, so this is a suggested addition, not an edit to make.

### 7. `COUNTS_AS_USE` is now an alias of `STANDS`

`packages/adapters/store-sqlite/src/pool-store.ts:161`. It is kept as a named concept, which
reads fine. The comment's claim that "a delivery given up on takes its record with it" is
backed by the integration tests named above, not by anything in store-sqlite. That holds,
because core owns the invariant. Noting it so nobody re-adds a store test that builds the
impossible state by hand, which is what the three deleted tests did.

---

## Non-issues

- **`COUNTS_AS_USE` dropping the `jobs` lookup**: no path leaves a standing record beside an
  abandoned delivery job. `concluded` and `abandonUnknown` remove the record in the
  abandoning transaction, `cancelDelivery` removes it, the mirror cannot carry `pending`
  (`codec.ts` `readState`), rebuild therefore cannot restore one, `superseded` only deletes
  mirror jobs, and no migration touches `abandoned_at`. Removal predates the lookup
  (69cba6f2 < 785d7f8e), so the live pool has no such rows.
- **The three deleted store tests**: each built an abandoned job beside a standing record
  directly through the store, a state core cannot produce.
- **`AbortSignal.any` with the relay's long-lived shutdown signal**: the dependent-signal leak was
  fixed long before Node 26, which the repo pins.
- **A caller's abort through `deadline()`**: `AbortSignal.any` takes the caller's reason, so a
  shutdown is still `AbortError` and still passes through `request()` as itself. The arena loop's
  `signal?.aborted` check still holds.
- **Arena's rate-limit wait outside the deadline**: `pace.wait` runs before the request's
  deadline is made, so a long reset wait is not counted as a hung request.
- **`capture`/`edit` timing out after the pool committed**: the next poll is answered
  `already-captured` / the same revision on the derived identity, so a retry is idempotent.
- **A second signal no longer forcing anything**: it never did (the old handler ran `close()`
  again); a hung `stop()` needs a third party either way.
- **`/v1/counts?since=` refusing a date-time with no offset**: a `/v1` change, but the only
  client (`client/src/counts/counts.ts` `midnight`) sends `toISOString()`, so nothing breaks.
- **`unserialisable` from the rendering's frontmatter leaving the record written and no
  rendering**: same shape as `renderer-threw`, by the same "material before presentation"
  order.
- **Dropping the static-file-miss cache**: the plan's reason (an unauthenticated side could fill
  the map) stands.
- **Tests failing with the fix reverted**: checked by reading for each. The observer's first two
  fail on the old `observing`, the shutdown tests on removing either guard, the LRU tests on
  removing the cap or the refresh, the counts cases on `Date.parse` ("a bare number" alone
  passes, as the plan notes), the mirror tests on the plain `TypeError`, and the relay ones never
  see a `AbortSignal.timeout` call.

---

## Resolution

Addressed on the branch, 2026-12-16:

1. **Bug 1.** A transfer no longer has a deadline as a whole. `idleDeadline`
   (`packages/relay/src/deadline.ts`) gives up only when no bytes have moved for `TRANSFER_IDLE_MS`
   (60s), on the download in both relays and on the upload. An attachment upstream stops giving
   partway is tagged `AttachmentUnreadable` in `place`, and found through the upload's `cause`
   chain, so it fails the item and the scan carries on. Tests: a slow file in each relay and a slow
   upload complete, a stalled upload is unreachable, and a breaking attachment is the item's.
2. **Design 2.** Every answer's body is read through `answerOf`, which translates a failure the
   way a failed request is translated: `PoolUnreachable`, with the caller's abort left as itself.
   Test: a body that stalls after its status.
3. **Minor 3.** The comment says "routed or not".
4. **Minor 4.** The comment says the cap bounds what is held, and no longer promises which
   statements stay.
5. **Minor 5.** The daemon-logging review is `Partially addressed`, its entry numbered `2.`.
6. **Minor 6.** Both relay READMEs say what is given up on, after how long, and what that ends.
7. **Minor 7.** No change, as the finding says.
