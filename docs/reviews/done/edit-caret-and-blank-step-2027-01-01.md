# Review: edit caret and blank step

**Date**: 2027-01-01
**Status**: Resolved
**Scope**: PR #203, `git diff origin/HEAD...HEAD` at `2014fa4d`
**Spec**: `docs/specs/shell/routing.md`, `docs/specs/shell/row.md`

---

## Overall

Both fixes do what they set out to do: an edit takes the caret from whatever had the focus, and a
phone no longer stands on a blank step after a refusal. One gap. When a template's destination
refuses, the phone goes back to where, but the template's own row gives no reason and can be taken
again. The `process`, `item` and `edit-caret` tests pass (354). Findings come from reading the code
and that run; nothing was tried in a browser.

---

## Bugs

### 1. A template whose destination refuses comes back with no reason on its row

`apps/ui/src/components/process/choosing.svelte.ts:213` — `#describe` records the refusal under the
destination's id alone, and `#templateReason` (`:113`) reads `refusing` under the template's id.

```
take "research" → resolves to Vault → Vault answers unusable
  → refuse(VAULT, why): template let go, refusing = { [VAULT]: why }
  → phone goes back to where → Vault's row says why; "research" looks untouched and is enabled
  → taking it again moves on to place and bounces back
```

The person pressed the template, and the templates band is above the destinations, so the reason may
be off screen. `routing.md:734`, added here, promises "a template that cannot apply, leaves the page
at where with the reason on its row", and `routing.md:280` already said a template is drawn with
"what the destination said when the template was taken". The recording is older than this PR and is
the same when wide, but the phone's return to where now depends on it, and the new test does not
show the gap: its "template into one" case (`Process.phone.test.ts`) checks Vault's row only.

Fix: have `#templateReason` fall back to `refusing[one.destination]`, and check the template's row
in that test. If only the destination's row is meant to say it, correct both spec lines instead.

---

## Design

None.

---

## Minor

### 2. The focused-link case passes without the fix

`apps/ui/src/components/queue/edit-caret.test.ts:49` — the edit replaces the link, so the focus falls
to the body and `autofocus` worked already. The PR description says so. `AGENTS.md` asks that a new
test fail with its fix reverted; drop the case, or keep it knowingly as a guard.

### 3. The unresolved template's test accepts any reason

`apps/ui/src/components/process/Process.phone.test.ts:348` — `title` is only checked to be non-empty,
so a wrong reason, such as `its destination was deleted`, would pass. Check the words.

### 4. The comment in `Edit.svelte` explains the rejected alternative

`apps/ui/src/components/item/Edit.svelte:85` — it says why `autofocus` is not used, which
`AGENTS.md` keeps out of comments. `caretFollows()` and the tests carry the behaviour.

---

## Non-issues

- **A tap on a phone no longer puts the caret in the edit** — deliberate, in `row.md` and the PR
  description, and the same `caretFollows()` rule the other lines use.
- **`steps.at = 0` whenever `chosen` is let go** — `release()` sets the same value, and `takeBack`
  restores `chosen` and the step together, so the effect does not pull it off the check.
- **The phone stays at where while a template resolves** — `chosen` is set only once it has. The
  step it used to move to was blank.
- **Going to step 1 before the destination is described** — the step is place, with its asking mark,
  until the description lands; then the same index is the template's first question or the check.
- **A refused row cannot be retried without leaving the page** — older than this PR, the same at any
  width, and stated in the PR description.

---

# Second pass

**Date**: 2027-01-01
**Scope**: PR #203, `git diff 2014fa4d...HEAD` at `dae4bab2`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/routing.md`

## Overall

Findings 1 to 4 are fixed. The scroll hold is sound: every `<dialog>` in the shell opens through
`modal()`, so none is missed, and the mark goes only when the last has left the page. What is left
is wording that fell behind the fix for 1. The four test files the diff touches pass (60 tests). The
rest is from reading the code; the scrolling was not tried in a browser for this pass.

## Bugs

None.

## Design

None.

## Minor

### 5. `routing.md` does not say that a refusal reaches templates nobody took

`docs/specs/shell/routing.md:281` says a template is drawn with "what the destination said when the
template was taken". `#templateReason` (`choosing.svelte.ts:114`) now reads the destination's refusal
however it was learnt, so choosing Vault directly, or taking one template into it, refuses every
template into Vault until the page is left. That is sensible, and the PR description says it, but the
spec does not. No test covers it either: each refusal test serves one template and takes it.

Fix: say in the spec that a destination's refusal is drawn on every template into it, and add a case
that chooses the destination and checks the template's row.

### 6. A test's doc comment says the refusal is on the destination's line alone

`apps/ui/src/components/process/Process.templates.test.ts:71` — "The refusal lands on the
destination's own line" is now half the answer, and the comment added inside the test says the other
half. Correct the first and drop the second.

## Non-issues

- **`overflow: hidden` on the root and the sticky bars** — `body` sets no overflow of its own, so the
  root's goes to the viewport and the bars still stick to it.
- **Scrolls the app makes itself while a dialog is open** — `scrollTo`, `scrollBy` and
  `scrollIntoView` still work under `overflow: hidden`, so a restored place and a row brought into
  view are unaffected.
- **The width when the scrollbar goes** — `scrollbar-gutter: stable` keeps the gutter under `hidden`.
- **The page stays held while a dialog animates out** — the spec says until the last has gone.
- **The tag question does not hold the page** — it is not a `<dialog>`, and not one of the spec's four.
- **No test covers the rule in `base.css`** — jsdom does not scroll. The mark is tested, and the PR
  description reports the gestures tried in Chromium. Android's own bar is listed there as not
  verified; iOS Safari is not mentioned, and was not checked here.

---

## Resolution

| Finding | Outcome |
| --- | --- |
| 1. A refused template's row says nothing | Fixed in `dae4bab2` |
| 2. The focused-link case passes without the fix | Fixed in `dae4bab2`: dropped |
| 3. Any reason passes | Fixed in `dae4bab2` |
| 4. A comment on the rejected alternative | Fixed in `dae4bab2` |
| 5. The spec and a test for templates nobody took | Fixed in `e42a6474` |
| 6. A stale test comment | Fixed in `e42a6474` |

---

# Third pass

**Date**: 2027-01-01
**Status**: Resolved
**Scope**: PR #203, `git diff e8c3182d...1a73edbe`
**Spec**: `docs/specs/shell/routing.md`, `docs/specs/shell/row.md`

## Overall

Both commits do what the specs now say. Naming the taking on a destination's answers is the right
fix: an earlier refusal no longer lets go of the one being asked again, and every caller in the app
passes it. What is left is one ordering the refusals themselves do not follow, one untested
condition, and one loose signature. The three test files the diff touches pass (95 tests). The
findings come from reading the code; nothing was tried in a browser, and no fix was reverted to
watch its test fail.

## Bugs

None.

## Design

None.

## Minor

### 7. An earlier asking's refusal overwrites a later answer

`apps/ui/src/components/process/decision.svelte.ts:741` — `refuse` writes `refusing` before it looks
at the taking, and `describe` (`:719`) clears it the same way. The pick is safe, but the reason
follows whichever answer lands last, not whichever was asked last:

```
Check again on Vault (hangs) → Change → take Vault again → described, picked
  → the first asking times out → refusing = { [VAULT]: why }, Vault still picked
  → Change → Vault's row, and every template into it, says a refusal that no longer stands
```

`routing.md` says that once it has answered "no row says the refusal any more". It also says a late
refusal is still drawn, which is right where something else was picked since, but not where the same
destination has answered since. Check again gets the person out of it, so the cost is a wrong reason
and one more press. The new unit test (`decision.svelte.test.ts:252`) covers the other order only:
refusal first, then the description.

Fix: keep the last taking that answered for each id, and drop a reason or a clearing from an earlier
one. Say in the spec which of the two wins.

### 8. Nothing tests that Check again is absent while the pool is out of reach

`apps/ui/src/components/process/choosing.svelte.ts:123` — without the offline line, `unusable` holds
`pool out of reach` for every destination, and each row would offer Check again. `routing.md` says
it is not offered then. `Process.again.test.ts` covers the unspoken kind and the deleted and disabled
destinations, not this, and the offline test in `Process.where.test.ts:409` does not look for the
button. Add the assertion there.

### 9. `describe` takes the taking as optional, for the tests alone

`apps/ui/src/components/process/decision.svelte.ts:717` — `taking = this.#taking` makes an answer
that names no taking count as the current one, which is the mistake this change removes. `refuse`
requires it. The one caller in the app passes it; only `decision.svelte.test.ts` leaves it out.
Require it, and have the tests pass what `settle` returned.

## Non-issues

- **The refused row itself stays disabled** — the spec says it cannot be taken as it stands, and
  Check again is the way.
- **Check again shows on a template nobody took** — its destination's refusal is drawn on every
  template into it, and trying the template asks that destination.
- **On a phone, Check again moves to the next step before the answer** — the same as a first taking,
  with the asking mark there, and back to where if it is refused again.
- **Kinds not read yet still offer Check again** — stated in the spec.
- **Several buttons named `Check again`** — each sits in a group named for its row, and its title
  names the row too.
- **`settle` now starts a new taking** — `resolve` settles through `#settleOn`, so a template's own
  taking is not ended by its destination being settled on.
- **Whether the keyboard rises after a double tap on a row** — the field is focused after a
  navigation, and `row.md` says the keyboard is raised. The PR description lists it as not verified
  on a real phone, and it was not checked here.

## Resolution of the third pass

| Finding | Outcome |
| --- | --- |
| 7. An earlier refusal overwrites a later answer | Fixed in `8557e012` |
| 8. Check again offline is untested | Fixed in `8557e012` |
| 9. `describe` takes the taking as optional | Fixed in `8557e012` |
