# Review: The command palette

**Date**: 2026-12-30
**Status**: Partially addressed
**Scope**: PR #198, `git diff origin/main...HEAD` on `agent/command-palette` (`apps/ui`, `docs`, `CONTEXT.md`)
**Plan**: `docs/plans/done/command-palette.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/log.md`

---

## Overall

The implementation matches the plan and ADR 88. The fixed subject holds: commands are filtered by the
subjects live at opening, and looked up again after the box has closed. Two bugs, both about the
marked row while typing: a group with only refused matches can come first, so `⏎` does nothing while
a command that can be taken stands below it; and a list scrolled by the wheel stays scrolled as the
person types, leaving the marked row out of view.

Checked by reading, by the tests in `lib/command` and `components/command` (they pass), and by one
throwaway test for each bug, since removed. Not tried in a browser; `pnpm check` was not run.

---

## Bugs

### 1. A group whose only matches are refused can come first

`apps/ui/src/lib/command/listed.ts:194` — a group is ranked by its first row. Refused rows are last in
a group, so the first row is one that can be taken, unless every match in the group is refused. Then
the refused row ranks the group.

```
the list is being read, so Order is refused → type "or"
→ Here holds only Order (a prefix match), Go to holds Storage (a match within)
→ Here ranks first, Order is marked → ⏎ does nothing, though Storage can be taken
```

Reproduced against `narrowed`: it answers `[order], [go-storage]`. `actions.md` says `⏎` "takes the
closest match that can be taken", and the plan's As built says a group is not ranked by a refused row.
The existing test ("a refused one never standing for its group") only has a group with another match
that can be taken.

Fix: rank a group with no row that can be taken after every group that has one, and test that case.

### 2. Typing does not bring the marked row back into view

`apps/ui/src/components/command/CommandPalette.svelte:120` — the effect that scrolls reads only `at`,
the marked row's index. Typing always marks the first row, so where the first row was already marked
`at` stays 0 and the effect does not run.

```
open the box → wheel the list down, the first row still marked (at = 0)
→ type a letter that many rows match → at is still 0 → no scroll
→ the marked row is above the view, and ⏎ runs it unseen
```

A test confirmed that `scrollTo` is not called on typing with the first row marked. Narrowing to a list
short enough to fit hides it, so it shows on the first letters typed.

Fix: scroll to the top from `markFirst`, or have the effect depend on the marked key and the text typed.

---

## Design

None.

---

## Minor

### 3. Taking back a record disappears offline rather than being refused

`apps/ui/src/components/item/Item.svelte:251` — `take-back` is refused with "pool out of reach", but
`recordsOf` empties its records when the pool is out of reach, so the choices are usually empty and the
command is left out. The refusal is only seen while a route in flight is still offered. `actions.md`
says a command that cannot be taken is listed with why.

### 4. `shell.md` still gives settings as the only place for the theme

`docs/specs/shell.md:835` — "chosen in settings under *Appearance*". `settings.md` and `actions.md` say
it is also changed from any page, in the command palette. The plan lists `shell.md` among its specs.

### 5. A test's name claims more than it checks

`apps/ui/src/components/command/CommandPalette.test.ts:121` — "does not open over a dialog, nor signed
out" never signs out. The next test covers that, so only the name is wrong.

---

## Non-issues

- **Revoking a token asks nothing** — its button does not ask either, and the plan records it.
- **A row that goes while the box is open leaves nothing marked** — intended, so `⏎` never takes the row
  that moved into its place.
- **`heldCaret` beside the dialog's own focus return** — Chromium can give back the focus without the
  caret, as the comment says.
- **Manual's fields ignore a focus that goes into a dialog** — the focus comes back when the dialog
  closes, and moving on from there closes them as before.
- **`previous` and `next` are no longer motions** — the spec lists them, greyed at a list's ends.
- **`lasting` in Destinations, Templates and ProcessPage** — a page on its way out is still read by
  whatever lists every layer.
- **`[aria-modal="true"]` in `dispatch`** — a trigger tag's question is not a `<dialog>`, and the spec now
  says that no chord passes it.

---

## Resolution

1. **Fixed** in `32f70974`. A group with nothing that can be taken comes last once something is typed.
2. **Fixed** in `32f70974`. Marking the first row scrolls to it.
3. **Still open**, parked for the developer. The plan settled that a command with nothing to choose is not listed,
   and out of reach the shell cannot tell whether there is anything. `actions.md` now says so.
4. **Fixed** in `32f70974`.
5. **Fixed** in `32f70974`.
