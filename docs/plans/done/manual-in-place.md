# Manual in place

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/shell/routing.md` (Manual), `docs/specs/shell/row.md`,
`docs/specs/shell/actions.md`, `CONTEXT.md` (Offer), `docs/adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md`
(an amendment, if agreed below)
**Closed**: 2026-12-26

Builds on PR #188 (`agent/manual-says-where`), which is not on `main` yet. Branch from `main` once
it has landed, or rebase onto it when it does.

---

## Goal

When wide, Manual on a queue or feed row, or on the item, opens its two fields in place, where the
mark's record line will stand. The keys are the sheet's keys, the offer hangs under the place line
as the tag line's does, and marking leaves the held row reading `✓ Vault  margins of p.12`. On a
phone, and from the route page, the record page and a batch, Manual keeps its sheet.

---

## Decided

These follow from the code and specs as #188 left them. Push back on any of them.

- **One component, two layouts.** `ManualFields.svelte` takes a prop for its in-place layout, as
  `TagSet` takes `field`, rather than a second component with the same state. The state, the rows
  (`lib/routing/manual.ts`), the keys and `markOf` stay shared. What differs is the markup, where the
  offer goes (in the flow in the sheet, hung in place), and `esc`, which in the sheet is the
  dialog's and in place is the fields' own.
- **The fields keep their names.** In place, the labels are `sr-only`, so `Where it went` and `Note`
  stay the accessible names, and tests find the fields the same way in either layout.
- **A taken place folds to the record line's words.** The sheet folds the place line to a button
  with `change`. In place it folds to the place in bold after the check icon, as the record line
  draws it, still a button that gives the line back. Until the note is marked, the fields read as
  the record line being written.
- **The hanging offer is one piece.** `TagSet` already does everything the place line's offer needs
  when wide: the anchor, the `offer` utility, the slide in and the pinned slide out, `grow` as it
  narrows, and `data-hangs` so the row's growth does not clip it (#189). That wrapper is pulled out
  of `TagSet` into a primitive, and both use it. Copying it into `ManualFields` would be the second
  near-copy that AGENTS.md says becomes one.
- **A walked row is brought into view in both layouts.** `ManualFields.walk` never scrolls. #189
  fixed this for the tag offer, and the place line has the same gap in the sheet today. The fix
  goes in with the in-place layout, since a hung offer of `max-h-72` needs it more.
- **Which width is decided at opening.** `width.wide` picks in place or the sheet when Manual is
  pressed, as `TagSet.open` picks the line or the tag sheet. One helper makes the choice, so every
  entry point agrees.
- **The hover icons go while it is open.** The queue row's Copy, Manual, Discard and Route are not
  offered while the row's Manual is open, as they are not while it is being edited. Their column
  stays held, so nothing moves.
- **Marking is the same call.** In place, marking goes through `manual()` in `lib/routing/quick.ts`.
  The status line says `manual` with `undo`, and the held row's record line ends in Undo, as today.
  It is still a direct call, not an outbox operation (`docs/todo.md`, "Manual offline").
- **The phone is already done.** The sheet opens tall on a phone since 647d5fc4 on #188's branch,
  whatever opened it, and `Manual.test.ts` checks it. Nothing here changes it.

### Every way in

| Entry point | Wide | Phone |
| --- | --- | --- |
| `m` on the selected row, rows view (queue, feed) | in place | sheet |
| `m` on the selected index line, which opens into its whole row | in place, in that row | sheet |
| A queue row's hover Manual icon (wide only) | in place, and selects the row (see below) | — |
| A row's or an index line's swipe-right shelf (phone only) | — | sheet |
| The item's bar Manual, and `m` on the item | in place, in its records' place (see below) | sheet |
| The route page's Manual (item foot when wide, `other` band on a phone) | sheet | sheet |
| The record page's Change (amend) | sheet | sheet |
| The batch header's Manual (`BatchManual.svelte`) | its own sheet | its own sheet |

`m` goes through `commandsFor` in `lib/command/item.ts`, which calls `quick.manual` today.
`Surroundings` gains a way for the surface to open Manual its own way, as it already has `tag`. The
list's `DrawnRow` gains `manual()` beside `tag()`. The item's own surface passes its own.

---

## To design with the developer

1. **Does opening Manual in place select the row?** Today a hover Manual on an unselected queue row
   opens the sheet. Once it is marked, the row leaves at once, since only the selected row is held.
   In place, that means the fields close and the row slides out, so the record line the idea is
   about is never seen.
   *Recommended: yes.* Opening Manual in place on a row selects it. The row is then held with its
   record line and Undo, as `m` on the selected row gives today, and `esc`, `j`/`k` or another row
   let it go. This makes the hover Manual act differently from the hover Discard, which still acts
   without selecting.

2. **What does leaving the fields do?** The tag line closes on blur and takes nothing, because a
   name half-typed is not a decision. Here, a stray click would also lose a note.
   *Recommended: follow the tag line.* Focus leaving both fields, or the row losing the selection,
   closes them and takes nothing. `⇥` from the place line to the note and `⇧⇥` back are not leaving.
   This also means only one row can have Manual open, so no shared "open on which item" state is
   needed. If the answer is "stays open", the plan gains that state, like `swiped`, so that two
   rows cannot both be open.

3. **One line or two?** At 900px the row's body is around 350px once the menu, the time column and
   the held hover column are taken off (`--spacing-menu` 15rem, `--spacing-time` 3.75rem). That is
   tight for a place line and a note side by side.
   *Recommended: one line at the tag line's height and `text-small`: the check icon, the place line
   at a fixed width, and the note taking the rest. The note wraps under the place line where there
   is not room for both.* The stage check in phase 2 settles whether the wrap is good enough.

4. **The item view.** The developer's idea and the session's take both include it. But the item's
   Manual moves on to the next item once marked (`Item.svelte`, `moveOn`), so the mark is never
   drawn there either way. The gain is only that the item's words stay in view rather than under a
   dialog.
   *Recommended: include it, when wide, in the place its records box takes, styled as one of that
   box's rows.* One rule, "when wide, Manual opens where its record will be", is easier to learn
   than per-surface rules. The route page keeps its sheet: its item column says where the item went
   in one fact line, not a box of records, and its Manual sits at the foot beside Discard. If the
   developer would rather keep the item's sheet, phase 3 is dropped.

5. **Where is a refusal said?** In the sheet, a refusal (a destination retired meanwhile) is said
   inside the sheet, and the sheet stays open. In place, actions.md's rule applies: "What a command
   could not do is said in the status line, never under the row." That rule exists because a deed a
   key took may have no row on screen. Here the row is on screen and holds the caret.
   *Recommended: the fields stay open, holding what was typed, and the reason is said in red under
   them, as the sheet says it.* actions.md's rule is reworded to cover what a command does at once,
   and not a field that is still open. "Pool out of reach while open" is said in the same place,
   and nothing can be marked until the pool answers.

6. **The words.** The routing spec says "suggestions" for the place line's list. In `CONTEXT.md`,
   **Suggestion** is an enrichment's output, and **Offer** lists "suggestions" under _Avoid_.
   *Recommended: widen **Offer** to cover the list a Manual place line holds out, and say "offer" in
   routing.md's Manual section.* No new term for the layout: the specs call it "in place", as they
   already do for a template that asks in the quick sheet.

7. **An ADR, or a note on 72?** ADR 72 put processing in a quick sheet and superseded ADR 46's strip
   on the selected row. Manual in place brings back part of a decision made in the row, wide only.
   *Recommended: a dated amendment on ADR 72*, as its 2026-12-15 one is, saying that when wide
   Manual opens in place on a row and on the item, and why: it is two fields, not a route in steps.
   ADR 72's phone-first reasons are why the sheet stays on a phone.

8. **Amend in place?** The record page's Change could open the same fields over the record's facts.
   *Recommended: not in this plan.* The record page is its own surface, and the sheet there is not
   covering anything a person is reading.

---

## Tasks

### Phase 0: branch

- [x] Branch `agent/manual-in-place` from `main` once #188 has landed.

### Phase 1: the fields in place (no dependencies)

- [x] Pull the hanging offer out of `TagSet.svelte` into a primitive under
      `components/primitives/controls/` (name to settle in review). It owns the anchor, `offer`,
      `hung`/`unhung`, `grow` on change and `data-hangs` with its removal on outro. `TagSet` uses it,
      unchanged in behaviour.
- [x] `ManualFields.svelte` takes the in-place layout: one line as answered in question 3, labels
      `sr-only`, a short placeholder, the offer hung from the place line through the new primitive,
      and the place folding to the record line's words.
- [x] In place: `esc` in either field closes the fields, taking nothing, and goes no further, as
      `TagSet` stops it. Leaving them is as answered in question 2. An `onclose` prop says so.
      Focus goes to the place line on opening, with no `caretFollows` check, since in place is wide
      only.
- [x] Both layouts: a walk by `↑↓` brings the walked row into view, as #189 did for tags.
- [x] Refusal and pool out of reach are said under the fields in place (question 5).
- [x] Tests, beside the component (`ManualFields.test.ts`): the in-place layout's keys (`⏎`/`⇥`
      take and move to the note, `⏎` in the note marks, Ctrl+`⏎` marks from the line, an empty line
      is by hand), `esc` closes and calls nothing, leaving closes, the taken place folds and gives
      the line back, the offer carries `data-hangs` and drops it going out, a walk brings its row
      into view in both layouts. `TagSet.test.ts` stays green untouched.
- [x] Commit

Verify: `pnpm --filter @notemap/ui test`, then `pnpm check`. Revert the reveal and watch the
reveal test fail, then restore it.

### Phase 2: the row (depends on 1)

- [x] `Row.svelte` holds whether its Manual is open, draws the in-place fields after the tags where
      `Routing` would stand, and exports `manual()`. Wide opens in place, and a phone calls
      `quick.manual`. The choice lives in one helper shared with the item's own surface.
- [x] `DrawnRow` gains `manual()`. `commandsFor` takes the surface's way to open Manual through
      `Surroundings`, and `listing.svelte.ts` passes `drawn[current.id]?.manual()`.
- [x] The hover Manual icon opens in place and selects the row (question 1). The swipe shelf keeps
      `quick.manual`.
- [x] The fields close when the row loses the selection, as `editing` does. The hover icons are not
      offered while they are open.
- [x] Tests (`List.test.ts`, `Queue.test.ts`): `m` on the selected row when wide opens the fields
      in the row and no dialog. Marking leaves the held row reading the place and the note, with
      Undo. `esc` closes them and the row stays selected, and a second `esc` deselects. The hover
      Manual on an unselected row selects it and opens in place. On a phone `m` and the shelf open
      the sheet. An index line's selected row opens in place on `m`. The tests that now reach the
      sheet through `markInSheet` after a wide `m` (`List.test.ts` "a held row marked manual…",
      "…words of its own…", `Queue.test.ts` "manual says so…", "when wide a hovered row offers
      Manual…") move to the in-place fields. `testing/manual.ts` gains the in-place counterpart.
- [x] Commit

Verify: `pnpm check`. `agent stage agent/manual-in-place`, then at 900px and at 1440px mark a queue
row by hand, to a destination and to words of its own, with and without a note. Check that the offer
on the last row of the queue is not clipped, and that a feed row already routed opens below its
record lines.

### Phase 3: the item (depends on 2; dropped if question 4 says sheet)

- [x] `Item.svelte`, when wide, opens the fields in place in its records' place, as one row of its
      box, through the helper from phase 2. Once marked it moves on, as now. On a phone the sheet
      opens with `moveOn`, as now.
- [x] Tests (`Item.test.ts`): Manual and `m` when wide open in place with no dialog, and marking
      moves on with the next item's bar saying `Manual: …` with Undo. `esc` in the fields closes
      them, and a second `esc` leaves the item. On a phone the sheet opens. The existing `manual()`
      helper's callers are moved to whichever they now reach.
- [x] Commit

Verify: `pnpm check`. On the stage, mark an item from its page when wide and on a phone.

### Phase 4: docs (depends on 1–3)

- [x] `docs/specs/shell/routing.md`, Manual: when wide, on a row and on the item, Manual opens in
      place. Its layout, its `esc`, its leaving, and where a refusal is said. The sheet stays for a
      phone, the route page, Change and a batch. "Suggestions" becomes "offer". Header date.
- [x] `docs/specs/shell/row.md`: the body's order gains the Manual fields where the record lines
      stand. The selected row's "nothing is drawn under it" is reworded so the open fields are not
      a contradiction. The held row, the item's records box, and the bar's Manual each get their
      in-place form.
- [x] `docs/specs/shell/actions.md`: the decisions paragraph and "Where each is drawn" say in place
      when wide. The hover icons are not offered while Manual is open. The rule that "what a command
      could not do is said in the status line" is reworded as answered in question 5.
- [x] `CONTEXT.md`: **Offer** widened (question 6).
- [x] ADR 72 amendment (question 7). `docs/adr/README.md` is unchanged: its **Changed by** lists
      later ADRs, and a dated amendment, as 2026-12-15's, has no line there.
- [x] Commit

Verify: `pnpm lint`, which checks the plan's links and the Map. Read each changed paragraph against
what phases 1–3 built.

---

## Unknowns

- **Anchoring inside the item's records place.** The `offer` utility needs a positioned container.
  `Item.svelte`'s column is not one today. Fallback: make the records' place `relative`. Where a
  browser cannot anchor, the offer hangs from the start of the fields' row, as the tag offer does.
- **Room at 900px** (question 3). If the note wrapping under the place line still reads badly on the
  stage, the fallback is two stacked lines when the window is below `--breakpoint-full`, and one line
  at and above it.
- **Focus after `esc`.** The tag line drops focus to the body when it closes, and the keys still
  reach the list. The fields in place do the same. If a screen reader loses its place, the fallback
  is focusing the row's stamp, which is already a button.
- **A touch on a wide touchscreen.** `Holding` starts on any non-mouse pointer, so a long press in a
  field could select the row for a batch. The tag line has the same exposure today. It is checked on
  the stage, and fixed in `Holding` only if it happens.
- **jsdom lays nothing out.** Tests can check `data-hangs`, the anchor's name and `scrollIntoView`
  being called. They cannot check that the offer is not clipped. That is the stage's job in phase 2.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

jsdom's window is 1024px wide, so the UI tests run wide by default: every existing test that presses
`m`, or a row's or the item's Manual, now reaches the fields in place, and each is either moved to
them or set narrow deliberately to keep covering the sheet. Each new test is watched failing with its
change reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
