# Review: Phone editing, fitted field, index-line swipe, matching by letters

**Date**: 2026-12-06
**Status**: Resolved
**Scope**: `git diff main...HEAD` on `agent/phone-editing-and-fuzzy-tags` (PR #142, four commits)
**Spec**: `docs/specs/shell.md`, `docs/specs/cli.md`

---

## Overall

The Row swipe extraction is faithful: `Swiping` matches the pre-change Row.svelte branch for branch
(edge guard, swallowing, scroll lock, shelf clamp, flick, glide timing, hold cancel, `letGo` on
up/cancel/decided). `secondTap` doesn't leak or catch its own arming click. `framed` is reset on
unmount and on id change. CI is green. Two real defects. First, the scattered band now feeds
`⏎`-takes-the-first-match in both the web tag chooser and the CLI capture box, so a new tag or a
typed value is quietly replaced by an unrelated existing name. That name can be a trigger tag,
which routes the item. Second, the phone double tap ignores marking mode and navigates away from a
batch in progress. Neither has a test.

---

## Bugs

### 1. Scattered matches take `⏎` from what was typed (web and CLI)

`packages/plumbing/text/src/matching.ts:29`, consumed by
`apps/ui/src/components/primitives/controls/TagSet.svelte:217,242,286-297` and
`apps/cli/src/tui/state.ts:92-101,149-166`. The shell marks the first match as soon as the line is
typed into, and `⏎` takes the marked row. `+ <name>` is marked only "where nothing else matched at
all" (shell.md, *The first match is marked…*). The CLI takes `offeredNow[choice]` unless the typed
name is already known. The scattered band makes "something else matched" true for almost any short
new name:

```
type "cat" (new tag), pool holds "communication"
→ match("communication","cat") === "scattered" → row 0, marked
→ ⏎ tags the item "communication", not "cat"
```

The same happens to a trigger tag (`route/…` holds most letter sequences) and so routes the item.
It also happens to an asked field's listed values (`valueRows`), where the typed heading loses to
a scattered one. The CLI's asked fields go through `firstChoice(offersOf(...))` at `box.ts:202` and
behave the same way. The CLI's `,` adds the typed tag as-is, but that is an escape hatch, not
something a person will think to use. The 2026-09-15 amendment fixed `qu` → `quote` for a prefix match. Scattered
widens that case from "begins with / holds" to "holds these letters somewhere in order", which the
person can't see coming.

Fix: decide this with the developer. One option is to mark the first row only when it is a
`prefix`/`within` match, and otherwise mark `+ <name>` (or let `⏎` give the typed text). Another is
to put the fresh row ahead of the scattered band. Either way, `search` needs to expose the band of
each hit (e.g. return `{ item, band }`, or add a `banded()` beside it), and the shell.md paragraph
gets amended in the same change. Add a test per surface: type a new name that only scatters into
an existing tag, press `⏎`, and the new name is the one given.

### 2. A phone double tap while marking leaves the surface

`apps/ui/src/components/item/Row.svelte:332-340`, `apps/ui/src/components/queue/IndexLine.svelte:108`.
On main, `onreach` was `reach` = `onprocess`. Queue and Feed pass `undefined` for it while marking
(and `Index`'s `onprocess` checks `!marking.on`), so a double did nothing during a batch. Now:

```
marking on, phone → tap 1 toggles the mark (picked = onselect)
→ tap 2 (detail 2) ignored by pickable → dblclick → Body doubled(doubleTap)
→ openEditing → goto /items/{id} → Queue unmounts, marks gone
```

`IndexLine` has the same problem: its `ondblclick` only checks `width.wide`, and it skips `doubled`'s
control/selection check as well.

Fix: return `undefined` from `doubleTap` when `marking`, and in IndexLine use
`ondblclick={width.wide || marking ? undefined : doubled(() => openItem(item.id, true))}`. Add a
Queue test: marking on, click, click detail 2, dblclick → still on the queue, mark kept.

### 3. Auto-grow resets the page's scroll on every keystroke

`apps/ui/src/lib/fitted.svelte.ts:9`. `fit()` sets `height: auto` before measuring. On a field
taller than the viewport (a long item edited when wide, or a long row edited inline), the textarea
collapses for a moment to 88px. The document gets shorter, the browser clamps `scrollY`, and
restoring the height doesn't scroll back, so the page jumps up while the person types near the
end. This is the known autosize trap. jsdom can't show it, so the tests pass.

Fix: save the scroll position of the nearest scrolling ancestor (the document here) before
`height = "auto"` and restore it after setting the new height. Alternatively, use
`field-sizing: content` where it is supported and keep this as the fallback.

### 4. `⇥` in flat lists doesn't follow the new "lone head match completes outright" rule

`apps/ui/src/lib/candidate-list.ts:88-99`. The spec now says, generally, "a lone match of any kind
completes outright, as does a lone head match among others". Only `path-line.completionOf`
implements the second clause. `completed()` still goes through `commonPrefix(heads…)` and then
requires the taken form to start with what was typed. Take an are.na channel whose slug doesn't
start with its title. Typing the title's head used to be a lone hit that completed to the slug.
Now any scattered neighbour makes it "several", and `⇥` does nothing. That is a regression caused
by the new band, and a spec/code disagreement.

Fix: reuse the `lone` logic from `path-line.ts:292-298` in `completed()` (hits.length === 1, else
headed.length === 1 → `takenAs(lone, form)`). Add a test with a title/slug pair plus a scattered
neighbour.

---

## Design

### 5. `IndexLine`'s double tap is only reachable in the buggy path, and its test is synthetic

`apps/ui/src/components/queue/IndexLine.svelte:108`, `Queue.test.ts:918-930`. Outside marking, a
first tap selects the line, and `Index` swaps it for the Row
(`{#if selected === line.item.id}`). The second click and the `dblclick` therefore land on the
Row, which handles them through `doubleTap`. The test fires a bare `dblClick` on the line without
the preceding clicks, so it covers a sequence a finger never produces.

Fix: after #2, either drop `IndexLine`'s `ondblclick` or keep it marking-guarded. Rewrite the test
as `click(detail 1)`, `click(detail 2)` on the line/row, then `dblClick`, which is how the
`Listed` test at `Queue.test.ts:864` does it.

### 6. An ask to edit can outlive its navigation

`apps/ui/src/lib/edit-on-open.svelte.ts`, `Item.svelte:113-120`. `wanted` is cleared only by
`take`, and `take` runs only once `item` is defined. If the item never resolves (offline and not
held, "gone", a navigation the person backed out of), the ask stays. The next plain open of that
id, even much later, arrives editing.

Fix: forget the ask when Item unmounts or `id` changes away from it (cleanup in the same effect),
or have `openItem` clear any ask for a different id. A test for the unresolved case would pin it.

### 7. The framed page has no scroll of its own and sizes for a full bar

`Item.svelte:220-222,303`, `+layout.svelte:153-157`. When framed, the layout is `h-dvh` and the
Item column is `flex-1 min-h-0`, but nothing inside sets `overflow-y-auto`. Pictures and files drawn
under the field, plus the tags, can grow past the frame. When they do, the document scrolls and
"head and bar held still" stops being true. The `h-28` spacer keeps its full height while
`ActionBar` goes short with the keyboard up, so the field loses that room for nothing. On iOS,
`interactive-widget=resizes-content` is ignored and `dvh` doesn't shrink for the keyboard, so the
lower part of the field (and the caret, typing at the end) can sit behind it.

Fix: give the area under the field (attachments + tags) a bounded, scrolling container, or make
the frame's middle `overflow-y-auto`. Size the spacer from the bar (or from `keyboard.up`). Check on
an iPhone before calling the spec line shipped.

---

## Minor

### 8. Stale comment on `ACTION`

`Row.svelte:215` — "How far a row swiped right stands open: two actions of 88px" now sits on the
width of *one* action. Reword it, or drop it (`shelf: 2 * ACTION` says it).

### 9. `Uncovered`'s doc comment has left and right swapped

`Uncovered.svelte:7-10` — the route is drawn `right-0` (a swipe left uncovers it on the right), and
Manual/Discard are drawn `left-0`. The comment says the opposite.

### 10. `fitted` fits twice per keystroke

`fitted.svelte.ts:26` — `bind:value` writes `editing.text` on `input`, which re-runs the `held()`
effect. The `input` listener is redundant. Drop it, or drop the effect and keep the listener plus
an explicit refit for outside changes.

### 11. iOS touch `dblclick` is assumed

The unselected-row double depends on the browser sending `dblclick` for two taps (`Body`/`Rail`
`doubled`). Android Chrome does with `touch-action: pan-y`. Confirm iOS Safari does too, on a
device; if it doesn't, the unselected-row case silently degrades to select-then-read.

### 12. No plan behind the branch

The branch is named `agent/phone-editing-and-fuzzy-tags`, but `docs/plans/` has no
`phone-editing-and-fuzzy-tags.md`, and the four Shipped entries link no plan. AGENTS.md says
branch per plan. Either add the plan retroactively or note why there isn't one.

---

## Non-issues

- **`secondTap` arming inside a click** — the listener is a window capture listener added during
  the bubble phase, so the arming click can't reach it. The 300ms timer always removes it.
- **Duplicate `goto` on the selected-row quick double** — the `dblclick` can reach the still-mounted
  Row and call `openItem(id, true)` again after `secondTap` already asked. The URL is the same and
  the ask is idempotent, so it is harmless.
- **Double tap on a sealed/held queue row opens editing on the item** — spec says a sealed item
  opens editing, since its own surface revises it; the queue's own `edit` command stays gated.
- **`Row.edit()` on a phone skips `mayEdit`** — Item's `edit()` refuses a discarded item, and the
  `edit` command is already gated by `editable`/`revises`.
- **`controls.test.ts` swapped `research` for `travel`** — the old data scatter-matched under the
  new band; the test is about panel height, not matching.
- **`Swiping` constructed in component init with `$effect.pre`/`$effect` in the constructor** —
  that is an effect context, and teardown matches the old in-component effects.

---

## Resolution

1. Fixed both ways the developer was offered, by surface. The shell's `+ <name>` row goes after
   what begins with or holds the line and ahead of what only scatters, so `⏎` on a fresh name
   takes it; an asked field's typed value is placed the same way. The command line highlights the
   first offer only where it is a head or within match, so `Enter` keeps the typed name. Both
   specs amended. (The example in the finding was wrong: `communication` holds `cat`; the tests
   use `chart`.)
2. `doubleTap` is undefined while marking; Queue test added.
3. `fitted` keeps the document scrolled where it was across the measure; test simulates the clamp.
4. `completed()` completes a lone head match among others outright; test added.
5. `IndexLine`'s `ondblclick` dropped; the test now taps, taps, double-clicks as a finger does.
6. `editOnOpen.forget()`: called on a plain `openItem`, and when Item unmounts or changes id with
   the ask unanswered; test added.
7. Framed, the item's column scrolls inside the frame and the bar sits in the frame's flow with no
   spacer, so it gives back what it stops taking with the keyboard up. iOS keyboard behaviour is
   still to be checked on a device.
8. and 9. Comments corrected.
10. The `input` listener is gone; the effect on the text fits once per change.
11. Not verifiable here; to be checked on an iPhone on staging.
12. No plan: the four changes were settled in conversation, and the PR body says so.
