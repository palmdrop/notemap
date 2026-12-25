# The pool store by concern, and core's interfaces state only what is built

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/core.md`
**Closed**: 2026-12-26

---

## Goal

`createSqlitePoolStore` answers every test exactly as before, but its code sits in one folder per
concern. Each folder holds that concern's SQL, mapping, reads, writes and tests, and no file in
`packages/adapters/store-sqlite/src` mixes concerns. The baseline's raw SQL and the test fixture
stay whole. Core's `Pool` and `PoolStore`
declare no method that only throws "not implemented".

---

## Tasks

### Phase 1 — core's interfaces state only what is built

Depends on nothing.

- [x] Branch `agent/store-by-concern`
- [x] Remove the unbuilt members from `Pool`: `suggestions`, `enrichment`, `sync`, `items.purge`,
      `actions.clear`, `maintenance.verifyMirror` and `maintenance.repairMirror`, along with their
      stubs in `pool/pool.ts`
- [x] Remove the unbuilt reads from `PoolReads`: `tombstone`, `suggestions`, `suggestion`,
      `enrichmentStates`, `changesSince`, along with the store's `notYetImplementedReads`
- [x] Remove the types that only these members reach (`Tombstone`, `Delta`, `Suggestion`,
      `Proposal`, `EnrichmentStatus`, the matching refusals, `MirrorReport`, `VerifyDepth`,
      `MirrorReader`, `SuggestionId`, `SyncCursor`), and the tests that pin the stubs.
      `artifacts` stays, because routing and the mirror call it.
- [x] Verify: `pnpm check` is green, and `grep -rn "not implemented yet" packages` finds nothing
- [x] Commit _(2026-12-26)_

### Phase 2 — the store by concern

Depends on Phase 1, which removes the stubs the split would otherwise carry.

- [x] Shared SQL: one paging module serves the item surfaces, the action log and abandoned work,
      and the frecency weight and timestamp conversion live beside it
- [x] One folder per concern, each holding its SQL, mapping, reads, writes and tests:
      `items/`, `tags/`, `routing/` (routing records and remembered answers), `templates/`,
      `destinations/`, `settings/`, `assets/`, `log/`, `jobs/`. `schema/` holds the migrations
      and the row types, and the database plumbing is kept together
- [x] Each concern returns its slice of the port, typed against `PoolReads` and `PoolTx`, so the
      compiler checks that the slices cover the port. A transaction's handle guards every method
      in one generic pass, so no read is listed twice
- [x] `store.ts` opens, migrates, composes and closes, and nothing else. `index.ts` exports what it
      did before
- [x] `pool-store.test.ts` is split by its `describe` blocks into the folders whose code they test
- [x] Rewrite the package README's file references, and the AGENTS.md map if its start file moves
- [x] Verify: `pnpm check` is green, `pnpm test:stack` is green, and the store's test count
      before and after is the same, less the tests Phase 1 removed
- [x] Commit _(2026-12-26)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

This is a refactor. Its test is that the existing suite passes unchanged through
`createSqlitePoolStore` and `createPool`, which every store test and integration test already goes
through. Only the stub-pinning tests go. The shared paging module needs no new test: the item
surfaces, the action log and abandoned work are each paged in existing tests, the limit refusal
included.

Unknown: whether `knip` or `pnpm lint` object to the new layout, for example to a barrel or an
import across folders. Fallback: follow whatever the rule asks. No alias is added unless a folder
is reached across often enough to earn one.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
