# Review: A taken template folds in the step its description lands in

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` (PR #184): `apps/ui/src/components/process/`
**Plan**: `docs/plans/done/template-folds-at-once.md`
**Spec**: `docs/specs/shell/routing.md`

---

## Overall

The change does what the plan says. `Decision.describe` sets `placing` to false where it applies a
held resolve, `pin` is gone, and `rg '\bpin\(' apps/ui/src` finds nothing. The six tests the plan
lists are rewritten as its table says. I checked the fold by deleting the one
`this.#held.placing = false` line: 24 tests in `src/components/process` fail, 1 unit test and 23 DOM
tests. Restoring it passes the full UI suite (1915 tests), and `pnpm check` passes. The spec already
describes the folded state ("its steps are then where, its questions, and the check"), and no line
of it describes the frame that went, so leaving it unchanged is correct for a Done plan. Two of the
plan's unknowns are settled in the code. The forecast cannot have differed, because `forecastOf`
returns `undefined` until `levels[0]` has answered, and that listing could not land within a
microtask. The caret test passes. There are no bugs. The findings below are about test hygiene.

---

## Bugs

None.

---

## Design

None.

---

## Minor

### 1. The `unpin` helper's comment makes an "only" claim nothing checks

`Process.attachments.test.ts:136`: `/** The only way a person reaches a taken template's form: change
a place it fixed. */`. AGENTS.md says a comment that claims _only_ must be backed by a test or a
type, or the claim comes out. Today the claim holds, because `hasHow` and the how/place steps are
gated on `placing`, and the check's fixed facts are the one path that calls `unpin`. Nothing pins
that down, though. The name `unpin` already says what the helper does, so the comment can go, or
lose the claim.

### 2. `unpin` duplicates an idiom `Process.templates.test.ts` already spells out inline

`Process.attachments.test.ts:137`, against `Process.templates.test.ts:52, 58, 104, 108, 134, 162,
187, 202, 253, 322`: the templates suite presses
`findByRole("button", { name: /for this route$/ })` inline about ten times. This change adds a
local helper for the same step in a second file. If the step earns a helper, it belongs in
`process.fixture.ts` and both suites should use it. Otherwise inline it here to match. The helper
also uses `findAllByRole(...)[0]`, which presses whichever fixed fact comes first. That is fine for
`FILED`, but it quietly depends on the order of the facts.

### 3. The folded-fact assertion is pasted twice and reads the DOM by `firstChild`

`Process.attachments.test.ts:169-177` and `:327-335` are the same nine lines. Both read the value
as `folder.querySelector("dd")?.firstChild?.textContent`. That depends on `Facts.svelte` emitting
`{fact.value}` as the first child node of `<dd>`, ahead of the `<small>` line, with no whitespace
node before it. A small local helper (`foldedFact(label)` returning `{ value, line }`) would remove
the copy and keep that coupling in one place.

### 4. The PR body's revert count does not match what reverting the fold does

The PR says "Reverting the fold fails 1 unit test and 11 DOM tests." Deleting the
`placing = false` line in `describe` fails 1 unit test and 23 DOM tests across `Process.*.test.ts`.
The PR may have counted a different revert, such as restoring `pin` alongside. This does not
change the code's correctness. It is recorded here so nobody relies on the 11.

---

## Non-issues

- **`pin`'s `taking` guard is gone.** `describe` folds only when `chosen === destination` and
  `resolved.destination === destination`. `restore` (which `take` and `release` go through) clears
  `resolved`, and `resolve` drops a stale taking. A describe that outlives its taking either finds
  nothing held, or finds a later taking of a template to the same destination and applies that
  taking's own resolve.
- **`choose(id)` with a template still applied would now fold.** `settle` keeps `applied` and
  `resolved`, so `describe` would fold a destination chosen directly that matches the template's.
  This cannot be reached. `Where.svelte` draws the line and the bands only while `chosen` and
  `applied` are both undefined, and Change releases first.
- **`#describe` and `Decision.describe` return `void`.** No caller read the boolean once `pin`
  went, and the unit tests now assert the held state (`placing`, `chosen`, `described`) instead.
- **The `docs/plans/done/decision-transitions.md` note on `pin` is left as it was.** The plan keeps
  it as the record and supersedes it.
- **`docs/specs/shell/routing.md` is unchanged.** It never described the editable frame, and what
  it does describe is what now lands.

## Resolution

1. **Fixed** in the commit that follows. The comment, and the helper it was on, are gone.
2. **Fixed** in the same commit. The two tests press the fixed place inline, as
   `Process.templates.test.ts` does, and name it, `Change directory for this route`, rather than
   taking whichever comes first.
3. **Fixed** in the same commit. One `foldedFact(label)` helper reads the value and the line apart,
   by the line's own element rather than by `firstChild`.
4. **Fixed** in the PR body: reverting the fold fails 1 unit test and 23 DOM tests.
