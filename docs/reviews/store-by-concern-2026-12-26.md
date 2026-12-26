# Review: the pool store by concern, and core's interfaces state only what is built

**Date**: 2026-12-26
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` on `agent/store-by-concern` (PR #181): `packages/core/src/pool/`, `packages/core/src/types/`, `packages/adapters/store-sqlite/`
**Plan**: `docs/plans/done/store-by-concern.md`
**Spec**: `docs/specs/core.md`

---

## Overall

The refactor does what the plan says. I compared each old function to its new home. Every mapping
function in the old `mapping.ts` and every function in `jobs.ts` turns up unchanged in the new
folders, except for `export` keywords and one `placeholders()` call. Every SQL statement in
`pool-store.ts` lands with the same text, binds its parameters in the same order and makes the
same `modified_at` calls. The transaction handle guards the same 27 reads it guarded before, plus
every write, through one generic `guarded`. `abandonedWork` and `nextDue` still sit on the
reader's connection and stay off the handle. The split `pool-store.test.ts` has 143 tests. That
is the old 144 less the stub test, and every `describe` body is byte-identical to its original.
`pnpm check` is green. Phase 1 leaves nothing in source that refers to a removed type. The
findings are about structure. None of them is a defect.

---

## Bugs

None.

---

## Design

### 1. The shared `sql/` folder depends on a concern

`store-sqlite/src/sql/context.ts:4` imports `JobQueue` from `../jobs/queue`, and the file holds
`Writing` and `PoolWrites`. Those types describe how a transaction is put together, not SQL that
every concern shares. The README calls `sql/` "what every concern shares: paging, frecency and the
conversion of values". As it stands, the shared layer imports from one of the concerns built on top
of it. `Writing` and `PoolWrites` belong beside `transaction.ts`, the code that builds them. Then
`sql/` depends on nothing in the package except `#schema`.

---

## Minor

### 2. `store.ts` still owns the `modified_at` counter

`store-sqlite/src/store.ts:107`. The plan says `store.ts` "opens, migrates, composes and closes,
and nothing else". `modified()` reads and upserts `pool_meta` directly, which makes it the only SQL
left in the composition root. It fits in `database/` next to the identity and the write lock.

### 3. The schema tests import their own folder through its alias

`schema/schema.test.ts:4` (`#schema/rows`) and `schema/baseline.test.ts:12`
(`#schema/migrations`). AGENTS.md says imports within a folder are relative. Lint only checks the
opposite case, so nothing catches this.

### 4. Four near-copies of "read back or throw"

`items/upkeep.ts:41` (`readBack`), `destinations/writes.ts:22`, `templates/writes.ts:22`, and an
inline fourth in `items/writes.ts:59` with its own message. The duplication came over from
`pool-store.ts`, but the split was the obvious time to merge these into one, and `insertItem`
could already call the `readBack` next to it.

### 5. Comments whose claims nothing checks

`items/hydrate.ts:25` says "in four reads however many items there are", which is a count with no
test behind it. `jobs/abandoned.ts:50` says "Run on the reader's connection". `workReads` takes
whichever `Statements` it is handed, and only `store.ts` decides which connection that is. Under
the AGENTS.md rule, either back each claim with a test or a type, or take it out of the comment.

---

## Non-issues

- **`core.md` is not edited.** It already marks purge, log clearing, enrichment and suggestions,
  verify/repair and rebuild as not built. No spec describes the removed stubs or the store's file
  layout, so the spec still describes what exists.
- **`MirrorEntry` goes as well, though the plan's list does not name it.** Only `MirrorReader` used
  it. The reasoning in its doc comment is still in `mirror.md#verify-and-repair`.
- **Statements are built per call rather than hoisted.** `statements()` prepares lazily and caches
  by SQL text, as the old code also relied on, so the move adds no prepares.
- **Relative imports of `../routing/sql` from seven files.** No alias covers `routing/`, and
  AGENTS.md lets a crossing no alias covers stay relative. Whether `STANDS` and `COUNTS_AS_USE`
  deserve an alias is a separate question.
- **The tags' query-plan test lives in `schema/schema.test.ts`.** It was already there before the
  split. It checks that the index serves the query, which is a property of the schema.
- **ADR 0082 still names `store-sqlite/src/migrations.ts`.** An ADR records the state on its date
  and is not rewritten.
