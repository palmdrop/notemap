# Review: The tags in use read from covering indexes

**Date**: 2026-12-22
**Status**: Resolved
**Scope**: `packages/adapters/store-sqlite/src/{migrations,pool-store,index,schema.test,baseline.test}.ts`, `docs/plans/done/audit-2026-12.md`
**Plan**: `docs/plans/done/tag-use-covering-index.md`

---

## Overall

The change does what the plan set out to do. Migration 39 only adds and rebuilds indexes, so it
keeps everything the live pool holds and asks nothing of the operator. Both rankings plan as the
test claims: `SCAN tag USING COVERING INDEX item_tags_name`, then `SEARCH item USING COVERING INDEX
items_tag_use (id=?)`. The tests are not vacuous. Each of the following was reverted on its own and
made at least one test fail: `INDEXED BY`, the widening of `item_tags_name`, and the
`items_tag_use` index. `pnpm check` is green. No importer of `@notemap/store-sqlite` broke. There
are no bugs. The findings are a duplicated plan helper, plus a migration test that will fail as
soon as migration 40 lands.

---

## Bugs

None.

---

## Design

### 1. The new plan test is a near-copy of `planOf`, and the edit to `planOf` is dead

`schema.test.ts:305-316, 337-363`: `planOf` now registers `notemap_fold`, but neither query that
calls it uses `notemap_fold`, so the line and its comment do nothing. The new
`describe("the tags in use")` then copies `planOf` almost line for line, comment included, instead
of calling it. `planOf` is scoped inside `describe("the queue's index")`, so the new block cannot
reach it. That is the "two near-copies become one" rule in AGENTS.md.

Fix: hoist `planOf` to module level, with the `notemap_fold` registration, and have both describes
call it. The new test's exact-step and single-`item`-step checks work just as well on the joined
string, or `planOf` can return the array.

---

## Minor

### 2. The 38→39 migration test hardcodes 39 and will break at migration 40

`baseline.test.ts:142`: `expect(version).toEqual({ user_version: 39 })`. The test opens the pool
with the full store, which migrates it to the latest version. Once a 40th migration exists, this
assertion fails for a reason unrelated to what the test checks. In the same change, the 37 test was
moved to `37 + MIGRATIONS.length` for exactly this reason. The 38→39 test should do the same, or
drop the version check, since the tag read already proves the index exists.

### 3. What the migration test actually guards is not what its name says

`baseline.test.ts:110`: "counting its tags as before". The tag-count assertion passes on `main`
too. With migration 39 and `INDEXED BY` both reverted, only the hardcoded version fails. What the
test really proves is that a migrated pool has the index the pinned query names. With
`items_tag_use` removed and `INDEXED BY` kept, `tagsInUse` throws `no such index`. That is worth
guarding, but the name should say so, e.g. "takes one at 38 to the latest, and the tags in use read
from it".

### 4. "two columns" in the `TAG_USE` comment holds only for frecency

`pool-store.ts:228-229`: the by-name ranking reads only `processed` from `items`. Frecency reads
`processed` and `revision_of`. Either "for a column or two" or dropping the count would be
accurate.

### 5. The rxjs item was deferred in this commit

`audit-2026-12.md:228`: the rxjs line went from `[ ]` to `[-]`, "deferred … not worth it yet, and
may never be". That is a scope decision outside this plan. If the developer made it, fine. If not,
it should go to them rather than ride along in a perf commit.

---

## Non-issues

- **`INDEXED BY` as a hazard.** If the index is missing, the statement fails when it is prepared.
  Preparation is lazy (`plumbing/sqlite/src/statements.ts`), so the cost would be a `GET /v1/tags`
  error at runtime, not a daemon that won't start. The only things that could remove the index are
  a future migration dropping or renaming it, or a table rebuild of `items` that forgets to
  recreate it. Both the plan test and the migration test catch that (checked by reverting). Pinning
  is the right call over `ANALYZE`, which would move every plan.
- **The widened `item_tags_name` and the tag filter.** `carrying()` still seeks
  `sqlite_autoindex_item_tags_1 (item_id=? AND name=?)` as a covering index, and its plan is
  unchanged. No other query reads `item_tags` by name.
- **`items_tag_use` duplicating the `id` key.** Each item write now updates one more index, and
  routing, archiving or revising also updates it through `processed` and `revision_of`. The cost is
  one small B-tree entry per item, against a read the client makes after every tag drain. Lookups
  by id still use `sqlite_autoindex_items_1`. Where another join is satisfied by
  `(id, processed, revision_of)`, the new index can only help it.
- **The frecency subquery's `carried` read is not covering.** It seeks the primary key and reads
  the row for `added_at`. It only matches when `item.revision_of` is non-null, so it runs once per
  tag on a revision, not once per tag.
- **The barrel narrowed from `export *`.** The only importers, `apps/daemon/src/ports.ts` and
  `tests/integration/src/fixture.ts`, use `createSqlitePoolStore`, and the package's `exports`
  exposes only `.`. The narrowing keeps the test-only `TAGS_BY_*` exports out of the public surface.
- **The migration and the live pool (ADR 81).** It only creates, drops and recreates indexes. No
  row or column changes, and the upgrade needs no operator action, so the PR title needs no flag.
- **Docs.** No spec, ADR or `CONTEXT.md` describes indexes or query plans. `core.md`'s description
  of the tags in use (counts, order) is unchanged in behaviour. The baseline's comment on
  `item_tags_name` predates this migration, as migration 38 already notes for its own index. The
  plan lists no spec.
- **Bookkeeping.** The plan is Done, closed and in `done/`. The audit's Phase 7 line is ticked and
  links to it, and the rxjs item uses the `[-]` convention seen in `installable-shell.md`, pointing
  at an entry that exists in `docs/todo.md`.

---

## Resolution

Resolved 2026-12-22, on the same branch.

1. Fixed. `planOf` is at module level, returns the plan's steps, and both describes call it.
2. Fixed. The version is `37 + MIGRATIONS.length`.
3. Fixed. The test is named for what it guards, and also checks both indexes' columns, so a
   migration that left `item_tags_name` narrow now fails it.
4. Fixed. The comment names no count.
5. Won't fix. The developer deferred the rxjs item.
