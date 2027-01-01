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
