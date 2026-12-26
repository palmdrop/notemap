# Review: Search folds separators

**Date**: 2026-12-26
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` on `agent/search-folds-separators` (PR #185)
**Plan**: `docs/plans/done/search-folds-separators.md`
**Spec**: `docs/specs/core.md`, `docs/specs/shell/tagging.md`, `docs/specs/cli.md`, `docs/specs/http-v1.md`

---

## Overall

The implementation does what the plan says. `fold` reads `-` and `_` as whitespace, `match` folds
both sides and has a fourth `words` band, completion compares folded, migration 40 re-folds every
item's stored words, and the four specs say most of it. I found one real defect: `commonPrefix` can
now run past the end of a shorter candidate, so `⇥` can write a separator that one of the agreeing
names doesn't have. The `words` parameter's description in `http-v1.md` and the OpenAPI still says
it splits on whitespace. `pnpm check` exits non-zero only because
`apps/daemon/src/cli/password.test.ts` timed out under load. It passes on its own, and every package
this diff touches passes.

---

## Bugs

### 1. `commonPrefix` agrees past the end of a shorter name

`apps/ui/src/lib/destinations/candidate-list.ts:112`. The comparison slices both strings to the same
length and folds the slices. `fold` trims, so a slice that runs past the end of the shorter value
can still equal a slice of `first` that ends in a separator:

```
commonPrefix(["re-route", "re"])
  length 3: fold("re") === fold("re-")  →  "re" === "re"  → stops here
  → "re-"   (was "re"; and commonPrefix(["re", "re-route"]) is "re")
```

So with tags `re-route` and `re` both heads of `r`, `⇥` leaves `re-`. That is not as far as the
offer agrees, because `re` has no dash, and the result depends on the order the list came in. The
same happens in `path-line.ts`'s `completionOf`, which shares the function. Confirmed by running
the function under tsx.

Fix: stop at `Math.min(length, value.length)` before comparing, or compare only when the slice of
`value` is the full `length`. Add a test that has a name ending exactly where another has a
separator.

---

## Design

### 2. The `words` filter's contract still says it splits on whitespace

`docs/specs/http-v1.md:470-471` reads "in any case, with or without accents, inside a word too … One
parameter, split on whitespace into terms". The same sentence is the OpenAPI description at
`apps/daemon/src/routes/definitions/shared.ts:67`, and it is generated into
`apps/daemon/openapi.json` and `packages/client/src/api/generated.d.ts`. http-v1.md is one of the
plan's own specs, and it now describes the old split: `words=re-route` is two terms. `core.md` was
updated, and this wording was not. `shell/row.md:302`, which describes the search line, has the same
"in any case and with or without accents" wording, without the separators.

ADR 70 (`docs/adr/0070-a-filter-may-name-words.md:72`) states the whitespace split as the decision.
This widens it rather than reversing it, but a note against ADR 70 in `docs/adr/README.md` would
keep the next reader from treating the whitespace split as current.

---

## Minor

### 3. A line of only separators matches every name as `prefix`

`packages/plumbing/text/src/matching.ts:18`. `fold("-")` is `""`, so every name starts with it.
`search` returns the whole list and `heads` returns every name. The CLI's `firstChoice` marks the
first offer, and the tag picker marks the first tag ahead of the `+ -` row. Before this change, `-`
matched only names that hold a dash. It probably won't come up, since nobody presses `⏎` on a lone
`-`, but `_draft` typed one key at a time is marked against every tag after its first key.

### 4. One `collate` assertion passes with the fix reverted

`packages/plumbing/text/src/collate.test.ts:22`. `sorted("to-watch", "to watch")` gives
`["to watch", "to-watch"]` under the old fold too, because a space (0x20) sorts before a dash
(0x2D). The `to_a`/`to-b`/`to c` line above it is the assertion that actually catches a revert.

### 5. The `docs/todo.md` task has nothing to remove

The plan checks off "Remove the item from `docs/todo.md`". The branch doesn't touch `todo.md`, and
`origin/HEAD`'s `todo.md` has no entry about separators or picker matching. Either the entry was
never committed, or the checkbox claims work that wasn't needed.

### 6. Two spec lines run past the wrap width

`docs/specs/cli.md:93` (126 columns) and `docs/specs/shell/tagging.md:104` (183) were added
unwrapped, where the text around them wraps at 100.

---

## Non-issues

- **The byte-for-byte baseline test now registers `notemap_fold`.** Migration 40 calls it, and
  SQLite resolves the function when it prepares the statement, even over an empty table.
- **No expression index uses `notemap_fold`.** Changing the function leaves no stale index behind;
  every `ORDER BY notemap_fold(...)` is evaluated live.
- **`UPDATE items SET words = …` over every item.** `items` has no triggers and the statement
  touches no timestamp, so nothing looks modified to a client.
- **Feed cursors issued before the upgrade.** `next` carries `words` as a query parameter, which
  `wordsFilter` folds again (`apps/daemon/src/utils/query.ts:132`). A cursor holding `to-watch`
  reads as `to watch`.
- **`firstChoice` checks for `prefix`/`within` instead of excluding `scattered`.** The old code also
  took an unmatched first offer, but that case can't happen: offers always come from `suggested`,
  which filters through `search`.
- **`freshAmong` has a docstring change and no code change.** It already kept only `prefix` and
  `within` close, so the `words` band falls behind the fresh row without any change.
- **A lone match of any band completes outright, `words` included.** `shell/routing.md` says so
  ("a lone match of any kind completes outright").
- **Highlighting marks each term on its own.** `to-watch` in the search line now bolds every `to`.
  This follows from the wider filter the plan accepted under Unknowns. `found.ts` needs no change,
  because no term holds a separator.
- **`known` is still a case-insensitive equality.** The plan decided this, so `To watch` beside
  `to-watch` still offers a fresh row.
