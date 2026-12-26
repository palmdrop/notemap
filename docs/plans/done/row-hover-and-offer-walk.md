# A row's circle moves nothing, its tag offer is never clipped, and the walk stays in view

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/shell/actions.md`, `docs/specs/shell.md`, `docs/specs/shell/tagging.md`
**Closed**: 2026-12-26

---

## Goal

On a wide window, hovering any row, including a short one under a month or year band, does not
change its height. A row's tag offer is never clipped by the row it hangs from, so moving the
pointer over it holds the row's hover steady. `↑↓` and `⇥` in a tag offer keep the walked row in
view.

---

## What was found

Reproduced on a stage of `main` (b9707e10) in headless Chromium driven over CDP:

- **A dated stamp is taller than `--spacing-row`.** Since the date bands, a row under a month or
  year band stacks `SEP 03` over its time. Its rail needs about 104.5px with the hover circle, and
  `--spacing-row` is 84px. A short dated row grew from 89 to 105.5px on hover, which breaks
  `actions.md`'s promise that the circle showing on hover moves nothing. These rows are most often
  the first under a band.
- **A row clips its own offer while it grows.** `grow()` animates the row's outer box with
  `overflowY: clip`. The tag offer is absolutely placed inside the row and hangs below it, so any
  growth cuts it off at the row's bottom edge. The pointer is then over the next row, not the
  offer, so the row loses its hover, shrinks, the clip lifts, the pointer is on the offer again,
  and the loop repeats on every pointer move. Meanwhile the row never reaches the height its
  circle needs.
- **The walk does not scroll.** `walk()` in `TagSet.svelte` moves the mark but never scrolls the
  offer's `max-h-72` panel. The filter panel's own walk already scrolls its walked row into view
  with `block: "nearest"`.

Each fix stands alone. The first removes the most common trigger of the loop, and the second
removes the loop for every other height change, such as a tag line wrapping.

---

## Decisions

1. **How a dated row holds its circle's room.** *Confirmed 2026-12-26.* When wide, the rail
   always holds the circle's slot, drawn invisible until hover. The room then follows whatever
   stamp is drawn, and no token has to know how many lines a stamp has. A short dated row stands
   about 16px taller at rest than it does now (105.5px rather than 89px).
2. **What a row with an open offer does when its height changes.** *Confirmed 2026-12-26.* It
   takes the new height at once rather than growing into it, as an exception named in
   `shell.md`'s "a row that changes height in place grows or shrinks into it". Rows with no open
   offer grow as they do now.

---

## Tasks

### Phase 0: Branch

- [x] Work on `agent/row-hover-and-offer-walk` in the worktree `../notemap-ui-investigate`. _(2026-12-26)_

### Phase 1: The walk scrolls

Depends on nothing.

- [x] `walk()` in `TagSet.svelte` brings the walked row into view within the offer's panel, the
  nearest way, once the mark is drawn. This also covers the answers of an asked field
  (`Question.svelte`), since they share the walk.
- [x] Test in `TagSet.test.ts`: walking past the panel's first row scrolls the walked option into
  view. Revert the fix and watch the test fail.
- [x] `tagging.md` says the walk keeps the walked row in view.
- [x] Verify: `pnpm --filter ui test`, then `pnpm check`.
- [x] `git commit`: `fix(ui): walking a tag offer keeps the walked row in view`.

### Phase 2: A row's room for its circle

Depends on decision 1.

- [x] When wide, and where the row can be selected, the rail holds the circle's room whether or
  not it is hovered. Hover only shows the circle. Check that `--spacing-row` and its comment in
  `tokens.css` still say something true, and change or remove them.
- [x] Phone and marking are unchanged: the circle already shows there for every row while
  marking.
- [x] Test in `Row`'s or `List`'s tests: a dated row that is not hovered already holds the
  circle's room. It must fail with the fix reverted.
- [x] `actions.md:198` says what holds the room, in words true for a two-line stamp.
- [x] Verify: `pnpm check`. Then stage the branch, rerun the hover probe on a short dated row, and
  confirm its height does not change on hover.
- [x] `git commit`: `fix(ui): a dated row holds its circle's room, so hovering moves nothing`.

### Phase 3: A row never clips its own offer

Depends on decision 2. It does not depend on phase 2: the loop has other triggers.

- [x] An open tag offer marks itself in a way `following` can find without knowing what a tag
  offer is. `following` treats a box holding one as it treats a box with a growth already inside
  it, and lets it take its new height at once.
- [x] Test in `motion.test.ts`, alongside the existing `following` cases: a box holding an open
  offer that changes height starts no growth. It must fail with the fix reverted.
- [x] `shell.md`'s growth paragraph names the exception.
- [x] Verify: `pnpm check`. Then stage the branch and rerun the offer probe: open the offer on a
  short row and move the pointer down out of it and back. The row keeps its hover while the
  pointer is on the offer. A hit test at the offer's bottom finds the offer on every step. No
  `growing` animation runs while the offer is open.
- [x] `git commit`: `fix(ui): a row with its tag offer open is never clipped`.

---

## Unknowns

- **Whether jsdom can show a growth was skipped.** The existing `following` tests fake
  `ResizeObserver` and `animate`, so it probably can. If it cannot, the test asserts on what the
  fake `animate` is called with, and the browser probe carries the rest.
- **Whether some other height change, not the circle, still clips the offer after phase 2.**
  Phase 3 covers that by design. If phase 3 is set aside, the probe after phase 2 should still
  rule out a tag line wrapping on hover.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

jsdom draws no layout, so the heights and the clip are confirmed in a browser. The probe used to
find them is `/tmp/cdp-probe/` (`cdp.mjs`, `hover.mjs`, `offer.mjs`), run against a stage with
`node hover.mjs <row index>` and `node offer.mjs <row index>`. It is not in the repo. It lives
in `/tmp` and may be gone.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
