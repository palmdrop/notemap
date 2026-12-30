# Command palette

**Date**: 2026-12-30
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/log.md`
**Closed**: 2026-12-30

---

## Goal

`mod+k` opens a box that lists every command that can be reached where the person is, says what each
one acts on, narrows as they type, and runs the one they take.

Depends on [commands everywhere](commands-everywhere.md): the catalogue, `on`, `motion`, and the
surfaces' commands.

---

## Decided with the developer

- **Commands only.** Captures are not searched here.
- **`mod+k`, at any width**, and while a field has the caret. It does not open over an open sheet or
  dialog, nor signed out. Pressed again it closes. There is no button for it on a phone. A narrow
  desktop window gets the same box near the top, not the phone's sheet from the foot.
- **Groups.** First the subject, headed by the capture's time and a short excerpt, or by how many are
  selected, or by the thing's name. Then the surface's own commands. Then **Go to**: queue, feed,
  log, capture and each settings section. Only what acts on the subject stands under its heading.
- **Typing narrows** by `@notemap/text`'s `search`. Groups stay whole, are ordered by their best
  match, and drop out when empty. The first row is the one marked, so `⏎` takes the closest match.
  No ordering by recent use.
- **A refused command is listed**, greyed, last in its group, with why. `⏎` on it does nothing.
- **Left out**: motions, `back`, and the palette's own command.
- **Each row shows its key** where it has one.
- **A second step.** A command may offer choices rather than a deed, for one of several things on
  screen or one of several values. Its label ends in `…`. Taking it lists the choices under the
  command's name, even where there is only one. With none, the command is not listed. What asks
  before acting asks after the pick. If such a command has a key, the key opens the box at that step.
- **`esc` goes back one step**, to the list with what was typed still there, then closes. So does
  backspace on an empty line in a step.
- **The subject is fixed when the box opens.** If it leaves the surface meanwhile, or the selection
  moves, its commands go. They are never offered for another capture.
- **The box closes before the command runs**, so a command that takes the caret keeps it.
- It is always called the **command palette**, in full: "palette" alone is the colours.

---

## Tasks

### Phase 1: what is listed, pure (no dependencies here)

- [x] Branch `agent/command-palette`, from `agent/commands-everywhere` until that has merged
- [x] `choices` as a third form of `Command`, beside a deed and a place
- [x] From the live layers: one entry per id, the top-most winning; what is left out; the groups and
      their order; refused last
- [x] Narrowing and ordering by best match, for commands and for choices
- [x] Tests for each rule above, a weak match in the first group against an exact one in Go to
      included
- [x] Commit

Verify: `pnpm --filter ui test` passes, and mutation over `lib/command` if the package is opted in.

### Phase 2: the box (depends on 1)

- [x] The box, its line and its list: arrows, `⏎`, pointer, the second step, `esc` and backspace.
      Named and announced to a screen reader as a combobox with grouped options, refusals included
- [x] Opened by a command of its own, published by the frame, with Go to beside it
- [x] A subject's heading, from the words notices already use for a capture
- [x] Tests: opened from a field, refused over a dialog and signed out, `tag`, `search` and `edit`
      keeping the caret afterwards, the subject leaving while it is open, narrow and wide
- [x] Commit

Verify: `pnpm check` passes. On a stage, with a row selected on the queue: `mod+k`, `dis`, `⏎`
discards the row named in the heading.

### Phase 3: commands with a second step (depends on 1, 2)

- [x] Access: revoke a token
- [x] Item page: cancel, undo or otherwise take back one of its routing records, as each allows
- [x] Queue: a refused capture's Copy, Edit and Delete
- [x] Theme; a list's order; the log's views
- [x] Buttons and choices call one definition of each deed
- [x] Tests: each asks where its button asks, and none is listed with nothing to pick
- [x] Commit

Verify: `pnpm check` passes. On a stage, revoking a token through the box asks what the button asks.

### Phase 4: docs (lands with the rest)

- [x] ADR 88: commands only, the fixed subject, and the second step rather than an entry per thing. A
      line in the ADR README
- [x] The specs listed above. `actions.md` no longer says that no palette exists
- [x] **Command palette** in `CONTEXT.md`, with "palette" alone listed to avoid for it
- [x] `docs/todo.md`: the command palette ticked, and rebinding keys added
- [x] Status, `docs/plans/done/`, links; commit

Verify: `pnpm lint` passes.

---

## As built

- **A group is ranked by its first row**, which is its closest match that can be taken. Ranked by a
  refused row, it would lead with a row `⏎` does nothing on.
- **A command on something other than the heading's subject** is under "Here", saying what it is on.
  The plan had no place for one.
- **The theme is published by the frame**, so it is on every page, not only on Appearance.
- **Taking back a record also offers Reinstate**, for one withdrawn while the item's page is open,
  since the page still draws it.
- **Revoking a token asks nothing**, as its button does not. The step that picks the token is the only
  one there is.
- **The box is a dialog of its own**, not `Sheet`, on the same veil and motion. It leaves without a
  motion, since it has to be gone before the command runs.
- **Fields under the box**: Manual's fields, open in place, used to close when the focus left them, and
  now stay for a dialog. A half-typed `+ tag` line still closes.
- **Commands read after their page had begun to go** threw in the destination, template and account
  pages and on the route page, once something read every layer at once. Each now holds its last value.

---

## Unknowns

- **Focus leaving a field.** Opening the box blurs the field under it, and some fields act on blur:
  the capture box's commands depend on the box being selected. Fallback: read what is listed before
  the box takes the focus, and give the focus back before running.
- **The browser's own `ctrl+k`.** Firefox and Chrome put it on their search bar. The page is
  expected to be able to take it. Fallback: raise another key with the developer.
- **The box's form.** `Sheet` already draws a dialog in the middle when wide, but titled and with a
  sheet's form on a phone. Fallback: a dialog of its own on the same veil, tokens and motion.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A new test must fail with its fix reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
