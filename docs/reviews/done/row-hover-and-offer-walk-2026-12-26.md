# Review: A row's circle, its tag offer, and the offer's walk

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` on `agent/row-hover-and-offer-walk` (PR #189):
`apps/ui/src/components/item/Row.svelte`, `apps/ui/src/components/primitives/controls/tags/TagSet.svelte`,
`apps/ui/src/lib/motion/motion.ts`, `apps/ui/src/styles/tokens.css`, their tests, `CONTEXT.md`
**Plan**: `docs/plans/done/row-hover-and-offer-walk.md`
**Spec**: `docs/specs/shell/actions.md`, `docs/specs/shell.md`, `docs/specs/shell/tagging.md`

---

## Overall

All three fixes are small and do what the plan set out to do. Each test fails with its fix
reverted. The specs the plan lists were all updated. The touched UI suites pass (193 tests). One
real problem: `following` checks whether `[data-hangs]` is in the DOM, not whether the offer is
open. A leaving offer stays in the DOM for its 150ms out-transition, so the most common way to add
a tag (taking it from the offer) now makes the row jump when the new tag wraps. `shell.md` names
that case as one that grows, and its new exception covers only an offer that is open.

---

## Bugs

### 1. A tag taken from the offer that wraps makes the row jump, not grow

`TagSet.svelte:470`, `motion.ts:360`. The new spec exception reads "a row with its offer open
takes a change at once". The code instead skips the growth whenever any `[data-hangs]` element is
inside the box, and that includes an offer on its way out:

```
⏎ / click on a row → take() → done(): adding = false
  → the offer's {#if} goes false → out:unhung (pinned + slide, --duration-short = 150ms):
    the node, data-hangs and all, stays in the DOM until the outro ends
  → onadd → tagged() → client.tag writes outbox + cache → `names` gains the tag
  → the tag wraps onto a line of its own, the row's content resizes
  → heard(): content.querySelector("[data-hangs]") still finds the leaving offer
  → settle + continue: the row jumps to its new height
```

`shell.md:561` gives "a tag wrapping onto a line of its own" as its example of a row that grows,
and taking a tag from the offer is the main way that happens. If the local write lands within the
outro (it almost always will, being an outbox write and a cache update), the row now jumps in the
very case the spec describes as growing. Not confirmed in a browser. The plan's offer probe,
extended to take a tag that wraps, would show it.

Fix: decide it, then make the code and the spec agree. Either the attribute goes when the outro
starts (`onoutrostart` drops `data-hangs`, and the growth clips the offer as it slides away, as
it did before this change), or the spec's exception says a row also jumps while its offer is
leaving, and so a tag taken from the offer never grows the row.


---

## Design

### 2. "Holding" an offer is decided by containment, not by hanging past the edge

`motion.ts:360`. Every `following` box that has an offer anywhere inside it takes changes at once.
That includes boxes where the offer does not reach the box's edge: a tall row on the item page, an
index entry wrapping an open row (`Index.svelte:119`), and the routing boxes in
`PathLine.svelte:497` and `CandidateBrowser.svelte:595` if a `ComposerTags` offer ends up inside
them. For the index entry this is right, because its growth would clip the offer too. Elsewhere it
gives up growth for nothing. The doc comment and the spec say "something that hangs out past its
edge", and the code does not check that. This is acceptable as a cheap, conservative rule, but the
wording then claims more than the code checks. Either loosen the wording ("a box holding an offer
under a line") or note it here as accepted.


---

## Minor

### 3. The walk scrolls more than the offer

`TagSet.svelte:300`. `scrollIntoView({ block: "nearest" })` scrolls every scrollable ancestor. When
an offer hangs past the bottom of the window, `↓` scrolls the list or the page as well as the
panel. That is probably wanted, and `FilterPanel.svelte:242` does the same. But `tagging.md` says
the row is "brought into view within the offer", which undersells it. The walked option has no
`scroll-margin`, so walking up the page can also leave it under the sticky bar.


### 4. The glossary's **Offer** says it always hangs when wide

`CONTEXT.md:230`: "When wide it hangs under the line, over whatever is beneath". Two kinds of offer
do not. A field's offer (`field`, used by `BatchTags.svelte:87`) stands in the flow, which the new
`data-hangs={field ? undefined : ""}` itself encodes. An asked field's answers, which the entry
counts as an offer, are drawn in `Question.svelte`'s dialog, centred when wide.


### 5. A growth already under way when the line opens still clips the fresh offer

`motion.ts:360`. `settle` runs only when the next resize is heard. Opening `+ tag` is meant to move
nothing (`actions.md`: "keeps its tag line's height"), so if a row is mid-growth when the line
opens, for example while its routing records are being read, the new offer stays clipped until
the growth ends (up to 150ms). It is short and rare, so this is only noted.


---

## Non-issues

- **The circle's button is rendered `disabled`, `aria-hidden` and `tabindex=-1` when not
  hovered.** This matches what the old code gave assistive tech and the keys, which was nothing.
  `invisible` is `visibility: hidden`, so a click there still lands on the rail as it did before.
- **The Queue test uses an undated row though the plan asked for a dated one.** The fix doesn't
  branch on the stamp: every wide, selectable row holds the room. jsdom can't measure heights, so
  the test asserts the slot is present, and the browser probe covers the height.
- **`walk()` looks the option up by id after `tick()`.** `Offer.svelte:45` gives an id only to the
  marked row, so the lookup has to wait for the mark to be drawn.
- **`settle` is shared by `grow` and `heard`.** It replaces the loop `grow` used to inline, and the
  `getAnimations` guard it adds is harmless.
- **A short dated row is about 16px taller at rest.** This is decision 1, confirmed.

---

## Resolution

Resolved 2026-12-26, on the same branch.

1. **Fixed** in `b72e03e6`. The offer drops `data-hangs` as its outro starts, so only an open offer
   holds a row still, as the spec says. A leaving offer is clipped while it slides shut, as before
   this branch. A `TagSet` test holds it and fails with the fix reverted.
2. **Fixed** in `b72e03e6`, by wording. The conservative rule stays, and `following`'s doc comment
   now says any box holding something marked `data-hangs` takes changes at once, whether or not it
   reaches the edge.
3. **Fixed** in `b72e03e6`. `tagging.md` says the page scrolls too where the offer runs past the
   window. The sticky bar's margin is left alone: the offer hangs under the line it opened from,
   and nothing seen puts that line under the header.
4. **Fixed** in `b72e03e6`. The entry says where each kind of offer stands.
5. **Won't fix.** It would need a hook as the offer opens, for a clip of at most 150ms on a rare
   path.
