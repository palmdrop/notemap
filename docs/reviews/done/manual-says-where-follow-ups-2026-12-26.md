# Review: Manual says where, the follow-up decisions

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff 9c85ffa9..4ac5d81e` (PR #188): `packages/core/src/pool/routing/records.ts`,
`packages/core/src/types/api/`, `apps/daemon/src/`, `packages/client/src/errors.ts`,
`apps/ui/src/lib/batch/`, `apps/ui/src/lib/routing/manual.ts`,
`apps/ui/src/components/batch/BatchManual.svelte`, `apps/ui/src/components/status/StatusLine.svelte`
**Plan**: `docs/plans/done/manual-says-where.md`
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/shell/actions.md`,
`docs/specs/shell/routing.md`

---

## Overall

All five decisions are built, and each has a test that would fail without it. `pnpm check` is
green. The refusal now sits in `marking`, so the single mark and the batch go through one check in
one transaction. That is simpler than the earlier version, where only `markInBatch` checked. One
spec defect: `http-v1.md`'s acceptance criteria still say a second mark is accepted, which the code
now refuses. The rest is small: the fold-alike collapse is done in the shell when the store could
do it with better ranks, a third copy of the "is this item marked" predicate, and a stale cache
after a cross-device `already-marked`.

---

## Bugs

### 1. `http-v1.md`'s acceptance criteria still say a second mark is accepted

`docs/specs/http-v1.md:2291` says "Marking an item processed … doing it twice answers two records
and refuses neither." The Behavior section (`:980`), the error table (`:2021`), the route's
description and the integration test (`tests/integration/src/queue.test.ts:209`) all say `409
already-marked` now. The acceptance criterion is what someone checks the code against, and as
written the code fails it.

```
spec acceptance: second mark → 200, two records
code:            second mark → 409 already-marked, one record
```

Fix: rewrite the criterion to say a second mark is `409 already-marked` and appends nothing.

---

## Design

### 2. The fold-alike collapse belongs in `markWords`, not in the picker

`apps/ui/src/lib/routing/manual.ts:39` drops later spellings that fold to an earlier one. The
store groups by exact spelling (`packages/adapters/store-sqlite/src/routing/remembered.ts:47`,
`GROUP BY value`), ranks each spelling on its own decayed uses, and stops at
`REMEMBERED_LIMIT` (50) spellings. That has two effects:

- The survivor's rank counts only its own uses. With `a` ×2, `x` ×3 and `A` ×2, `x` is offered
  first, though the person has given `a` four times.
- Variants count toward the 50, so a pool with many case variants offers fewer distinct places
  than the limit suggests, and `truncated` is set earlier than it should be.

`notemap_fold` is already registered in SQLite and already used in that query's `ORDER BY`.
Grouping by `notemap_fold(value)` and answering the most-used spelling per group would give each
place its combined rank and its own slot. `core.md:508` would change from "two spellings are two
entries" to match. The shell-side filter would then do nothing, and could go. Worth deciding
before the list gets long. The present version does what the spec says ("offered once, as the
most used spelling"); the spec just promises less than the user would expect.

---

## Minor

### 3. A third copy of "this item holds a Manual mark"

`apps/ui/src/lib/batch/batching.ts:17` adds
`item.routing?.to.some((to) => to.kind === "user")`. The same predicate is `marked()` in
`apps/ui/src/lib/routing/processing.ts:27` (module-private) and is inlined again in
`apps/ui/src/components/item/ItemBar.svelte:47`. `refusalFor` uses it to disable a row's Manual,
and `leftManual` uses it to count the rows a batch will skip. Those two have to agree. Exporting
`marked` and using it in both new places keeps them from drifting.

### 4. A cross-device `already-marked` leaves the cache stale

`packages/client/src/routing/routing.ts:56`: on any refusal, `markProcessed` throws before
`deps.processed`, and nothing re-reads the item. Mark an item on one device, then press `m` on a
second device whose cache predates the mark. The second device shows "that item is already marked
Manual; amend the mark instead", but its row still offers Manual and shows no mark to amend, until
something else re-reads the item. Re-reading the item (`deps.rerouted(item)`) on `already-marked`
would show the mark the message points to.

### 5. A batch Manual sheet where every row is already Manual still offers Mark

`apps/ui/src/components/batch/BatchManual.svelte:134`: with every selected row already Manual,
the sheet says "2 already manual, left as they are" and **Mark** still sends a batch in which every
item is skipped. That is harmless, but the sheet knows the press will do nothing. Disable **Mark**
or keep it, and say which in `actions.md`.

### 6. `core.md` gives the single-mark refusal only in the batch section

`docs/specs/core.md:448` says `markProcessed` refuses `already-marked`, but in the bullet about a
batch's `manual` outcome. The bullet that describes a Manual mark and its refusals (`:498`, with
`unknown-destination` and `destination-retired`) doesn't mention it. A reader looking up what a
single mark refuses starts at `:498`.

### 7. Doc comments

- `packages/core/src/types/api/refusal.ts:318` sits on the whole `RoutingRefusal` union, but it is
  about one member.
- `undoingDiscards`'s comment (`apps/ui/src/lib/batch/undoing.ts:8`) restates the function name.
- `leftManual`'s comment (`batching.ts:14`) says where its caller draws the result, which is a
  claim about a caller.

`AGENTS.md` would drop the last two.

---

## Non-issues

- **Renaming `marked` to `manual` with no migration.** The batch mark first appears in this PR, and
  `main` has no `outcome: "marked"`, so no client store or outbox holds one.
- **The `already-marked` check runs before `namedRefusal`.** An already-marked item that names a
  retired destination answers `already-marked`, and in a batch it answers `skipped`, as before.
  The item is already marked either way.
- **Items already holding two marks in the live pool.** Nothing rewrites them. Each record can
  still be amended or cancelled, and the mirror rebuild writes records through the store, not
  through `markProcessed`.
- **A cancelled mark doesn't block the next one.** `cancelDelivery` removes the record, and a
  `user` record can't be withdrawn (`marked-by-hand`), so the check never sees a mark that was
  taken back.
- **The seed's mark is now really idempotent.** A re-run used to add a second record. It now gets
  `409`, which `unlessDone` (`tests/seed/src/seed.ts:151`) treats as already done.
- **The batch Discard undo has no `settles` key.** Undiscarding one of its rows some other way
  leaves the offer up, and taking it then skips that row. No notice says it was refused.

## Resolution

The commits reviewed were rebased onto `main` after #185 landed, so their shas changed. The fixes
are in 98a65ba7.

1. Fixed. The acceptance criterion says a second mark is `409 already-marked` and appends nothing.
2. Fixed. `markWords` groups by `notemap_fold` and answers each group as the spelling most marks
   used, with every spelling's uses and the latest one. The picker's own fold is gone. `core.md`,
   `http-v1.md`, `shell/routing.md` and the route's description say so.
3. Fixed. `marked` in `processing.ts` is exported, and the batch count and `ItemBar` use it.
4. Fixed. An `already-marked` refusal reads the item again before it is thrown.
5. Fixed. **Mark** is disabled, and the sheet sends nothing, where every selected row already
   holds a mark. `actions.md` says so.
6. Fixed. `core.md` lists `already-marked` with a Manual mark's other refusals.
7. Fixed. The `RoutingRefusal` comment moved onto its member, and the other two comments are gone.
