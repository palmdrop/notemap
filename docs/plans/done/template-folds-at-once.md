# A taken template folds in the step its description lands in

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/shell/routing.md`
**Closed**: 2026-12-26

---

## Goal

> `Decision.describe` folds a taken template's form read-only in the same step that applies what
> it resolved to, so `pin` is gone, and every `Process.*.test.ts` passes with a 100ms wait added
> after a template is taken.

Depends on #182 (`agent/decision-transitions`): this branch, `agent/template-folds-at-once`, is cut
from it, and is rebased onto `main` once #182 lands.

Why: on #182 the form is drawn editable for the frames between the description landing and
`pin`. A person never gets those frames, because the microtasks run before a paint. Six DOM tests
act inside them, so they check a state the page never shows. Each is listed below with its
rewrite.

| Test | What it does inside the frame | Rewrite, and why |
| --- | --- | --- |
| `Process.attachments` "a template placing the attachments alone draws attachments only taken, and commits as itself" | Reads the place fact as bare `library` | Assert the folded fact: `library` carrying `set by library; change it for this route`. The subject is what the check draws for the template, and folded is what it draws. |
| `Process.attachments` "a rewrite made before taking an attachments-only template is neither drawn nor sent" | Waits on the how step's `Attachments only` radio as the sign that the template landed | Wait on the check's `attachments only` action fact instead. The subject is the words, and a folded template draws no how step. |
| `Process.attachments` "attachments only keeps a create template's folder and its folder mode" | Presses `Attachments only` on a template it never unpinned | Press the fixed place's `… for this route` first, then the switch. That is the only way a person reaches the switch. |
| `Process.attachments` "everything gives a create template back as itself" | The same switch, both ways | Unpin first, as above, and keep its assertion: unpinning changes no argument, so it still commits as the template. |
| `Process.attachments` "a template that placed the attachments alone still draws for a capture with none" | Reads the place fact as bare `library` | As the first: assert the folded fact. The subject is that the carrier stays offered and the template still draws. |
| `Process.templates` "a trigger tag typed in whose template asks takes the template, asking here" | Finds the editable `filename` field | Find the question, under its label `name`. A template that asks draws its question, and the fixed `filename` is behind unpinning. |

---

## Tasks

### Phase 1: the six tests assert what a person can reach

Depends on nothing beyond #182. Runs against the branch as it stands, with `pin` still in place.

- [x] Branch `agent/template-folds-at-once` from `agent/decision-transitions`
- [x] Rewrite the six tests as the table says. No other test changes.
- [x] Check each one against the page as it settles: with a 100ms wait added after the template is
      taken they still pass, and with the wait removed they still pass.
- [x] Commit

Verify: `pnpm --filter @notemap/ui test` is green, and is still green with a temporary
`setTimeout(100)` wait added after each test takes its template (then removed).

### Phase 2: `describe` folds, `pin` goes

Depends on phase 1. The old tests would fail here, and that failure is why phase 1 comes first.

- [x] `Decision.describe` sets `placing` to false where it applies a held resolve. Delete `pin`.
      `Choosing.take` stops at `#describe`.
- [x] `decision.svelte.test.ts`: the "description lands with what a template resolved to" test also
      asserts the fold. The `pin` tests go. The `templated` helper loses its `pin`. Reverting the fold
      fails a unit test and a DOM test.
- [x] Decide whether `#describe` still returns a boolean with no caller reading it, and say which in
      the PR. Neither does: `#describe` and `Decision.describe` return nothing, and the unit tests
      read the held state instead.
- [x] The note on `pin` in `docs/plans/done/decision-transitions.md` stays as the record. This plan
      supersedes it.
- [x] `pnpm check`. Commit.

Verify: `pnpm check` is green. `rg -n '\bpin\(' apps/ui/src` finds nothing. Every
`Process.*.test.ts` passes with the 100ms wait from phase 1 added.

---

## Spec

`docs/specs/shell/routing.md` already describes the folded state: "Its steps are then where, its
questions, and the check, which reads back what it resolved to". Nothing there describes the
frame, so no line is expected to change. If phase 2 turns up a difference a person can see, see
the unknowns below.

---

## Unknowns

- **Whether the frame did anything a person can see in the end.** While the form was drawn,
  `PathLine` mounted and could report a forecast through `foresee`. Folded at once, it never
  mounts. If a template's forecast differed after settling, the check's action word (`create` /
  `append`) would differ too. Fallback: compare the check for a create-or-append template on #182
  and on this branch. If it differs, decide with the developer which is right, and change the
  spec's forecast paragraph to match.
- **Whether more tests than these six depend on the frame.** They were found by folding in
  `describe` and watching what failed. A test that passes either way by luck would not show.
  Fallback: the phase 2 verify step runs the whole UI suite with the wait added, and any further
  test is rewritten on the same rule: unpin first, or assert the folded view.
- **The how step's caret on a wide screen.** The first question takes the caret when a template is
  taken. Today it may get it during the frame. Fallback: "a template that asks draws the field
  open, gives it the caret" covers it. If it fails, the focus moves to an effect keyed on `templated`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Phase 1 rewrites tests only to read the settled page. Each rewritten test keeps its subject, and
its name stays unless the subject was the frame.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.
