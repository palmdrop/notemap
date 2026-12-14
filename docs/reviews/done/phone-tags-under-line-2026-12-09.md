# Review: phone tag sheet, tags under the line (PR #144)

**Date**: 2026-12-09
**Status**: Resolved
**Scope**: `apps/ui/src/components/primitives/controls/TagSet.svelte`, `apps/ui/src/components/primitives/controls/controls.test.ts`, `apps/ui/src/components/batch/BatchTags.svelte` (affected, unchanged), `docs/specs/shell.md`
**Spec**: `docs/specs/shell.md` (batch sheet ~2629, phone tag sheet ~2723)

---

## Overall

The move itself is right: the tags now sit between the line and the offer, which the keyboard leaves visible. The bleed arithmetic and the × hit area hold up (see Non-issues). There are two bugs. First, the layout now depends on the keyboard, so pressing a tag's × in a scrolled row drops the keyboard, the row re-lays out as wrapped and the chip moves under the finger. That breaks the `field` contract and the spec's "leaving the field moves nothing". Second, `landed` is cleared by the server's reply to the tag before the chip's intro ends, so against a responsive daemon the new scroll-into-view mostly never fires. The PR says it was not tried on a device. Both bugs would show up there.

---

## Bugs

### 1. A press on a tag drops the keyboard, and the row re-lays out under it

`TagSet.svelte:588-598` (×), `:558-566` (the batch's dashed tag), `:836-838`. The `field` prop's own doc (`:97-101`) says leaving the line "must not move the tags under a press". The spec says "Leaving the field moves nothing, so the tags stay where they were pressed" (`shell.md:2632-2633`). The × and the dashed-tag button do not prevent default on `mousedown`, unlike the offer's rows and the Sheet's head Done (`Sheet.svelte`, `onmousedown` preventDefault).

```
row scrolled (just after a tag was brought into view) → tap × on Android Chrome
→ mousedown focuses the button → focusout → keyboard.up false
→ Svelte flushes before mouseup: flex-wrap, overflow visible, scrollLeft gone
→ chips shift left by the old scrollLeft, extra lines push the offer down
→ mouseup lands on something else; click goes to the common ancestor → press lost
```

Even when the press does land, the keyboard goes down and the sheet re-lays out, which is exactly what the row was meant to avoid. The case most likely to hit this is taking a tag and then removing it at once because it was the wrong one, since that chip is the one that was just scrolled into view.

Fix: in `field` mode, add `onmousedown={(event) => event.preventDefault()}` to the × and to the dashed-tag button, or to the row `div` once so it also covers a tap on the row's empty space. The line keeps the focus and the keyboard stays up. Add a test that `fireEvent.mouseDown` on a field's × returns `false` (the pattern at `controls.test.ts:200`). Even with that fix, a tap elsewhere in the sheet still blurs the line and re-lays out the row. Amend the sentence at `shell.md:2632` to say what moves when the keyboard goes down.

### 2. `landed` is cleared by the server's reply before the intro ends

`TagSet.svelte:117-126`, `:543-545`. The effect sets `landed` to the first new name on every change to `names`. When `names` changes without adding a name, `landed` becomes `undefined`. Taking a tag changes `names` twice. First the outbox applies the tag optimistically (`packages/client/src/outbox/kinds/tags.ts`, `tagged`). Then the server's answer replaces the item (`replacing`). Each change gives `Tags.svelte`'s `carried` a new array.

```
take "reading" → optimistic item → names [.., reading] → landed = "reading" → chip unfolds (150ms)
→ daemon answers in < 150ms → item replaced → names re-derived, nothing new → landed = undefined
→ introend: name !== landed → no scroll
```

The batch sheet behaves the same way: `counted` is re-derived for each marked item the reply settles. Any other update to the item inside that window also clears `landed`. It only works reliably when the intro is zero-length (reduced motion) or the reply is slow or absent (offline). The new test cannot see this: it changes `names` once, and the test environment runs transitions at zero duration.

Fix: drop `landed`, `before` and the `$effect.pre`, and call `bringIntoView` on every `introend` while `field` is set. `unfold` is a local transition, so a chip only plays its intro when it is created after mount. The sheet's first render, a reorder from the server and a dashed tag being pressed play none. The only chips that intro are the ones that landed. Removing the effect also stops it running in every non-field `TagSet` on a list's rows. To pin the bug, rerender with the new name and then again with the same set in a new order before `introend`, with a non-zero `--duration-short` in the test. If that cannot be made to fire in jsdom, record the race in the test name or the review resolution.

---

## Design

### 3. The offer still moves when the first tag lands, and the empty row doubles the gap

`TagSet.svelte:835-841`; `shell.md:2727-2728` ("the offer stands at the same height however many tags there are"). With no tags, the row's 20px of padding is cancelled by its −20px of margin. Its flex line is 0 tall, but the container's 4px row gap is still drawn on both sides of it, so the offer sits at line + 8px. With one tag it sits at line + 4 + 24 + 4 = line + 32px. Taking the first tag (or removing the last) moves the offer about 24px under the finger.

Fix: pick one and make the spec say it. Either render the row only `{#if names.length > 0}` (no double gap, the jump stays) and qualify the spec, or give the row a minimum height so an empty one holds a chip's height (no jump, a blank band under the line).

### 4. The bleed relies on the caller's padding, and nothing says so

`TagSet.svelte:836`; `BatchTags.svelte:79`, `TagSet.svelte:853`. `-mx-gutter` and `basis-[calc(100%+2*var(--spacing-gutter))]` reach the sheet's edges only because both callers wrap the field in `flex flex-wrap … px-gutter`. A third caller with other padding would get a row that overhangs or stops short of the edges. Fix: state the requirement in the `field` prop's doc. Better, have `TagSet` draw the field's container itself, since both callers already duplicate the same classes.

### 5. A tag brought into view lands flush against the screen edge

`TagSet.svelte:544`, `lib/motion.ts:178-186`. `scrollIntoView({ inline: "nearest" })` aligns the chip's border box with the row's scrollport. The scrollport is the full sheet width, so the gutter is not left beside the chip. A new tag at the end ends up with its × touching the right screen edge. In the batch sheet, where a tag on every row sorts to the front, a new tag lands touching the left edge. Fix: add `scroll-px-gutter` to the row.

`block: "nearest"` causes no vertical scroll when the row is already in view. On a short phone with the keyboard up, though, the Sheet's body scrolls, because line, row and an offer of up to 288px exceed what is left. If the user has scrolled the body down to reach an offer row, taking it scrolls the body back up and the offer moves under the finger. If that is unwanted, scroll the row only (`row.scrollTo({ left, behavior })`) instead of calling `bringIntoView`. The dialog is fixed and `overflow-hidden`, and the sheet sits inside the visible box, so no page scroll is expected. This is unverified on iOS, where WebKit may pan the visual viewport.

---

## Minor

### 6. Batch: a dashed tag pressed leaves the view

`BatchTags.svelte:35-46`. Pressing a dashed tag puts it on every row, and `counted` re-sorts it into the front group. No intro plays, so nothing scrolls. In a scrolled one-row strip the chip disappears off the start. The sort is pre-existing, but the strip makes it much worse, and it was already at odds with "the tags stay where they were pressed". Fix: hold the order of `names` while the sheet is open, the way `offered` holds the offer's order (`known`, or `steady`), and put newly carried names at the end.

### 7. The strip forgets where it was

`TagSet.svelte:836-838`. Going from wrapped to one row starts the strip at `scrollLeft` 0, so after the keyboard goes down and up again the tag just taken is out of view. Acceptable. If not, bring the last landed chip into view when `keyboard.up` turns true.

### 8. The row test pins class names only

`controls.test.ts:607-625` checks for `flex-nowrap` and `overflow-x-auto`, not that the row scrolls or that the offer stays put. jsdom has no layout, so that is close to the limit. Say so, and cover the parts that can be tested: the mousedown test from 1, and the race from 2. The ordering test (`:467-483`) does pin behaviour (DOM order). The scroll test (`:485-507`) pins the right chip but only one change of `names`.

### 9. The batch paragraph doesn't describe the strip

`shell.md:2629-2633`. On a phone, the batch sheet gets the same one row while the keyboard is up. The phone paragraph says so, and points back with "as the sheet that tags selected rows has it". The batch paragraph says nothing, and still promises that leaving the field moves nothing (see 1). Add one clause, or point it at the phone sheet's description.

---

## Non-issues

- **Bleed arithmetic**: basis `100% + 2·gutter` with `−gutter` margins makes the outer width exactly 100% of the container's content box. The row gets its own flex line, so the parent's column gap never applies. Its border box starts at the container's border edge. The container fills the Sheet's body, which has no padding, so the row reaches both edges. Content width equals the old `basis-full` width, so the wrapped form looks as it did before.
- **Vertical spacing**: `-my-2.5` cancels `py-2.5`, so with tags present the chips are 4px from the line and 4px from the offer.
- **× hit area**: the `before:-inset-2.5` area reaches 5px above and below the chip and about 8px past its right edge. The row's padding (10px vertical, 12px inline) contains it, so `overflow-x-auto`, which forces `overflow-y` to `auto`, does not clip it. Where the row's padding overlaps the line, the line (`relative`) stays on top. The × buttons (`relative`) sit above the offer's top edge.
- **Hidden scrollbar**: the × buttons are focusable, and focusing one scrolls it into view. Screen-reader order is unchanged, and the chip cut off at the sheet edge is the visual cue. The strip only exists with the on-screen keyboard up. iOS and Android scrollbars are overlays anyway.
- **Reduced motion**: a zero-duration `unfold` still dispatches `introend`, as the test environment shows by running at zero duration.
- **Removing, re-adding, a dashed tag pressed, server reordering**: none of these makes a spurious scroll. There is no new name, or (once 2 is fixed) no intro.
- **Initial render**: `unfold` is local, so the sheet's chips do not intro on mount and nothing scrolls on open.
- **`basis-[calc(100%+2*…)]` without spaces**: Tailwind adds the spaces around the operators. The same pattern is at `TagSet.svelte:814`.
- **Wide batch panel**: `keyboard.up` is false when wide, so it always wraps. The bleed is harmless there.
- **Comments**: both new comments answer a "why" the code cannot (`:113-116`, `:831-834`). The claim about the ×'s reach is true (see above).
- **Spec dating**: the dated parentheticals match the document's convention.

---

## Resolution

1. Fixed. The row prevents default on `mousedown`, which covers the ×, the dashed tag and the row's empty space, so the line keeps the caret and the keyboard stays up. Test: a field's × `mouseDown` returns `false`. The spec says what a press does, and that the row wraps when the keyboard goes down.
2. Fixed by removing `landed`, `before` and the effect. In field mode every `introend` brings its chip into view. The race itself is not reproducible here: jsdom has no `element.animate`, so a non-zero `--duration-short` cannot run a real intro. The test renders a new name and then a reorder, and checks that exactly one scroll happens, for the new chip. With no `landed`, nothing remains for the server's reply to clear.
3. The row holds a chip's height when empty (`min-h-11`, including its padding). The offer no longer moves when the first tag lands, and the gap stays 4px. The cost is a blank band under the line on an item with no tags. The spec says "a tag's height even with none".
4. `TagSet` draws the field's container itself, and both callers dropped their copy. The `field` prop's doc says it fills the sheet's width, out to its edges.
5. `bringIntoView` is replaced by `bringAlongRow` (`lib/motion.ts`). It scrolls only the row, by `scrollBy`, until the chip clears the row's inline padding. That keeps the gutter beside the chip, and the sheet's body never scrolls.
6. Fixed. `BatchTags` holds the order of `names` with `steady`, and a tag put on since goes at the end. Test in `batch.test.ts`. The spec is updated.
7. Fixed. The row's `scrollLeft` is saved while the keyboard is up, and put back when it comes up again.
8. Accepted. jsdom has no layout, so the one-row test still pins class names. 1, 2 and 6 now have behavioural tests.
9. Fixed. The batch paragraph describes the one-row strip and points at the phone sheet.
