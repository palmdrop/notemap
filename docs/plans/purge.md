# Purge

**Date**: 2026-12-06
**Status**: Draft (decisions below are open; do not start until they are settled)
**Spec**: `docs/specs/core.md`, `docs/specs/mirror.md`, `docs/specs/http-v1.md`, `docs/specs/sync.md`, `docs/specs/client.md`, `docs/specs/shell.md`
**Closed**:

---

## Goal

`items.purge(id)` removes one item, its tags, routing records, outstanding jobs, mirror files and
any asset no other item references. It leaves a tombstone `(id, purgedAt)` and appends `purged`.
A daemon route exposes it, a client that held the item drops it from every surface, and a purged
item cannot come back through a replayed capture.

Decisions: [ADR 4](../adr/0004-purge-leaves-a-minimal-tombstone.md); `core.md` § Archive and purge;
`mirror.md` § Purge.

---

## Settled (by the docs, not by this plan)

- Purge takes one item. A revision made from it stays, and its `revisionOf` points at the tombstone.
- Core neither warns nor refuses an entangled item. The confirm step is the shell's.
- Outstanding jobs are deleted by `subject_item`, not `subject_id`, so delivery jobs go too.
- `mirror-remove` is enqueued with the bare id in the same transaction.
- An asset is released when no remaining item references it. Blobs are left to the reclaim.
- The action log is not cleared. `actions.clear` is out of scope.
- A delivery that lands after the purge appends `routed`, writes no record and refuses as purged.

---

## Open decisions

Each one changes the tasks below. Settle them before Phase 1.

1. **Relayed items come back.** A tombstone holds no source identity. The arena relay re-reads
   every page once a day (`apps/relay-arena/src/main.ts:17`), and capture dedups by source identity
   against `items`. So a purged relayed item is recaptured within a day. Options:
   - a hashed `(source, sourceItemId)` on the tombstone, which capture checks. That leaves more
     residue than ADR 4 allows and needs a new ADR that amends it;
   - accept it, and have the shell say that a relayed item must be deleted upstream too.
2. **Purging a revision un-processes its original.** "Processed" is derived, and one of its
   conditions is "unrevised". Purging R puts the item it was revised from back on the queue, and
   that item's `processed_at` has to be recomputed. Accept or prevent?
3. **The rest of a revision line keeps the content.** Purging the newest revision leaves
   near-identical content in the earlier ones. Should the shell offer to purge the whole line, as a
   batch of single purges? Or only show that the earlier revisions remain?
4. **Tombstone retention.** No sync wire reads tombstones yet. Defer the retention sweep, or build
   it now with a configured window, like the asset sweep's grace?
5. **HTTP shape.** `DELETE /v1/items/:id` or `POST /v1/items/:id/purge`. The answer is
   presumably the tombstone either way.
6. **The word in the UI.** `CONTEXT.md` says purge "will want a word of its own" there, and
   "delete" is on its avoid list.
7. **Scope.** Should the shell (Phase 6) be its own plan? Recommended: yes. Phases 1–5 stand
   without it.

---

## Tasks

- [ ] Create branch `agent/purge`

### Phase 1 — Schema that allows a purge

Depends on: decisions 1 and 4.

`items.revision_of` and `items.continues` reference `items (id)` with no `ON DELETE`, and
`foreign_keys` is on (`pool-store.ts:393`). Purging any item that was revised or continued fails.
Removing the references means rebuilding `items`, which `item_tags`, `item_assets` and
`routing_records` reference. `migrate()` wraps each migration in `BEGIN IMMEDIATE`, and
`PRAGMA foreign_keys` cannot be changed inside a transaction.

- [ ] `packages/plumbing/sqlite` `migrate`: a migration can ask to run with foreign keys off,
      followed by `PRAGMA foreign_key_check`, which fails the migration on any violation
- [ ] Migration: rebuild `items` without the FKs on `revision_of` and `continues`, keeping every
      column, index and partial unique index
- [ ] Migration: a `tombstones` table holding `(item_id PRIMARY KEY, purged_at)`, plus the hashed
      source identity if decision 1 says so
- [ ] Fix the stale comment on the `root_id` migration ("purge takes a whole chain")
- [ ] Tests: the migration over a populated pool keeps every row and reference; a deliberate
      violation fails `foreign_key_check`
- [ ] Verify: `pnpm --filter @notemap/store-sqlite test`, `pnpm -r typecheck`
- [ ] `git commit`

### Phase 2 — `items.purge` in core and the store

Depends on: Phase 1; decision 2.

- [ ] `ItemsApi.purge` answers one `Tombstone` rather than `readonly Tombstone[]`, a leftover from
      chain purge. `core.md` changes with it
- [ ] Store transaction op: delete the item, delete jobs by `subject_item`, release the assets that
      drop to zero, insert the tombstone. `item_tags`, `item_assets` and `routing_records` cascade
- [ ] If decision 2 accepts it, recompute `processed_at` for the item the purged one was revised
      from. Bump `modified_at` on every item whose derived state changed (`revisedInto`)
- [ ] `enqueueMirrorRemove` for the item. Append `purged` by the purging agent
- [ ] `PoolReads.tombstone` built. Every `SubjectRefusal` site answers `item-purged` with `at`
      where a tombstone exists, instead of `no-such-item`
- [ ] A purged id passed as `revisionOf` still reads, with no FK and nothing dangling
- [ ] Tests:
      - each piece removed;
      - a shared asset survives and a sole one is released;
      - a revision survives, still pointing at the purged id;
      - a pending delivery job is deleted;
      - a leased delivery landing afterwards appends `routed` and writes no record;
      - the mirror job is enqueued, and after a run the files are gone;
      - purging twice answers `item-purged`
- [ ] Verify: `pnpm -r --no-sort --silent test`, `pnpm -r typecheck`, `pnpm lint`;
      `pnpm --filter @notemap/core mutation` over the purge module
- [ ] `git commit`

### Phase 3 — Nothing resurrects

Depends on: Phase 2; decision 1.

- [ ] Capture with an `id` that has a tombstone is refused `item-purged`. It is not recaptured, and
      it is not absorbed as `already-captured`
- [ ] Per decision 1: either capture checks the hashed source identity against tombstones and
      refuses, or the relay case is written into `core.md` as accepted
- [ ] An edit, tag or archive of a purged id refuses `item-purged` (already covered by Phase 2;
      assert it here)
- [ ] Tests: a replayed capture after a purge; the relay re-read after a purge, under whichever
      behaviour decision 1 picks
- [ ] Verify: as Phase 2
- [ ] `git commit`

### Phase 4 — Daemon route

Depends on: Phase 2; decision 5.

- [ ] Route per decision 5, answering the tombstone; `item-purged` and `no-such-item` at `404`
- [ ] Remove the "purge is not built" line from `apps/daemon/src/errors/refusals.ts`. Update
      `http-v1.md`'s refusal table and its "Still stub" paragraph
- [ ] `todo.md:231`: `GET /v1/items/:id/routing` reads the item and then its records in two reads.
      Make it one core read, or state the window as accepted
- [ ] Regenerate `packages/client/src/api/generated.d.ts`
- [ ] Tests: daemon route tests; `pnpm test:stack`, since this crosses the HTTP surface
- [ ] Verify: as Phase 2, plus `pnpm test:stack`
- [ ] `git commit`

### Phase 5 — Client drops what was purged

Depends on: Phase 4.

Today `purged` only takes the row off the queue (`packages/client/src/state/state.ts:779`). The
feed, the archive, the item cache and the persisted store keep their copies.

- [ ] `client.purge(id)` is online-only, like routing, and never goes in the outbox
- [ ] A `purged` action, seen by the watcher or answered by the call, drops the item from every
      surface, the item cache and the persisted store
- [ ] An outbox operation refused `item-purged` is dropped without a notice
- [ ] Tests: a purge from another client empties every surface; an offline tag of an item purged
      elsewhere is dropped on replay
- [ ] Verify: as Phase 2
- [ ] `git commit`

### Phase 6 — Shell (likely its own plan; decision 7)

Depends on: Phase 5; decisions 3 and 6.

- [ ] An action on the item view, behind a confirm step that says what remains:
      - where it was routed (the routing summary), material a purge does not reach;
      - the revisions made from it, and the item it was revised from;
      - per decision 1, whether a relay will bring it back
- [ ] The word, per decision 6, in `CONTEXT.md` and `shell.md`
- [ ] Per decision 3, purging the whole line, if chosen
- [ ] A `revisionOf` link to a purged item reads as purged rather than broken
- [ ] Verify: as Phase 2, plus the shell's test runner
- [ ] `git commit`

### Contingent — tombstone retention

Only if decision 4 says now.

- [ ] A maintenance sweep deletes tombstones older than a configured window, which the host runs
      beside the asset sweep
- [ ] `sync.md`: close the retention question

---

## Unknowns

- **Rebuilding `items` under live data.** The partial unique indexes, the `words` column and
  `root_id` all have to survive the copy. Fallback if the FK-off path in `migrate` proves fragile:
  a one-off migration that turns foreign keys off around its own transaction, with no general
  runner support.
- **`mirror-remove` for an item subject in practice.** The tree walk exists, but so far only
  destination deletion has exercised it. If it is slow on a large mirror, a purge is still correct,
  only slow, which is acceptable for a rare operation.
- **`modified_at` on neighbours.** Purging a revision changes `revisedInto` on its original. Without
  a bump, a delta reader (once there is one) never sees that change. Purging an original changes
  nothing a revision carries, because its `revisionOf` id stays as it was.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
