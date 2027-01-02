# Review: The tag line stays open for the next tag

**Date**: 2026-12-31
**Status**: Resolved
**Scope**: PR #201, `git diff origin/HEAD...HEAD` on `agent/tag-line-stays-open` (`apps/ui/src`, `docs/specs/shell/tagging.md`)
**Spec**: `docs/specs/shell/tagging.md`

---

## Overall

The main path does what the spec says: a tag taken by `⏎`, by a press or by a last answer leaves the
line emptied with the caret in it, and the row is held under it. It breaks where a dialog comes up
in the same step. The line relies on `blur` to be put away, and a line that a modal kept from ever
taking the focus never blurs. In two cases it is left open with the focus on the page, where letters
run commands: the hole this PR sets out to close. Finding 1 is the one to fix first.

The affected UI tests (292) and the UI typecheck pass. Findings 1 and 2 were reproduced with
throwaway tests over the queue, with `focus()` made to refuse anything behind an open modal as a
browser does; jsdom does not do this itself, so the existing tests cannot see either. Neither was
run in a real browser. Finding 3 is from reading.

---

## Bugs

### 1. Opening the line beside an unsaved edit leaves it open without the caret

`apps/ui/src/components/item/Row.svelte:204`, `apps/ui/src/components/primitives/controls/tags/TagSet.svelte:148`.
`open()` calls `askAhead`, which now selects the row, and then opens the line whatever became of the
selection. Selecting goes through `leave()`, which stops to ask when another row holds unsaved
changes.

```
row one edited, unsaved → + tag on hovered row two → select(two) → "lose your changes?"
  → the line on row two opens behind the modal and is refused the focus → it never blurs
```

- **Lose changes**: row two is selected, its line is open, and the focus is on `<body>`. Typing a tag
  runs row two's commands, `D` and `r` among them.
- **Keep editing**: the caret is back in the edit, and row two's line stays open on a row that is not
  selected, so not held.

Before this change `+ tag` there selected nothing and asked nothing.

Fix: open the line only once the selection has gone through, and give it the caret then; on Keep
editing, do not open it.

**Outcome**: fixed in `3280d03e`. A line that cannot take the caret is put away. After Lose changes the row is selected and `+ tag` has to be pressed again, rather than the line opening by itself.

### 2. On a marked row, a trigger tag that asks leaves the line open behind the batch's confirmation

`apps/ui/src/components/primitives/controls/tags/TagSet.svelte:174`. After the last answer, `give()`
calls `ready()`, which schedules the focus for the line, and then `onadd()`, which opens
`Route N items?`.

```
last answer → ready() keeps the line, focus due next tick → the confirmation opens as a modal
  → the focus is refused → the line, which never had it, never blurs → Back → line open, focus on <body>
```

The old `done()` closed the line here. `Queue.test.ts` covers a marked row's trigger tag only where
the template asks nothing: there the line has the focus when the dialog opens, so it does blur.

Fix: put the line away when what was taken opens a dialog, or give it the caret back when that
dialog goes; cover it with a template that asks.

**Outcome**: fixed in `3280d03e`, by the same rule.

### 3. A row that came to rest under the pointer is never marked by moving within it

`apps/ui/src/components/primitives/controls/tags/TagSet.svelte:237`. `hover()` drops the
`mouseenter` that arrives while the pointer rests, and `Walked.svelte` listens to nothing else. A
browser sends `mouseenter` once per entry, so moving the pointer inside that row marks nothing until
it leaves and comes back. This follows every tag taken by a press that brings another row under the
pointer, and any narrowing that does the same. A press still takes the row; it is the mark, and so
`⏎`, that is wrong. The spec has the pointer walk the offer.

`TagSet.test.ts` ("a row the offer moves under a still pointer is not marked, and one the pointer
moves to is") passes because it sends a second `mouseenter` to the same row, which a browser would
not.

Fix: mark on `mousemove` over a row as well, and have the test send that.

**Outcome**: fixed in `3280d03e`, in `Walked.svelte`, so Manual's offer is walked by the pointer on the same terms.

---

## Design

### 4. `CONTEXT.md` still says the offer ends when a tag is taken

`CONTEXT.md:232` — **Offer** is defined as a tag line's "from `+ tag` until a tag is taken, `esc`, or
the line is left". That is now false: taking a tag keeps the line and its offer, and `⏎` on an empty
line ends them. `AGENTS.md` asks for the glossary to be fixed in the same change.

**Outcome**: fixed in `3280d03e`.

---

## Minor

### 5. A walk back to the first row is not remembered as one

`apps/ui/src/components/primitives/controls/tags/TagSet.svelte:227` — `at !== first` stands in for
"walked", so a line typed into, walked down and back up to the first row counts as not walked. If the
tags read again bring a closer match, the mark moves to it, where the spec leaves it on the row
walked to. It needs a new, better-matching tag to arrive at that moment.

**Outcome**: fixed in `3280d03e`.

---

## Non-issues

- **`⏎` on an empty line closes it, `⏎` on a carried name does not** — both are in the spec.
- **`close()` on a field only empties it** — a field's line is always drawn, and its sheet is what closes.
- **The offer's order is not reset between tags** — the spec keeps the order for as long as the line is open.
- **The click on `+ tag` selects the row and does not also open the item** — `pickable` ignores clicks on controls.
- **`tagging()` does nothing while rows are marked** — selecting there would change the marks.
- **Scrolling the offer with the wheel no longer moves the mark** — the pointer is at rest, which the spec covers.

---

## Resolution

All five findings were fixed on the branch the same day; each says where. Nothing was parked or left.
