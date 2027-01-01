# Review: edit caret and blank step

**Date**: 2027-01-01
**Status**: Open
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
