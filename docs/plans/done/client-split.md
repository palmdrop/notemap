# Client split

**Date**: 2026-12-17
**Status**: Done
**Spec**: `docs/specs/client.md`
**Closed**: 2026-12-21

---

## Goal

> `client.ts` and `state/state.ts` are split along the concerns they mix. Then a cache of
> thousands of items emits without re-sorting, re-filtering or re-folding what did not change,
> and a page merge and a batch write are linear. The client's tests sit beside what they test,
> and a person using a shell notices no difference.

The third of four plans for Phase 6 of [audit-2026-12](../audit-2026-12.md), after
[adapters-share-their-plumbing](adapters-share-their-plumbing.md) and
[folder-kinds-deliver-alike](folder-kinds-deliver-alike.md). It also takes Phase 7's client
items and Phase 8's client tests: memoising before the split would write the memoisation into
code that is about to move.

---

## Where it stands

- `packages/client/src/client.ts` is 924 lines. Nearly all of it is one `createClient` closure
  (from line 187) that wires the outbox, the cache, surfaces, routing, session and the rest, and
  holds logic of its own. Examples are `item()`, `listOf` and `askedAgain`.
- `state/state.ts` is 1,008 lines. It mixes:
  - filters: `Filter`, `filterOf`, `meets`, `saying`;
  - pages and their order: `intoPage`, `rejoined`, `drawnFrom`, `placed`, `resorted`;
  - the cache's shape: `ClientState`, `emptyState`, `rebuilt`, `forgotten`, `cached`, `forget`;
  - routing summaries: `summarise`, `processed`, `withRouting`.
- `saying` (`state.ts:397-401`) folds an item's words on every match, for every item, on every
  emission. Words are folded twice per audit, which the implementer confirms.
- `cached()` and `forget()` (`state.ts:616-630`) copy `state.items` once per item, so writing a
  page of n items copies the Map n times.
- The page merge (`intoPage`, `rejoined`) is reported quadratic. The implementer confirms where.
- Six test files sit at the package root: `assets`, `cache`, `client`, `editing`, `errors`,
  `hydration`. Phase 2 of the audit left catching-up tests that differ only by input.

---

## Tasks

### Phase 1: split `state.ts`

Depends on nothing.

- [x] _(2026-12-21)_ Create branch `agent/client-split`
- [x] _(2026-12-21)_ `state/` is split by concern: the cache's shape, filters, pages and order, routing
      summaries, one file each, with the names the code already uses. The `#state/*` alias stays
      the way in. Exports keep their names, so callers change only their import paths
      _(`cache.ts`, `filters.ts`, `pages.ts`, `summaries.ts`, and a fifth, `catching-up.ts`, for
      `caughtUp` and `heard`, which the list above missed)_
- [x] _(2026-12-21)_ `state.test.ts` splits the same way
- [x] _(2026-12-21)_ Verify: `pnpm check`
- [x] _(2026-12-21)_ Commit

### Phase 2: split `client.ts`

Depends on Phase 1.

- [x] _(2026-12-21)_ Design first: write which concerns leave `createClient`, and into which existing folder
      (`surfaces/`, `routing/`, `outbox/`, `session/`…), under **Design** below, and commit it
      before the code. `createClient` stays the place the client is wired, and keeps no logic
      the folders could hold
- [x] _(2026-12-21)_ Move them. The `Client` type and the package's exports are unchanged
      _(`client.ts` 924 lines to 452)_
- [x] _(2026-12-21)_ The root-level test files move beside what they test. `client.test.ts` keeps only what
      tests the wiring _(capturing. Two files besides those in the design:
      `surfaces/queue.test.ts` and `surfaces/reading.test.ts`. The moved tests build their
      clients through `#testing/client`, and the asset tests share their pool through
      `#testing/assets`, neither exported from `testing/index.ts`)_
- [x] _(2026-12-21)_ Verify: `pnpm check`, and `pnpm test:stack` (the client's transport is wired here)
- [x] _(2026-12-21)_ Commit

### Phase 3: emissions and batches

Depends on Phase 2.

- [x] _(2026-12-21)_ A benchmark first: a cache of 5,000 items with a filter, timing an emission, a page
      merge, and a page written to the cache. Record the numbers here. It is a script or a
      Vitest bench, outside `pnpm test` _(`src/surfaces/surfaces.bench.ts`, run by
      `pnpm --filter @notemap/client bench`)_
- [x] _(2026-12-21)_ An item's folded words are computed once per version of the item, not per match
      _(the audit's "folded twice" did not hold: once per match, on every emission)_
- [x] _(2026-12-21)_ An emission reuses the sorted and filtered list when neither the items nor the filter it
      came from changed _(and an item's rank is made once per copy; retention, which every
      write passes through, reuses its last answer while no item, row or outbox entry moved)_
- [x] _(2026-12-21)_ `cached()` and `forget()` have a whole-batch form that copies the Map once, and every
      caller writing more than one item uses it _(`cached` already took a batch. `forget`,
      `settle`, `placed` and `leaving` take a list, so a read-back, a batch's answer and routing's
      `landed` each copy the Map once and walk each page once)_
- [x] _(2026-12-21)_ The page merge is linear in the page and the list _(`stillHeld`, `extended`,
      `rejoined` and a walk's standing answers looked ids up in arrays)_
- [x] _(2026-12-21)_ Re-run the benchmark and record the numbers beside the first

  Mean per operation, 5,000 items, on the developer's machine:

  | Case | Before | After |
  | --- | --- | --- |
  | Emission, a write touching no item | 5.57 ms | 0.0005 ms |
  | Emission, a write settling one item | 6.15 ms | 0.72 ms |
  | The next page walked onto 5,000 rows | 10.3 ms | 3.2 ms |
  | A fresh head rejoined to the walked tail | 0.78 ms | 0.22 ms |
  | 25 items read back | 5.1 ms | 0.40 ms |
  | 500 items read back | 102 ms | 1.09 ms |

- [x] _(2026-12-21)_ `pnpm --filter @notemap/client mutation`, survivors in the changed code read
      _(a memo's own guard survives by nature: turned off, it answers the same, slower. Each
      memo's invalidation is tested instead, and each such test fails with it removed. An empty
      fresh head given to `rejoined` was untested, and is now. The rest are listed under Phase 4)_
- [x] _(2026-12-21)_ Verify: `pnpm check`, and `pnpm test:stack`
- [x] _(2026-12-21)_ Commit

### Phase 4: tests

Depends on Phase 2.

- [x] _(2026-12-21)_ The catching-up tests that differ only by input become table-driven
      _(the processing kinds that take a row off the queue, and where a capture made elsewhere
      lands by surface, order and whether the page reads on)_
- [x] _(2026-12-21)_ Placements nothing checks, which Phase 3's mutation run found in code it touched: `placed`
      after an edit's amendment and its undo (`outbox/kinds/edit.ts`), a tag's undo
      (`outbox/kinds/tags.ts`), an unarchive's undo (`outbox/kinds/unarchive.ts`) and `holding`
      (`state/summaries.ts`) each survive with no id placed; and `stillHeld`
      (`surfaces/reads.ts`), which keeps a row that left during a read off the page it answered,
      survives returning the page whole _(each placement tested, each test failing with no id
      placed. `stillHeld` is not: it trims rows only where a read lands after the surface's
      position moved without a rejoin, and no path found does that to a page holding rows
      while the read is out)_
- [x] _(2026-12-21)_ `outbox/kinds/edit.test.ts` and `state/hydrate.test.ts` build their clients through
      `#testing/client`, as the other moved tests do
- [x] _(2026-12-21)_ Verify: `pnpm check`
- [x] _(2026-12-21)_ Commit

### Phase 5: close

- [x] _(2026-12-21)_ `docs/specs/client.md` describes the client as it now is, where it names files or
      functions that moved _(it names none of them, and nothing it describes changed)_
- [x] _(2026-12-21)_ [audit-2026-12](../audit-2026-12.md): Phase 6's `client.ts`/`state.ts` item, Phase 7's first
      three items and Phase 8's client item ticked, each linking this plan
- [x] _(2026-12-21)_ Open the PR, review it into `docs/reviews/`, resolve the review
      _(#169, [review](../../reviews/done/client-split-2026-12-21.md))_

---

## Design

What leaves `createClient`, each into a folder that already exists:

- `pool/reporting.ts`: the transport wrapper that reports reach and a lapsed `401`
  (`reporting`, `askedAgain`).
- `pool/health.ts`: `GET /v1/health` and the pool identity it carries (`askedHealth`,
  `isThePoolWeCached`). Reachability asks it through a closure, as today.
- `assets/limits.ts`: the pool's upload limit as the client holds it, `createLimits` returning
  `ask`, `forget` and `refused`.
- `assets/attaching.ts`: `attach`, `detach`, an asset's bytes, an item's attachments, and the
  release of bytes an operation leaving the outbox held.
- `surfaces/items.ts`: reading items by id and folding the answer in: `item()`, `hold()`,
  `reread`, `rereadAll` and routing's `reread`. `hold` and `rereadAll` share one chunked read.
- `surfaces/lists.ts`: the feed's and the queue's lists as a shell draws them (`listOf`,
  `sameList`, `sameIds`). Phase 3's memoisation lands here.
- `outbox/draining.ts`: the queued drain and what it refreshes after (counts, tags), the drain
  when a lease lapses, `mutate`, and waiting for one operation to drain.
- `actions/applied.ts`: what the action watcher hears, applied to the cache.
- `state/retained.ts`: the state every write to which passes through retention.

`createClient` keeps the config (`timeoutOf`, the timeouts), hydration and `ready`, the
subscriptions, `close()`, and the mutations, each a line mapping a `Client` method to an
operation. The batch limit moves beside `MAX_BATCH` in `state/batches.ts`.

The root-level tests move beside these: `cache.test.ts` to `surfaces/`, `hydration.test.ts` to
`state/`, `assets.test.ts` to `assets/`, `editing.test.ts` to `outbox/kinds/`, and
`client.test.ts` by `describe`, keeping capturing and the wiring. `errors.test.ts` already sits
beside `errors.ts`. Most of them still drive the whole client: they move to the concern they
check, not into unit tests.

---

## Unknowns

- **Whether memoising an emission holds with the cache's immutable updates.** It needs a
  reliable "nothing this list depends on changed", and the Map is copied on every write. If
  identity is not enough, the fallback is a version counter on the state, bumped by each write.
  Settled 2026-12-21: identity is enough. A write that changes an item replaces the Map, so the
  memo is keyed by it, and an item's own memos by the copy.
- **What the benchmark shows.** Settled 2026-12-21: the pool grows without bound, so each item
  is optimised where that is fairly easy, whatever it costs at 5,000.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Phases 1, 2 and 4 are refactors guarded by the existing tests. Where two paths do nearly the same
thing, they become one, even if that changes a detail no person would notice (AGENTS.md). Each such
change is listed in the PR, and `client.md` says what the client now does. Phase 3's memoisation needs tests
that an emission after a change to an item, a filter or the order reflects it. Those are the
stale-cache bugs a memo invites, and each one fails with the memo's invalidation removed.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
