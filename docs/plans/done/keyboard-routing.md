# Keyboard routing

**Date**: 2026-12-30
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/actions.md`
**Closed**: 2026-12-31

---

## Goal

A capture is routed, by a template or by hand, through every question and without the pointer, from a
row, from the command palette and on the route page. A route begun with the pointer can be carried on
with the keys at any moment.

Independent of rebinding keys (the plan `rebinding-keys`), which is best landed first. The design is the
artifact `2026-12-30-2230-keyboard-routing`, round 3, which can be tried.

---

## Where it stops today

Read from the code.

- **The quick route has no keys.** `r` opens it with the focus on the sheet itself, and no chord reaches
  past an open dialog. Its templates are reached by `⇥`, and `mod+⏎` does nothing.
- **On the route page the keys work inside the two lines and nowhere else.** Nothing walks from question
  to question. Output, first or last, the folder mode and the check are reached by `⇥` alone.
- **`⇥` does not leave the place line.** It completes, or does nothing, by design, so the heading under it
  is reached by `esc` first. `esc` goes up a folder per press before it leaves.
- **After a press with the pointer the focus is often nowhere**, since the row pressed folds away.
- **After routing**, Route it somewhere else too, Save this as a template and Open the item are buttons
  alone, and cancelling has no key.

---

## Decided with the developer

- **One form of stacked questions**, asked from the top down and ending on Route. Questions that belong
  together stand in one view, as place, heading and first or last do.
- **The caret opens in the first question's line.** `⏎` answers it, locks it, and goes on to the next.
  The flow is one question at a time, then Route.
- **A locked answer stays locked** until the person walks to it and presses `⏎`. Leaving it again without
  answering keeps what it said.
- **There is always a visible cursor**, walked up and down the questions.
- **A choice of a few options has no search, and locks as a line does.** While it is open, `j`, `k` and
  the arrows walk its options and stay inside it. `⏎` picks one, locks it and goes on, which gives `j`
  and `k` back to the questions. `esc` leaves it as it was and does the same. A long list, such as
  places or headings, keeps its line.
- **`esc` leaves a line at once**, for the keys.
- **`h` and `⌫` go back one step**, from anywhere the keys are: up a folder, landing on the folder left;
  or what was typed is cleared; or else the question before opens, on the answer it holds. On the first
  question they do nothing. In a line, `⌫` does the same once the line is empty, and a held `⌫` stops
  there. Going back drops no answer.
- **Any answer can also be gone to directly**, with `j` and `k`, and opened with `⏎`.
- **`x` cancels** the selected row's route while it is in its window.
- **The same box however it is opened**: `r`, a row's Route, or Route in the command palette. The palette
  is only the way in, and learns no steps. No routing form is added beside the two there are.
- **Other surfaces walk later**: in `docs/todo.md`.
- **An open choice draws its options under one another**, since `j` and `k` walk them. Locked, it is one
  line with its answer.
- **`mod+⏎` on an open choice picks the option stood on**, then routes. Otherwise the route would use
  another option than the one highlighted.
- **`l` goes into a folder**, as `h` goes up one.
- **Choices come after the question they belong to**, so output moves from before the place to after it.
  Each is opened once on the way down, standing on its default, so `⏎` alone keeps it. Changed after the
  stage, below.
- **What will be written is drawn once nothing needed is unanswered**, over Route. The check's list of facts
  goes from the wide form, since the locked answers are that list.
- **`mod+⏎` with something unanswered** opens the first such question.

How it looks, as drawn in round 3 and confirmed by the developer:

- **An ink outline is where the person stands**, a question or Route, as it is on a row. There is no bar
  down the side of a question.
- **The option `⏎` takes is beige and bold**, as a row of the command palette is. The place line's rows are
  ink today, and change to this. Ink fill is the main action's alone: Route, once it can be pressed.
- **An open question is one box** holding its line and its options, so what belongs to it is inside it.
  A locked answer is a plain line, its label beside its value, and Route stands in the bar at the foot.
- **Options are not indented.** Each has the shell's icon for what it is: a destination's own, a folder, a
  note, and a circle or a checked circle in a choice.
- **What will be written** is a grey block with no edge, since it is read and not pressed.

After trying it on a stage, the developer decided two things more, which replace what round 3 shows:

- **Nothing beside Route says why it cannot be pressed.** Greyed is enough, and `mod+⏎` or a press still
  opens the first question unanswered. A reason stays where the form cannot show it.
- **After Route the page stays the form**: the answers where they stood, then the state and what may
  follow as lines of it, and the actions in the same bar. Nothing moves as Route is pressed.

And, trying it again, five more:

- **A choice with a default is not asked on the way down**, except making a folder that is not there and
  what a template asks for, which open on their default. Any other stands as an answered line and is
  reached by going to it. One with no default is asked.
- **`mod+⏎` and Route stop at a folder that is not there**, on "Make it". A second press takes it and
  routes. Answered, it is not asked again for that folder, and is for another. So too for a template that
  asks for the place, where its own setting is to make the folder.
- **`mod+⏎` and Route on a folder go into it**, as `⏎` does.
- **`t` opens the tag line** in the form, as it does on a row.
- **The form and its box are square.** Buttons and the fields the shell rounds stay rounded.

And, once rebased onto the changes beside it, three more:

- **A row that was refused offers Check again**, by a press or `⏎`, where asking can help.
- **A key held down answers one question**, `⏎` as well as `mod+⏎`, and never routes by being held.
- **Route waits for the folder to be looked for** where it is taken first, and then asks or goes on. With
  no list to be had it goes on.

This reverses parts of the record, each amended in the same change:
[ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md), where a route by hand is made
on the page and the quick route holds templates alone; and the spec's `esc` in
[the place line](../../specs/shell/routing.md#the-place-is-one-line-you-type).

---

## The shape proposed

- **Two states, as the shell already has them.** The caret in a line, where letters are typed; or the
  keys. `esc` goes from the first to the second, and from the second out.
- **The cursor is the focus.** Walking moves the real focus, so a screen reader follows it, and a pointer
  press moves it too. Where what held it has gone, the next key goes on from the question it was in.
- **The keys are the catalogue's**, so a rebinding holds here: `down`, `up`, `select`, `search`, `commit`,
  `back`, and `open` for the way to the page. New are one step back (`h`, `⌫`) and into a folder (`l`),
  and `x` on `cancel-route`.
- **A dialog may publish commands of its own.** While one is open only its own are live, so a press still
  never reaches past it. A dialog that publishes nothing is as it is now.
- **One decision and one form behind the box and the page.** The page's `Decision` drives both, and the
  quick route's own copy of a template's questions goes. **Open as a page** carries the answers over.
- **A phone is unchanged**: the sheet of templates, and the page's steps one at a time.

---

## Tasks

### Phase 0: confirm the design (blocks 2 and 3)

- [x] The developer confirms how round 3 looks
- [x] ADR: one form in two places, locked answers, the two states, and the focus as cursor. Its row in the
      ADR README, and its number against ADR 72, 76, 47 and 88

Verify: the ADR says what this plan has decided.

### Phase 1: the walk, and commands in a dialog (no dependencies)

- [x] Branch `agent/keyboard-routing` from `main`
- [x] A walk over a form's questions: up and down, into an open line's rows and out past either end, on to
      the next unanswered one, and where it goes on from when what it stood on has gone
- [x] A choice opened, walked, picked and left as it was. The segmented control stays where a phone and
      the other views draw it
- [x] A dialog's commands live while it is open, and no others; the command palette and the questions
      asked in dialogs unchanged
- [x] The new catalogue entries
- [x] Tests: each move, refused and disabled rows passed over, an open choice keeping `j` and `k`, a
      press in a dialog with commands and in one without
- [x] Commit

Verify: `pnpm --filter ui test` passes, and every existing keyboard test passes unchanged.

### Phase 2: the route page, wide (depends on 0, 1)

- [x] The questions as one form: open, locked and changed again, in the order settled
- [x] An answer goes on to the next question, by key or by pointer, unless the person has put the caret
      elsewhere meanwhile
- [x] `esc`, `h`, `l` and `⌫` in the place line, and in the browser a listed field draws
- [x] Tags, the words this route carries, and the preview reached by the same walk
- [x] What follows a route as commands: route it again, save it as a template, open the item
- [x] Tests: a template with a question, a new note, an append under a heading placed first, an are.na
      channel, and attachments only, each by keys alone; one begun with the pointer; a changed answer; an
      answer left unchanged; the question on leaving still asked; a phone's steps unchanged
- [x] Commit

Verify: `pnpm check` passes. On a stage: open the page with the pointer, press a destination, let go of the
pointer, and route by keys.

### Phase 3: the box, wide (depends on 2)

- [x] The quick route draws the same form, with templates and destinations under one line
- [x] `mod+⏎` from anywhere in it; what is unanswered said on Route until then
- [x] Open as a page carries the answers, and leaving with a route begun asks what the page asks
- [x] Out of reach, a refusal, and a template that cannot apply said as the sheet says them now
- [x] `x` on a row in its window
- [x] Tests: each route of phase 2 from a row, one from the command palette, out of reach, and a phone
      still getting the sheet
- [x] Commit

Verify: `pnpm check` and `pnpm test:stack` pass. On a stage: `mod+k`, `rou`, `⏎`, then a new note in a
folder without the pointer, the row left in place saying where it goes.

### Phase 4: docs (lands with the rest)

- [x] The specs listed above
- [x] `CONTEXT.md`: words for the cursor, the two states and a locked answer, and **quick route** as it
      now is
- [x] `docs/todo.md`; Status, `docs/plans/done/`, links; commit

Verify: `pnpm lint` passes.

---

## Unknowns

- **`Decision` in a box.** It runs effects tied to the component that makes it. `hold` and `restore`
  already take a decision out and put it back, for Cancel. Fallback: the page opens on the destination or
  template alone, and the person answers the rest again.
- **Focus after a pointer press.** Safari does not focus a button that is clicked. Fallback: the walk
  remembers what was last pressed rather than reading it off the focus.
- **A slow destination.** Rows can arrive after the person has moved on, or typed. Fallback: rows that
  arrive never move the cursor, and what is typed narrows them once they are there.
- **An answer that changes the questions after it.** Another place may have no such heading. Expected: what
  no longer applies is unlocked and asked again, and the rest stays. Fallback: everything after it is.
- **The box's height.** Questions, rows and preview together are tall for a laptop. Fallback: the preview
  folds to its head, naming the destination and the place, while a line is open.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A new test must fail with its fix reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
