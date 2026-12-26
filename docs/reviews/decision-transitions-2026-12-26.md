# Review: the route page's Decision owns its transitions

**Date**: 2026-12-26
**Status**: Partially addressed
**Scope**: `git diff main...HEAD` on `agent/decision-transitions` (PR #182): `apps/ui/src/components/process/`, `CONTEXT.md`, `docs/specs/shell/routing.md`
**Plan**: `docs/plans/done/decision-transitions.md`
**Spec**: `docs/specs/shell/routing.md`

---

## Overall

The plan's goal holds. Nothing outside `decision.svelte.ts` assigns a held field: the plan's `rg`
finds nothing, and `pnpm check` is green. The resolve and describe guards each fail a unit test
and a DOM test when reverted, and so does the new `refuse` guard (unit tests only), which I checked
in a scratch worktree. Whole-record assignment changes nothing visible. `restore` only ever follows
`release`, so every field it puts back had already changed on main as well. The extra `pin`
transition is the right call for a refactor, but finding 2 matters more than anything in the code:
six existing DOM tests pass only because the form is drawn for one frame before it folds
read-only, and the new unit tests now assert that frame too. One small stale-guard hole is left
(1), plus a CONTEXT word clash (4) and some comment drift.

---

## Bugs

### 1. The same template taken again lets the first resolve through

`apps/ui/src/components/process/decision.svelte.ts:574-579`, `choosing.svelte.ts:158-172`. The guard
is `applied?.id === template`, and an id does not tell two takings of one template apart.

```
take T → resolve #1 in flight → Change → take T → resolve #1 lands: applied.id === T → settle(D),
describe, pin → person presses "change it for this route", types → resolve #2 lands → settle(D)
again: args {}, described undefined, placing true → what they typed is gone
```

`pin` has the same hole (`:621-625`). The window is small and the answers are usually the same, so
this is a low-severity bug. Still, it is the very case the spec's "a late answer is dropped" sets
out to rule out. Fix: guard on a token for each taking, like a counter `take` bumps and the caller
hands back. Comparing `applied` by identity will not work, because `$state` proxies the template.

---

## Design

### 2. Six DOM tests, and now one unit test, pass only on a transient frame

`Process.attachments.test.ts:144,172,199,228,295` and `Process.templates.test.ts:788`. I made
`describe` fold the form in the same step it applies the template (`placing = false` beside the
resolved arguments) and all six failed. Delaying `pin` by 100ms made all of them pass. They find
and click How and Place controls ("Attachments only", the `filename` input) in the frames between
the description landing and `pin`. A person never gets that window: a taken template has to be
unpinned before How is drawn. So the tests encode a flash of the form, a visible glitch inherited
from main, and not behaviour the spec describes.

Keeping `pin` as its own transition after the `await` does preserve main exactly, and the plan
forbids rewriting DOM assertions. So adding it was right for this PR. It should not stay hidden,
though. The plan does not record why `pin` exists, and
`decision.svelte.test.ts:156-169` ("a description lands with what a template resolved to there")
now asserts `placing === true` after `describe`, which fixes the transient into the unit suite as well.
Follow-up: fold in `describe` and rewrite the six tests to unpin first, or to assert what the folded
template draws. That needs its own plan, because it changes DOM assertions.

### 3. `held` is read-only only at the top level

`apps/ui/src/components/process/decision.svelte.ts:44-71,98`. `Readonly<Held>` covers the ten
fields and `args`, but `held.applied.asked`, `held.resolved.arguments` and
`held.described.capabilities` can still be written through the live proxy without a type error. The
goal, "an outside write is a type error", and the `Held` doc's "which only its own transitions
change" both claim more than the type enforces. Nothing writes them today. Either narrow the claim,
or type those three as deep-readonly.

### 4. CONTEXT's new line overloads **Draft**

`CONTEXT.md:277-279`. "its draft of a route" uses **Draft**, which the glossary defines at line 42
as what a capture box holds before it commits. The new line exists to stop one term colliding with
another, and it creates a second collision. Say "the route it is deciding", or "the route being
decided", which is the wording the class doc already uses at `decision.svelte.ts:86-91`.

---

## Minor

### 5. The `key` comment is now false

`apps/ui/src/components/process/decision.svelte.ts:461`. The comment reads "Serialised because a
keystroke changes a field of `args` rather than `args`". With `Control.svelte`'s `bind:value` gone,
`give` always replaces `args`, and `Readonly` rules out an in-place write. The string still has a
job, because `Previewing` compares keys by value, but the reason given no longer holds. Under
AGENTS.md, either drop the comment or give the real reason.

### 6. The `pin` doc says the form is "behind `edit`"

`apps/ui/src/components/process/decision.svelte.ts:617-620`. This was carried over from main's
`choosing` comment. `edit()` opens the words. The folded form opens through "change it for this
route" (`unpin`).

### 7. The stale-refusal fix has no DOM test

`apps/ui/src/components/process/decision.svelte.ts:632-646`. On main, a describe failure cleared
`chosen` whichever destination was held at the time, so picking Vault, pressing Change, picking
Board and then letting Vault fail would drop Board. This branch fixes that, but only the unit tests
cover it. The plan asked for the race as a DOM test, and only resolve and describe got one.

### 8. The spec says "changes nothing", but a late refusal is still recorded

`docs/specs/shell/routing.md:188-190`. A late failure still writes `refusing[id]`, so the band
shows why, and it should. "Changes nothing" reads as if nothing happens. Change it to: "changes
nothing about what is picked".

### 9. A unit test's name does not match what it asserts

`apps/ui/src/components/process/decision.svelte.test.ts:247`. "...keeps the template's refusal
apart" asserts that `chosen` and `applied` survive. It says nothing about the refusal. This test
and the one at `:259` also set up `applied` with a different destination settled, a state the page
cannot reach, because the bands are hidden while a template is applied.

---

## Non-issues

- **Whole-record assignment in `take`/`restore`/`release`.** The source on `#held` re-runs every
  reader. `restore` is only called after `release`, and `take` only after `#release()`, so the same
  fields had already changed on main, and the places refetch and the questions reset happened
  there too. The seed effect and the implied effect are idempotent.
- **`$state.snapshot` of the whole record in `hold`.** It now clones `applied`, `resolved`,
  `described` and `places`, which main kept as live proxies. Nothing compares them by identity
  (`askForTemplate` reads fields), and a snapshot that cannot go stale is more correct.
- **`Control.svelte`: `value` with `oninput` → `give`.** This removes the bind-back the old
  `choose(…, from)` comment worked around. The arguments only ever arrive through `describe`.
- **`Choosing.take` calls `#release()` and then `decision.take` resets again.** The release also
  resets `sending`, `previewing` and `steps`. Resetting the decision twice costs nothing.
- **`refuse` writes `refusing` even when stale.** What a destination said about itself is still true
  of it.

---

## Resolution

1. **Fixed** in `ee5730b9`. `take` hands back a taking, and `resolve`, `pin` and a template's
   `refuse` name it. `restore` lets go of any taking in flight.
2. **Still open.** In `ee5730b9` the unit test no longer asserts the frame, and the plan records
   why `pin` exists. Folding inside `describe` and rewriting the six tests is planned in
   a follow-up plan on `agent/template-folds-at-once`.
3. **Fixed** in `ee5730b9`. The `Held` doc says "assign", which the type enforces.
4. **Fixed** in `ee5730b9`. CONTEXT says "the route being decided there".
5. **Fixed** in `ee5730b9`. The `key` comment gives the real reason.
6. **Fixed** in `ee5730b9`. The `pin` doc says how the form opens.
7. **Fixed** in `ee5730b9`. A DOM test covers the stale refusal, and fails with its guard reverted.
8. **Fixed** in `ee5730b9`. The spec says a late answer changes nothing about what is picked, and
   that a late refusal is still drawn.
9. **Fixed** in `ee5730b9`. Both tests were removed with the unreachable guard they covered.
