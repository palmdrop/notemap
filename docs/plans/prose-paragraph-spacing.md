# Paragraphs in a capture are spaced apart

**Date**: 2026-12-23
**Status**: In progress
**Spec**: `docs/specs/shell.md`
**Closed**:

---

## Goal

> Two paragraphs in rendered prose are separated by one line of body text, with no space above the first block or below the last.

---

## Tasks

- [x] Create the branch `agent/prose-paragraph-spacing` _(2026-12-23)_
- [x] Find why `rendered`'s block spacing draws nothing: it sets `margin-top` to `--text-body--line-height`, a unitless ratio (1.35), which is an invalid length and is dropped, leaving the reset `margin: 0` _(2026-12-23)_
- [x] Multiply it by `--text-body` in `utilities.css` _(2026-12-23)_
- [x] A test that reads the rule and fails on a bare ratio _(2026-12-23)_
- [x] Say it in the shell spec's Content section _(2026-12-23)_
- [x] `git commit`
- [x] One line of body text is a token, `--spacing-line`, used by the prose spacing, the tag
      line's place in `TagSet` and the reserved height in `Preview`, which had the same bare ratio
      and drew nothing _(2026-12-23)_
- [x] The token test refuses a line height standing as a length _(2026-12-23)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

jsdom does no layout, so the test reads the rule that does the spacing.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
