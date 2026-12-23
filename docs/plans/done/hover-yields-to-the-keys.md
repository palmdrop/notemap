# The hover gives way to the keys

**Date**: 2026-12-23
**Status**: Done
**Spec**: `docs/specs/shell/actions.md`, `docs/specs/shell/row.md`
**Closed**: 2026-12-23 — `todo.md`'s queue row unfocused but still highlighted

---

## Goal

> On a wide window, after a key, no queue or feed row is drawn as under the pointer until the
> pointer really moves. A row on its way off the list is never drawn as selected. So the
> selected row is the only row that looks like where you are.

Verified on a stage of `main` at f66c9a54 (2026-12-23). After a route in steps, or an item left by
Escape, the pointer rests over another row. That row draws its hover: the `bg-hover` tint
(`#f8f8f8`, beside the selected row's `#f1f1f1`), Copy, Manual, Discard, Route, the circle and
`+ tag`. It keeps all of that while `j`/`k` and every key act on the selected row. This is the todo's
"unfocused in queue, but still highlighted". Chromium sends pointer-enter events when the layout
moves under a pointer that has not moved, so arriving is enough to draw it.

Also verified: after a route, the departing row keeps its selected tint for the length of its exit
transition, about 2s. For that time two rows read as selected.

Everything here is in `apps/ui` and the shell specs. `/v1`, the client and core do not change, and
nothing stored changes.

Decided with the developer on 2026-12-23:

- The fix is local. The four owners of where you are drawn (`listing.selected`, the queue's
  `atCapture`, each row's `pointed`, `lastOpened`) stay as they are.
- After a key, a row under the pointer draws exactly like one with no pointer over it.
- One rule for whether the keys are in use. `modality.keys` ends on real pointer movement as well
  as on a press. The marking cursor's outline follows the same rule.
- The departing row's tint is part of this change.

---

## Tasks

### Phase 1: the hover gives way to the keys

Depends on nothing.

- [x] Create branch `agent/hover-yields-to-the-keys`
- [x] `lib/input/modality.svelte.ts`: the keys stop being in use on real pointer movement as well
      as on `pointerdown`. A pointer event sent because the layout moved under a still pointer is
      not movement.
- [x] `components/item/Row.svelte`: while `modality.keys`, a row on the queue or the feed draws no
      hover. That covers the tint, the hover boxes, the circle, and the `+ tag` a hovered row
      offers. A row that was pointed when the keys took over gets its hover back once the pointer
      moves, without leaving and re-entering it.
- [x] Tests, each seen failing with its fix reverted:
  - `modality.svelte.test.ts`: real movement ends the keys being in use. A pointer event at the
    same coordinates does not.
  - `Queue.test.ts`: a pointed row loses its hover, both tint and boxes, after `j`. It gets the
    hover back on a pointer move.
  - `Feed.test.ts`: the same for the feed's Copy.
- [x] Specs: `actions.md`, in the bullet on a queue row under the pointer (about line 41) and in
      the tints paragraph (about line 184). `row.md`, at the row under the pointer (about line 59).
      They say that hover is offered while the pointer is in use, that a key takes it away until
      the pointer moves, and what counts as moving.
- [x] Remove the todo entry: "there is a bug where items is sometimes unfocused in queue…"
- [x] `pnpm check`
- [x] Verify on stage. Run `agent stage agent/hover-yields-to-the-keys` and repeat the reproduction:
      `j j`, `r`, More options, pick To the vault, `mod+enter`, Escape, with the pointer left where
      the template was. Expected: no row has `bg-hover` and only the selected row has
      `bg-picked`. Moving the pointer brings the hover back.
- [x] `git commit`

### Phase 2: a departing row is not drawn selected

Depends on nothing. Phase 1 first only because it is the bug as reported.

- [x] Find where a row leaving the list keeps its last props during its exit transition: `Row`
      itself, or the `{#each}` in `List.svelte`. Make the row draw as unselected from the moment
      it leaves.
- [x] Test, seen failing with its fix reverted. If jsdom cannot observe a row during its exit
      transition, this item is checked on stage alone, and the PR says so.
- [x] Specs: `row.md`, where the held row is let go of. A row leaving the list is drawn as
      unselected while it goes.
- [x] `pnpm check`
- [x] Verify on stage. Route the selected row from the quick sheet, wait out the window, press
      `k`. Expected: exactly one row has `bg-picked` at +0.35s.
- [x] `git commit`

---

## Unknowns

- **What counts as real movement, across browsers.** Chromium's layout-driven pointer events
  repeat the last coordinates. Whether Firefox and Safari send them, and with what, is not known.
  Approach: movement is a change in screen coordinates since the last pointer event. Fallback, if
  some browser reports a layout-driven move with changed coordinates: a small distance threshold.
- **Whether jsdom can tell a moved pointer from a still one.** `fireEvent.pointerMove` may carry
  no coordinates, or no `PointerEvent` at all. Fallback: dispatch a `MouseEvent`-backed event
  with explicit `screenX`/`screenY` from `$testing/dom`.
- **Where the stale selected tint comes from.** It is most likely the outroing block's paused
  effects holding `selected={true}`. If the fix needs the transition itself to strip the tint,
  that is a change to `List`'s motion, and it goes to the developer before it lands.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The stage reproduction drives a headless Chromium over CDP. The developer's driver for it was
`/tmp/a-verify/driver.mjs`. It is not in the repo, so ask before relying on it.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
