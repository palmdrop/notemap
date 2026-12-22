# Review: PR #165: refused read-back, the queue's `processed` index

**Date**: 2026-12-16
**Status**: Resolved
**Scope**: `git diff main...agent/audit-2026-12`: `packages/client/src/outbox/outbox.ts`, `packages/adapters/store-sqlite/src/{migrations,pool-store,rows}.ts` and their tests, ADR 21, `docs/specs/{client,core,mirror}.md`
**Plan**: `docs/plans/done/audit-2026-12.md`
**Spec**: `docs/specs/client.md`, `docs/specs/core.md`, `docs/specs/mirror.md`

---

## Overall

Both changes do what the plan items ask, and `pnpm check` is green. Migration 38 is sound on a
live pool: the column, the backfill and `reprocess` agree, every write path that can change the
state calls `reprocess`, and a fresh pool and an upgraded one end with the same schema. Both client
tests fail with the fix reverted. The most important finding is that the client fix covers only one
of the two places another process's refusal is discovered. A drain that loses the lease to a
refusal still keeps the refused entry drawn, which is the bug #20 describes (#1, confirmed with a
probe test). Second: nothing tests that the store's queue actually reads the new column. Reverting
`QUEUED` to the three-table predicate leaves all 255 store tests green (#2).

---

## Bugs

### 1. A lease lost to a refusal holds the entry refused and never reads it back

`packages/client/src/outbox/outbox.ts:443-453`. The fix lives in `fromStore`. `send` has its
own way of discovering another process's word: the lease fails, the store is read, and the entry
is held as the store has it. When the store has it `refused`, nothing is read back. The next
`fromStore` then sees `entry.state === "refused"` and skips it, so it is never read back at all.

```
B holds X pending (restored), drawn here → lease lapses → B's drain: fromStore sees X `sending`, lapsed
→ hands X over → A answers, records X refused → B's leaseOperation fails (refused is not attemptable)
→ readOutbox finds X refused → restored.add; hold(theirs) → no readBackOf
→ next fromStore: entry.state already "refused" → skipped → what X drew stays drawn
```

Confirmed with a throwaway test in `outbox.test.ts`. It gates the second process's
`leaseOperation` and lets the first answer `Refused` before the gate opens. The second outbox ends
holding `["refused"]` with `reread` empty. The window is narrow: two processes over one store, and
a lapsed lease. But it is the same bug class as #20, and `client.md` says the read-back covers "gone
when its lease is asked for" without saying what happens to a refused one.

Fix: in the lease-lost branch, when `theirs.state === "refused"` and the entry held here was not,
read it back as `fromStore` does: drop the drawing, then `readBackOf([entry])`. Add the gated test.

---

## Design

### 2. No test checks that the queue reads the column, so reverting the perf change passes everything

`packages/adapters/store-sqlite/src/schema.test.ts:94-112`. The plan test runs `EXPLAIN QUERY
PLAN` over a query written by hand. It does not check the statement `byKey` builds, which has the
keyset clause and the filters, and it does not check `queueCount`. I replaced `QUEUED` in
`pool-store.ts:227` with the old `archived_at IS NULL AND NOT REVISED AND NOT ROUTED`, and all 255
store tests still passed. The baseline test's queue assertion passes either way too, because the
two predicates give the same rows. The test proves the index can be used. It does not prove the
store uses it. That breaks the rule that a test must fail with its fix reverted. The test also sits
under `describe("the row types and the migrations agree")`, which is not what it checks.

Run the plan over the SQL the store actually prepares for a queue page, with and without a
position, and for `queueCount`. For example, export the clause builder or capture the prepared
statement text through the `statements` wrapper.

### 3. Column/rule agreement depends on a hand-picked list of writes

`packages/adapters/store-sqlite/src/pool-store.test.ts:2655-2736`, and the ADR 21 amendment's
"held off by a test that compares the column with the rule after each write that can change it".
The test runs the writes that exist today in one fixed sequence. A write path added later that
forgets `reprocess` passes it untouched. Purge is the obvious one. It is not built, and deleting a
revision has to reprocess its `revision_of`, because that foreign key does not cascade. The same
goes for any bulk insert a rebuild might grow. ADR 21 feared exactly this drift, and the test
guards against it only for code already written.

Make the check structural. Run the `DERIVED` disagreement query in an `afterEach` over the store's
test fixture (`pool()` in `pool-store.test.ts`, and `tests/integration/fixture.ts`), so every
store test's writes are checked. Or phrase the ADR's claim no more strongly than the test backs.

### 4. "A current pool opens without writing" lost its test

`packages/adapters/store-sqlite/src/baseline.test.ts:43`. The byte-for-byte test (open a pool
already at the latest version, hash before and after) was replaced by the 37→38 upgrade test
rather than retargeted. Its "words left unfolded, which any backfill run on opening would fill in"
guarded against store-level writes on open, and `migrate.test.ts`'s "runs nothing at the
baseline's version" does not cover those. Keep both: the upgrade test as written, and the
unchanged-file test against a pool already at 38 (open, close, hash, open, close, compare).

---

## Minor

### 5. ADR 21's amendment calls the processed rule "the seal"

`docs/adr/0021-an-item-is-editable-until-it-is-processed.md:157`. "The seal is still derived:
archived, holding a routing record that stands, or holding a revision". That is **processed**, not
**sealed**. Since ADR 53, an item whose only routing is untried reservations is processed and not
sealed (CONTEXT.md, **Sealed**). The column is `processed`. Say processed. "A stored seal" two
paragraphs down has the same problem.

### 6. core.md's rewritten bullet drops "that stands"

`docs/specs/core.md:477`. "holding at least one routing record". A withdrawn record does not
process an item, and the ADR amendment says so. The old text had the same gap, but this bullet was
rewritten in this PR. Also, "Nothing records an item as processed", sitting right before "a store
may hold the result", reads as a contradiction. What is meant is that nothing *decides* it apart
from those facts.

### 7. client.md overstates what the read-back undoes

`docs/specs/client.md:786-788`. "what it drew here is no longer drawn". `readBack` keeps the held
copy while any other operation on the item is undrained (`answerStands`, `read-back.ts:18`), so the
refused drawing stays until that operation settles. Its landing or read-back fixes it then, so the
copy does get corrected, just not right away. The paragraph also still calls these "a drain's
departures", but a refused entry does not depart.

### 8. `drawings.delete` in the refused branch is untested

`packages/client/src/outbox/outbox.ts:207`. Removing the line leaves all 611 client tests green.
Nothing reads a refused entry's drawing: `redrawn` and `recall` skip refused entries, and `dismiss`
deletes the drawing anyway. So the line is housekeeping. Fine to keep, but nothing covers it.

### 9. Baseline comments now describe indexes as they were before 38

`packages/adapters/store-sqlite/src/migrations.ts:66-69, 79-81, 323-324`. "the two halves cover
the table once between them" no longer holds: an item routed but not archived is in neither
partial index. "The queue's revision anti-join" and "The queue's routing anti-join" now serve
`reprocess` and the routing reads, not the queue. The baseline is not to be edited, so migration
38's comment is the place to say what replaced them, for whoever reads the baseline to learn the
indexes.

### 10. A source-filtered queue still skips the new index

`pool-store.ts:279` (`capturedThrough`). With a source filter, the planner picks
`items_source_identity` and a temp B-tree for the order. That reads every item from the source,
processed ones included, so for the main source the audit item's cost is still there. This
predates the PR (the old plan made the same choice). The store never runs `ANALYZE`. Worth noting
in the plan item rather than counting the walk as fully gone.

---

## Non-issues

- **`routed` / `archived` / `revised` feed states don't read the column**: the column holds the union, so it cannot tell the three apart.
- **`resolveRoutingRecord` doesn't reprocess**: going from pending to delivered leaves the record standing, and it does not touch `at`, so neither `processed` nor `processed_at` moves.
- **Every write that can change the state reprocesses**: `insertItem` (the item, and its `revisionOf`), `setArchiveState`, `insertRoutingRecord`, `removeRoutingRecord` (which abandonment in `core/pool/work.ts:247` goes through), and `setRoutingRecordWithdrawn`. `jobs.ts` touches no routing records. Nothing deletes items yet, so `ON DELETE CASCADE` never fires.
- **Migration SQL**: `ADD COLUMN … NOT NULL DEFAULT 0 CHECK (…)` is valid on a STRICT table. `migrate.apply` wraps it in `BEGIN IMMEDIATE … COMMIT` with the `user_version` bump, so the `DROP`/`CREATE INDEX` is atomic with it. The backfill's clauses match `reprocess`'s (`STANDS` is `withdrawn_at IS NULL`). A new pool runs baseline then 38, the same path as an upgrade, so the two cannot diverge. Checked in a probe: the unfiltered, keyset and tag- or word-filtered queue pages use `items_queue`, and the count is a covering scan of it.
- **The rule written three times** (migration, `reprocess`, the test's `DERIVED`): the migration is frozen, and the test copy is the oracle.
- **No operator action at upgrade**: the migration runs on its own and keeps every row.
- **An entry first read from the store already refused is not read back**: it was never drawn here, because `waiting` excludes refused entries.
- **Repeat drains don't re-read**: guarded by `entry.state !== "refused"`. The outbox test fails with the guard removed.
- **ADR 21 amended in place rather than superseded**: the appended section erases nothing, and ADR 56 was amended the same way in this audit.
- **`[-]` in the plan**: a marker `_template.md` uses.

---

## Resolution

Resolved 2026-12-16 on the same branch.

1. **Fixed.** `send`'s lease-lost branch takes back a refusal the store reports: by the undo where
   this process drew the entry, and otherwise by reading its items, through one `takeBack` the
   refused-here path now shares. Two tests in `outbox.test.ts`, the gated one this review describes
   and one where this process's own entry was taken up and refused by the other. Both fail with the
   fix reverted.
2. **Fixed.** `pool-store.test.ts` marks an unrouted item processed by hand and expects the queue
   and its count to leave it out; it fails with the three-table `QUEUED` put back. The plan tests
   moved to a `describe` of their own, and the count's plan is checked too.
3. **Fixed.** The store fixture's cleanup compares `processed` with the rule after every test that
   uses it, across the nine store test files. The three schema tests that write rows themselves say
   so. Dropping `reprocess` from `setArchiveState` fails nine tests. The ADR 21 amendment says what
   the check covers. `tests/integration` is not covered: it would need the rule exported from the
   package for tests alone.
4. **Fixed.** The byte-for-byte test is back, against a pool already at the latest version. It
   fails where opening runs a write of its own.
5. **Fixed.** The amendment says processed, and that the seal, narrower since ADR 53, is not stored.
6. **Fixed.** "a routing record that stands"; "Nothing else decides it, and no operation sets it".
7. **Fixed.** `client.md` says a refusal found elsewhere is taken back by the undo or a read, that a
   read-back waits on another operation still to send, and no longer calls a refused entry a
   departure.
8. **Fixed.** The line is gone.
9. **Fixed.** Migration 38's comment says which of the baseline's index comments no longer hold.
10. **Deferred.** In `docs/todo.md`, with the index that would cover it.
