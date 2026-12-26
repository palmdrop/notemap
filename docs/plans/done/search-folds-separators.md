# Search folds separators

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/shell/tagging.md`, `docs/specs/cli.md`, `docs/specs/http-v1.md`
**Closed**: 2026-12-26

---

## Goal

Every search folds a space, a dash and an underscore alike, plus case and accents. In a picker,
`to watch` finds `to-watch` and `cafe` finds `café`, and `watch to` finds it too, ranked after
every in-order match. In the feed, `to-watch` finds a capture that says `to watch`.

---

## Decided

- **Pickers** (tags, destinations, templates, headings, path segments, the CLI's TUI) and **the
  feed's word filter** follow one rule. A space, `-` and `_` are one separator. Case and accents
  fold the way `fold` folds them today. `/` and `.` keep their meaning.
- **A picker ranks four bands**: what begins with the typing, then what holds it whole, then what
  holds its letters in order, then what holds every typed word in any order.
- **Tags that are near-equal stay distinct.** Typing `To watch` when `to-watch` exists marks
  `to-watch` first, and the row that creates `To watch` is still offered beneath it, as the
  tagging spec places a fresh row today.
- **A completion follows the fold.** `⇥` on `to w` completes to the name as it is spelled,
  `to-watch`.

---

## Tasks

### Phase 0: branch

- [x] Branch `agent/search-folds-separators`

### Phase 1: the fold (no dependencies)

- [x] `fold` in `plumbing/text/src/fold.ts` reads `-` and `_` as whitespace. `foldedLetters` stays
      as it is, since highlighting (`found.ts`) folds one grapheme at a time, and a term never
      holds a separator once folded.
- [x] Name order changes with it: `collate` and the store's `ORDER BY notemap_fold(name)` share
      the function, so `to-watch` now sorts beside `to watch`. Cover that in `collate.test.ts`.
- [x] `fold.test.ts`: dash, underscore, runs of mixed separators, a separator at either end.
- [x] Commit

Verify: `pnpm --filter @notemap/text test`. Reverting the fold change fails the new cases.

### Phase 2: the stored words (depends on 1)

Not needed for correct results. A folded term never holds a separator, so it matches the same
items whether the stored words have `-` or a space there. The migration keeps the stored words
the same as what `fold` now returns, so the next change to `fold` doesn't build on a column that
disagrees with it. It can be dropped.

- [x] Migration 40 in `store-sqlite/src/schema/migrations.ts`: `UPDATE items SET words = WORDS`,
      so every item's stored words are folded by the new rule. A pool keeps every item, and the
      upgrade needs nothing from the operator.
- [x] A migration test: a pool at 39 holding `re_route` and `to-watch` reads back their words
      folded with spaces after the upgrade.
- [x] Commit

Verify: `pnpm --filter @notemap/store-sqlite test`; `pnpm test:stack`, since the feed's filter
crosses `/v1`.

### Phase 3: the picker's matcher (depends on 1)

- [x] `match` in `plumbing/text/src/matching.ts` compares both sides through `fold`, and gains the
      fourth band, `words`, through `termsOf` and `holds`. The two matchers then share one fold
      instead of keeping two.
- [x] `search` ranks the four bands, and `heads` matches a folded head.
- [x] The completion in `ui/src/lib/destinations/candidate-list.ts` (`commonPrefix` and the check
      after it) compares folded and completes to the entry's spelling.
- [x] `freshAmong` in `components/primitives/controls/tags/offer.ts` follows `match`, so the
      fresh row stays after a near-equal tag. `known` stays a case-insensitive equality.
- [x] Tests: `matching.test.ts` for each band and its order; `offer` for `To watch` beside
      `to-watch`; `candidate-list.test.ts` and `path-line.test.ts` for a folded head and its
      completion; the CLI TUI's `suggest`.
- [x] Commit

Verify: `pnpm check`. Reverting the matcher fails the band tests.

### Phase 4: docs

- [x] `core.md`'s words filter: separators fold too. `tagging.md` and `cli.md`: the picker's rule
      with its four bands. Remove the item from `docs/todo.md`.
- [x] Commit

---

## Unknowns

- **A cached list in an open tab** is in the old name order until it is read again. Harmless,
  since no list a person picks from is paginated. If it shows, nothing is done about it.
- **Migration cost**: re-folding runs `json_tree` once over every item. Fine at the live pool's
  size. If it proves slow on the stage seed, it runs in batches inside the same migration.
- **A word filter matches more than before.** `re-route` now finds any capture with `re` and
  `route` in it. That is the rule as decided, but if it gets noisy it is the first thing to
  revisit.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
