# Review: Manual in place

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` on `agent/manual-in-place` (PR #190): `apps/ui/src/components/quick/ManualFields.svelte`, `apps/ui/src/components/primitives/controls/Hanging.svelte`, `apps/ui/src/components/item/{Row,Item}.svelte`, `apps/ui/src/lib/routing/quicking.svelte.ts`, `apps/ui/src/lib/command/item.ts`, `apps/ui/src/components/list/listing.svelte.ts`, `apps/ui/src/lib/motion/growing.svelte.ts`, TagSet/Question, tests, docs
**Plan**: `docs/plans/done/manual-in-place.md`
**Spec**: `docs/specs/shell/routing.md`, `docs/specs/shell/row.md`, `docs/specs/shell/actions.md`, `CONTEXT.md`, `docs/adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md`

---

## Overall

The plan is built as decided. One component with two layouts, one width check at opening
(`quick.manualIn`), the offer pulled out into `Hanging`, the walk brought into view in both
layouts, and refusals said beside the fields. The specs, CONTEXT's **Offer** and the ADR 72
amendment describe what landed. `pnpm --filter @notemap/ui test` is green (2008 tests). Two real
defects sit outside what jsdom can see. Leaving the fields is detected on `focusout`, and the folded
place button is not shielded from it, so in browsers that do not focus a clicked button, pressing
it closes the fields. On the item, the fields take the caret with `preventScroll`, so on a long
item they open below the fold.

---

## Bugs

### 1. Pressing the folded place closes the fields in Safari, Firefox on macOS, and on an iPad

`ManualFields.svelte`, `onfocusout` and the in-place fold button
(`aria-label="Change where it went: …"`). Safari, Firefox on macOS and iPadOS do not focus a
button when it is clicked or tapped. Mousedown therefore moves focus to the body or to a focusable
ancestor, not to the button.

```
place taken → caret in the note → press the folded place
→ mousedown: note blurs, relatedTarget not inside the fields → setTimeout(0) queued
→ timeout fires before mouseup/click (human press ≫ 0 ms) → activeElement outside → onclose()
→ fields unmount → click never reaches change()
```

The caret is in the note whenever the place is folded (`take()` focuses it), so in those browsers
the line cannot be given back by pointer at all. An iPad in landscape is wide, so it gets the
in-place layout. Chrome on desktop works because it focuses the button, and the test uses
`fireEvent.click`, which moves no focus, so neither catches it. The offer's rows avoid this only
because `Walked` prevents the default on `mousedown`.

Fix: prevent the default on the fold button's `mousedown`, as `Walked` does. The caret stays in the
note until `change()` moves it to the line.

### 2. On the item, the fields can open off screen with the caret in them

`ManualFields.svelte` `onMount`: `(taken === undefined ? line : noting)?.focus({ preventScroll: true })`.
This now runs in place too. That is right in the sheet, which is a dialog, but not in place. On the
item, the fields are drawn under the words, the tags and the records box (`Item.svelte`, after
`<Routing boxed>`), and the bar that opens them is fixed at the foot of the pane. For a long
capture, the bar's Manual or `m` puts the caret in a field below the viewport, and the hung offer
with it. The person types into something they cannot see. The same can happen on a selected row
near the bottom of a long list, since the fields add a line under it.

Fix: in place, bring the fields into view on opening (`scrollIntoView({ block: "nearest" })` on the
fields' container once focused). Check on the stage at 900px with a long item.

---

## Design

None.

---

## Minor

### 3. The routing spec says a batch uses the quick route sheet

`docs/specs/shell/routing.md`, Manual: "Everywhere else Manual opens the quick route sheet in its
Manual mode: on a phone whatever opened it, from the route page, and in a batch". A batch opens
`BatchManual.svelte`, its own sheet over the outbox, and the plan's table says "its own sheet".
Drop the batch from that sentence, or say it is a sheet of its own.

### 4. Pressing the item's Manual again while the fields are open empties them

`Item.svelte`: the bar's Manual takes focus on mousedown, so `onfocusout` closes the fields. The
click then sets `placing = true` again, and a fresh `ManualFields` mounts with what was typed gone.
As designed, leaving takes nothing, but a second press of the button that opened the fields
reading as "start over" is surprising. Worth a look on the stage. Neither a toggle nor a no-op
needs new state.

### 5. The item's fields stand above the records' asking or offline line

`Item.svelte`: the `placing` box is drawn after `<Routing boxed>` but before `aboutRecords` (the
asking mark, `offline; records when the daemon answers`, a refusal in red). The spec says "under
its records box". When records are being read or are out of reach, the fields end up between the
box and what is said about it.

### 6. A narrowing window leaves the fields open in place

`Row.svelte` and `Item.svelte` decide the width only at opening (`quick.manualIn`), as the plan
says, but `placing` does not watch `width.wide`. A window narrowed past the breakpoint while the
fields are open keeps the wide in-place layout on a phone-width row. This is unlikely to fire, and
the tag line has the same exposure.

### 7. The plan's ADR README task is checked but nothing changed

The plan's phase 4 says "ADR 72 amendment (question 7), and its line in `docs/adr/README.md`". The
README's row for 72 is unchanged. The 2026-12-15 amendment has no line there either, so leaving it
out matches how the README treats amendments, and the plan's wording is what is off. Either way,
the tick says something that did not happen.

### 8. "A second `esc` leaves the item" is untested

The plan's phase 3 lists it. `Item.test.ts` checks that the first `esc` closes the fields and that
the page does not move on, but never presses a second.

---

## Non-issues

- **`busy = $bindable(false)` written to by `ManualFields` when not bound** (Row, Item): Svelte 5
  lets a prop with a fallback be reassigned locally, and `Manual.svelte` binds it to disable its
  foot.
- **`setTimeout` in `onfocusout`**: `take()` and `change()` swap the focused element, and their
  focus lands in a microtask, so the timeout sees the new field. Without it, every `⏎` on the line
  would close the fields.
- **`moveOn()` evaluated in the item's Manual command even when wide**: it only captures where to
  go, and has no side effect.
- **TagSet's field offer losing its transitions**: they returned `{}` for a field before, so
  nothing changed.
- **The hover Manual selects the row while the hover Discard does not**: decided in question 1,
  and the actions spec says so.
- **`listing`'s `manual` falling back to the sheet when the row is not drawn**: the same shape as
  `tag`, and the only way to reach an item with no row on screen.
- **A refusal said under the fields rather than in the status line**: question 5, with actions.md
  reworded to match.

---

## Resolution

Resolved 2026-12-26, on the same branch.

1. Fixed in b7b5cac1. The fold button prevents the default on `mousedown`; a test checks the press is cancelled.
2. Fixed in b7b5cac1. In place, the fields container is scrolled into view (`block: "nearest"`) once focused; a test checks it. Still to look at on the stage at 900px with a long item.
3. Fixed in b7b5cac1. Batch dropped from the sentence; it now says a batch has a sheet of its own.
4. Won't fix. Leaving takes nothing, as question 2 decided, and the press is a leave followed by an open. Making it a toggle or a no-op means telling the bar's press apart from any other leave; worth deciding on the stage rather than guessing.
5. Fixed in b7b5cac1. The fields now follow `aboutRecords`; routing.md says "under its records box and what is said about them".
6. Won't fix. Width is decided at opening, as the plan says, and the tag line has the same exposure.
7. Fixed in b7b5cac1. The plan's task now says README is unchanged and why.
8. Won't fix. The second `esc` belongs to the layout's header (`ItemHead`), which `Item.test.ts` does not render; the existing "esc leaves the editable shape" test says the same. The first `esc` stopping propagation is checked in `ManualFields.test.ts`.
