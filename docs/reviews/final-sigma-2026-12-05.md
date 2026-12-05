# Review: Final sigma in the fold (PR #140)

**Date**: 2026-12-05
**Status**: Open
**Scope**: `packages/plumbing/text/src/{fold,found}.ts`, `packages/adapters/store-sqlite/src/migrations.ts`, `migrations.test.ts`, `docs/specs/core.md`, `docs/todo.md`
**Spec**: `docs/specs/core.md`

---

## Overall

Correct and small. `ς`→`σ` is one BMP unit for one, so `found`'s offset arrays stay
length-preserving, and per-grapheme folding (`Σ` alone lowers to `σ`) now agrees with whole-text
folding everywhere, which it did not before. Every `found` caller passes `termsOf` output. The
migration runs against the real `notemap_fold`, and its test fails without either the fold change
or the migration. No bugs. What remains is docs that still describe the fold and name order as
"case and accents" only, plus a name and a comment that have drifted.

---

## Bugs

None.

---

## Design

None.

---

## Minor

### 1. Name order now folds sigma too, but the docs still say "case and accents"

`collate` (`packages/plumbing/text/src/collate.ts:8`) and the pool's `ORDER BY notemap_fold(...)`
(`packages/adapters/store-sqlite/src/pool-store.ts:692-792`) both go through `fold`. Tags,
templates and destinations named `…ος` and `…οσ` therefore tie on the fold and fall back to
the exact name. That is the right behaviour, and both sides agree, but it isn't written down:
`docs/specs/http-v1.md:1113` ("`name` ignores case and accents"), `docs/specs/cli.md:157`, and
`docs/adr/0078-the-pool-orders-what-a-person-picks-from-by-frecency.md:56`. ADR 0070's fold list (`docs/adr/0070-a-filter-may-name-words.md:66-68`)
also lacks the step. Following the repo's convention, that should be an amendment note, not an edit.

### 2. `unaccented` now does more than its name says

`packages/plumbing/text/src/fold.ts:25`: the function now also makes final sigma medial. Its
docblock says so. The name still reads as "accents dropped" only. Its only other caller is
`found.ts:11`. One option is a rename such as `folded`, `foldedLetters`, or any name that doesn't
claim to do one thing. The other is to accept the drift knowingly.

### 3. Pass-count comment in `found.ts` tracks another function's implementation

`packages/plumbing/text/src/found.ts:9`: "without its five passes over the string". This was
bumped from four. The count drifts every time `unaccented` changes, and nothing checks it.
"without its passes over the string" says the same thing and can't go stale.

---

## Non-issues

- **`found` no longer folds its terms' sigma itself.** It has always needed folded terms, since an
  upper-case term never matched the lower-cased text. The only caller, `apps/ui/src/lib/highlighting.ts:36`,
  gets `filter.words`, which always comes from `termsOf` via `filterOf`
  (`packages/client/src/state/state.ts:156`, `apps/ui/src/lib/filter.ts:26`).
- **Migration test uses a stand-in `notemap_fold`.** The stand-in only applies to the raw steps
  before the migration. `migrated()` opens `createSqlitePoolStore`, which registers the real fold
  before `migrate` (`pool-store.ts:403-408`). The asserted `οδοσ` comes only from the real fold
  running migration 37.
- **No index depends on `notemap_fold`'s output.** It is used only at query time (`ORDER BY`) and
  to write the `words` column. Changing what it returns can't leave a stale expression index.
- **A fresh pool folds `words` twice (migrations 35 and 37).** This happens on an empty table and
  costs nothing.
- **`WORDS` is shared by both migrations.** This was already the case. Re-folding with whatever
  `fold` is now is the meaning wanted.
- **Matches get wider (`ος` finds `οσμή`).** That comes with substring search, and σ/ς are one letter.
- **The client's offline filter** (`state.ts:403`) folds on the fly and stores no folded text, so
  nothing on the device goes stale. The CLI only reaches the fold through `collate`. Raycast
  doesn't fold.
- **UI narrowing** (`apps/ui/src/lib/matching.ts`, `candidate-list.ts`) uses `toLowerCase` and not
  `fold`. That was already the case, the PR doesn't touch it, and it never folded accents either.
- **The frecency todo is ticked in `docs/todo.md`.** This is unrelated, but the PR body says so.
