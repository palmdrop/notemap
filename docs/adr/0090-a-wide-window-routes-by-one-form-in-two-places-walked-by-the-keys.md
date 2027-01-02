# 90. A wide window routes by one form in two places, walked by the keys

**Date**: 2026-12-31
**Status**: Accepted. Amends
[ADR 72](0072-processing-is-a-quick-sheet-and-a-route-in-steps.md) and
[ADR 76](0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md) on a wide
window: the quick route makes a route by hand as well as by a template, and the route page asks one
question at a time. Amends
[ADR 47](0047-a-command-is-published-by-the-surface-and-a-binding-names-its-key.md): a dialog may
publish commands.
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

[ADR 88](0088-the-command-palette-lists-commands-only-on-a-subject-fixed-when-it-opens.md) made every
deed reachable by the keys, and Route led to a dead end. The quick route had no keys at all, since no
chord reaches past an open dialog. On the route page the keys worked inside two lines and nowhere
else. After a press with the pointer the focus was often on nothing, the row pressed having folded
away.

ADR 72 kept a route by hand on the page and templates in the sheet, and ADR 76 drew every step of the
page at once when wide. Making both walkable as they were would have meant two sets of keys over two
copies of a template's questions.

How is a capture routed by the keys alone, from wherever Route was taken, and how is a route begun
with the pointer carried on by the keys?

---

## Decision drivers

- **One thing to learn.** The same keys do the same thing in every question, and in both places.
- **The common route is a run of `⏎`.** Nothing has to be aimed at.
- **The pointer and the keys take turns** without the person saying which they are using.
- **A press never reaches past a dialog** to a page the person is not looking at.
- **A phone stays as it is.** It has no keys, and its steps were settled in ADR 72.

---

## Considered options

1. **Keys for each surface as it stands**: the sheet's templates walked, the page's steps walked.
2. **The command palette learns the steps**, so that a route is a chain of its choices.
3. **One form of stacked questions**, drawn in the quick route's box and on the route page.

---

## Decision outcome

Chosen: **Option 3**, on a wide window.

**One form, in two places.** A route is a stack of questions asked from the top down, ending on Route.
The box and the page draw the same form over the same decision. `r`, a row's Route and Route in the
command palette open the same box, and Open as a page moves the form and its answers to the page. The
palette is only a way in.

**An answer locks.** The open question is one box holding its line and what it offers. `⏎` answers it,
locks it to one line and opens the next. A locked answer stays until the person goes to it and presses
`⏎`, and leaving it again unanswered keeps what it said. A choice of a few options has no line to type
in, and comes after the question it belongs to. One with a default is not asked on the way down: it
stands answered, and is opened by going to it. Two are asked all the same, each on its default: making a
folder that is not there, which is where a mistyped one is caught, and whatever a template asks for.
Route waits for the folder, `mod+⏎` stopping at it, so a place typed by hand or for a template that asks
for it makes none unasked. Taken before the folder has been looked for, it waits until it has, and goes on
where no list can be had. A template that requires its folder, or whose place is fixed, is not asked.

**Two states**: the caret in a line, where letters are typed, or the keys. `esc` goes from the first to
the second at once, and from the second out. In the keys, `j` and `k` walk what is open and then the
questions, `h` and `⌫` go back one step, `l` goes into a folder.

**The cursor is the focus.** Walking moves the real focus, so a screen reader follows it and a press of
the pointer moves it too. What the person stands on is outlined in ink, and the option `⏎` takes is
beige. Where the thing that held the focus has gone, the next key goes on from the question it was in.

**What follows a route is the same form.** On the page the answers stay where they stood once Route is pressed, with the state and what may follow under them.

**A dialog may publish commands.** While it is open only its own are live. A dialog that publishes none
keeps every press, as before.

### Consequences

- **Good**: a route by hand can be made without leaving the list, and without the pointer.
- **Good**: a template's questions are asked by one piece of code when wide.
- **Good**: what will be written is drawn in the box, over Route, before anything is sent.
- **Bad**: a template that asks nothing takes one press more than it did in the sheet: the template,
  then Route.
- **Bad**: most choices with a default are not asked, so a person who wants one otherwise has to see the
  line and go back to it.
- **Bad**: the whole decision is no longer on the page at once, which ADR 76 gave a wide window. The
  locked answers are what is left of it.
- **Bad**: the wide form and the phone's steps are two drawings of one decision, and a new kind of
  question has to be drawn in both.
- **Neutral**: the arrows, `⇥` and `⌫` are not in the catalogue. They are what they are in every line,
  and a rebound `j` or `h` works beside them. An arrow or `⌫` a person chooses for something the form
  does is that instead.

---

## Pros and cons of the options

### Option 1

- **Good**: the least to change.
- **Bad**: a route by hand still leaves the list, and a template is still asked by two copies of its
  questions.

### Option 2

- **Good**: no new form.
- **Bad**: a second way to make a route, with nowhere to look back at what was answered, and a palette
  that ADR 88 kept to commands would hold a decision half made.

### Option 3

- **Good**: one set of keys, one look, one decision.
- **Bad**: the most to build.

---

## More information

The plan is [keyboard routing](../plans/done/keyboard-routing.md). How the form behaves is in
[the routing spec](../specs/shell/routing.md).
