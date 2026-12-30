# Commands everywhere

**Date**: 2026-12-30
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/row.md`, `docs/specs/shell/capture.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/log.md`, `docs/specs/shell/settings.md`
**Closed**: 2026-12-30

---

## Goal

Every deed the web shell offers on one clear subject is a command with an entry in one typed
catalogue. Its key and its button both read that command, a batch's deeds included. No tooltip
spells a key by hand.

This prepares the shell for the [command palette](../command-palette.md), and for rebinding keys
after it. It draws no palette and no settings page.

---

## Decided with the developer

- **The catalogue replaces the bindings table.** It is static: per id a name, a group (a heading for
  people, not a rule), and a default chord where there is one. Two flags sit there too: `motion`
  (moves through a surface or marks; the palette will leave it out) and `fixed` (never rebindable).
  Deeds stay published by surfaces, as ADR 47 has it: no closure moves into the catalogue.
- **An id outside the catalogue is a type error**, in `publish`, `commandOf` and `chordFor` alike.
  The catalogue's name is the label unless a surface gives another.
- **No clash rules.** The same key may name different commands. The innermost live one wins, as now.
  Nothing declares which contexts meet.
- **One `back`, one `commit`.** `close`, `deselect` and both `back`s become `back`. `save`,
  `capture` and `route` become `commit`, each surface giving its own label. Both are `fixed`.
- **Two ids that mean two deeds are split.** Writing in the capture box is no longer `edit`, and
  History is no longer `open`. Each keeps the key it has, so `e` and `o` are the two default keys
  shared on purpose.
- **A batch's deed is the same deed.** It has the same id and key as one row's: `r`, `m`, `D`, `u`,
  `t`. What is asked today is still asked, and Undiscard is still sent at once. One row's commands
  stay unpublished while rows are marked.
- **`t` on a batch opens the tag sheet**, wherever the cursor stands, as the header's Tag does. A
  marked row's own `+` still opens in place by pointer.
- **A command says what it acts on**, `on`: a capture, a batch, or a named thing such as a routing
  record, a destination, a template or an account. A command about the surface itself has none.
- **New commands get no default key.**

---

## Tasks

### Phase 1: the catalogue (no dependencies)

- [x] Branch `agent/commands-everywhere`
- [x] The catalogue takes the place of `BINDINGS`, and ids are typed from it
- [x] `back` and `commit` merged; the capture box's write and the item's History split off
- [x] Every label stands alone, in sentence case: "Show as index" / "Show as timeline" rather than
      "view"
- [x] `on` added to `Command`, and set by `commandsFor`
- [x] A test holds the shared default keys to the two pairs named above. Another fails on a
      catalogue entry nothing in the shell publishes
- [x] Commit

Verify: `pnpm check` passes. Every existing key does what it did: the command, list, queue, feed,
item and route page tests pass with changes to ids and labels only.

### Phase 2: buttons read commands (depends on 1)

- [x] `Row`'s hovered buttons and the swipe's take their deeds from `commandsFor` for their own row,
      which is often not the selected one
- [x] One helper spells a tooltip from a label and an id. It replaces every hand-written key:
      `Row`, `Header`, `Morph`, `Bell`, `ItemHead`, and `BarAction`'s own copy
- [x] A refusal greys the button wherever the command is drawn
- [x] Commit

Verify: `pnpm check` passes. No `title` in `apps/ui/src` contains a key in brackets. Changing one
default chord in the catalogue changes its key and its tooltip together, shown by a test.

### Phase 3: batches (depends on 1)

- [x] The batch's deeds are published as commands with `on` naming the batch. `BatchDeed` goes, and
      the header and the phone's bar draw from the commands
- [x] `t` opens the tag sheet; `markCommands`' own `tag` goes
- [x] Select all is a command
- [x] Tests: each key on a batch, the question before a batch Discard, `t` with the cursor off the
      marked rows, and one row's commands absent while marking
- [x] Commit

Verify: `pnpm check` passes. With three rows marked, `D` asks "Discard 3 items?" and Back keeps the
marks.

### Phase 4: the surfaces that publish little or nothing (depends on 1, 2)

Each button below becomes a drawing of a published command. Whatever asks first today still asks.

- [x] Record page: Item, Save as template, Cancel, Change, Undo, Withdraw, Reinstate, open at the
      destination, Copy path
- [x] Item page: Undo of a standing manual mark. The editable shape: Attach
- [x] Route page: Discard, Manual, taking back what was just routed
- [x] Lists and log: Clear filters
- [x] Capture box and page: Attach, Clear
- [x] Notices panel: Clear
- [x] Settings: New destination, New template, New account, New token, Sign out; the open
      destination's Check, Retire and Delete; the open template's Check and Delete; the open
      account's Remove; the server's check; storage's reclaim; a form's Save and Cancel as `commit`
      and `back`
- [x] Commit

Deeds on one of several things with none selected (revoke one token, undo one of an item's records,
a refused capture's Copy, Edit and Delete), and choices of a value (theme, order, a log view), are
**not** here. They need a second step, which the palette's plan adds.

Verify: `pnpm check` passes. On each surface above, a test finds its commands published, runs one,
and sees what the button does.

### Phase 5: docs (lands with the rest)

- [x] ADR 87, extending ADR 47: the catalogue and why it holds no deeds; `back` and `commit`; a
      batch's keys; `on`. It says plainly that ADR 47's claim that a settings page needs no new seam
      was wrong. A line in the ADR README
- [x] The specs listed above, and **Command** and **Binding** in `CONTEXT.md`
- [x] Status, `docs/plans/done/`, links; commit

Verify: `pnpm lint` passes, and no spec still says that a batch's deeds are not reached by a key.

---

## As built

- **The three unknowns.** A form's `commit` and `back` took no special handling: the form's bar
  publishes Save, and the page's head publishes the way out. No caller looks up `back`. The test for
  an unpublished entry reads the source for ids, which is the fallback.
- **A page's head publishes its way out as `back`.** The specs and the tooltips already said `esc`
  leaves a record, the capture page and settings, and nothing listened there.
- **`edit` is published on an open destination and template too**, which the list in phase 4 leaves
  out, so `e` opens the form.
- **A command keeps its key wherever it is published**: `D` and `m` work on the route page, `o` on a
  record's page, and `t`, `e` and `mod+⏎` on the capture page.
- **`]` on the route page is Next item once the item is routed**, as the button's tooltip said.
- **Disable and Enable are two ids**, `retire` and `unretire`, since the catalogue's name is the
  label. An account's Remove is `delete`.
- **Clear is published on the capture page alone**, while it says a draft was kept, which is where its
  button is. The box draws no Clear.
- **A head names what `esc` does** where that is not its way out: the route page closes the words'
  box first.
- **Not commands**: a new token's Create, and a minted token's Copy and Done; the filter panel's
  Reset, which the surface's own `clear-filters` stands for; and the links in the routed state.
- **A refusal is now said in settings** where a control was only disabled: on the row's line, or in
  the button's title.
- **`apps/ui/src/testing/dom.ts` keeps its own copy of the key handling.** As a setup file, it cannot
  import `take`, whose router the tests replace.

---

## Unknowns

- **A form's `commit` and `back`.** Settings forms may handle these keys themselves or guard leaving
  their own way. Fallback: leave a form's keys as they are and publish nothing for it, saying so in
  "As built".
- **`back` across surfaces.** Merging ids changes which command `commandOf("back")` finds where two
  layers are live. Fallback: the caller takes its own command rather than looking one up.
- **An unpublished entry.** Whether a test can see every publisher without mounting each surface.
  Fallback: check the ids used in source.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A new test must fail with its fix reverted. `apps/ui/src/testing/dom.ts` carries its own copy of the
layout's key handling, and has to keep matching it.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
