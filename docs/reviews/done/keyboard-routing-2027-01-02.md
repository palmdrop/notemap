# Review: Keyboard routing, second pass

**Date**: 2027-01-02
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` at `7d2cc902`, PR #202 (`apps/ui/`, `docs/`, `CONTEXT.md`)
**Plan**: `docs/plans/done/keyboard-routing.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/actions.md`

---

## Overall

The form, the walk and the dialog's commands do what the plan, the spec and ADR 90 say, and the nine
findings of [the first review](keyboard-routing-2026-12-31.md) are not repeated here. What is left is
in less common decisions. The worst is a template that asks for the note and fixes the heading: answering
the note drops the heading without a word, and the item is filed in the wrong part of the note (1).

Findings 1 to 6 were each reproduced with a throwaway component test, since removed. 7 is from reading.
`pnpm lint`, `pnpm typecheck` and the UI's tests pass.

---

## Bugs

### 1. Answering the place a template asks for drops the heading it fixed

`apps/ui/src/components/process/decision.svelte.ts:863`, called from
`apps/ui/src/components/process/form/OpenPlace.svelte:41`.

```
template asks path, fixes heading "Log"
  → the note is answered with anything but the default the template filled in
  → `answer` drops every field given by `path`, the fixed heading included
  → the heading is not one the template asks, so nothing asks for it again
  → request() no longer matches what the template resolved to
  → sent as { path: "projects/shell.md", at: "first" }, no heading and no template
```

Seen with a default place and with none; with none, every answer does it. The line `under: Log` vanishes
from the form as the note is locked. The item goes to the whole note instead of under its heading, the
record names no template, and so its trigger tag is not put on either. On `main`, and still on a phone,
the answer goes through `give`, which keeps the heading.

Fix: while the decision is a template's, drop only what the template asks for, and keep what it fixed.

**Outcome**: fixed. While the decision is the template's, only what it asks for is dropped. Tested with a default place and with none.

### 2. A folder that is there but cannot be listed takes no note

`apps/ui/src/components/process/form/places.ts:110`.

```
root lists, "projects" in it → "projects" answers `unavailable` (a timeout, a permission)
  → forecastOf is undefined, as the folder's own level has no entries
  → noteRows returns the listed rows alone, which are none
  → "Nothing matches.", and nothing for ⏎ to take
```

Only a refusal at the root is treated as a list that cannot be had. Typing `projects/new.md` cannot be
answered, and the form says nothing matches rather than that the folder could not be read. The spec has
what is typed taken as it stands where places cannot be listed. The line this replaced held what was typed
whatever the listing said, so the route could be made before.

Fix: where the level the line stands in was refused, offer the `as typed` row and say the refusal, as at
the root.

**Outcome**: fixed. The level the line stands in is refused as the top is: it says so, and offers what is typed `as typed`. A folder known not to be there still gets its new note.

### 3. `o` while the box is sending opens the page on a route already made

`apps/ui/src/components/process/form/Form.svelte:303`,
`apps/ui/src/components/quick/RouteBox.svelte:57`.

```
⏎ on Route in the box → sending → o (or a press on Open as a page) before the pool answers
  → the decision is carried to the page, and the request is not called off
  → the route is made, and the page stands on Route holding the same decision
```

Reproduced: one `POST /route` sent, and the whole decision left for `/items/one/process`. One more `⏎`
routes the item a second time, which appends it twice. `o` is also what opens an item from a row, so it is
a natural key to press right after Route.

Fix: refuse Open as a page while `decision.busy`.

**Outcome**: fixed. Open as a page is refused while the route is being sent.

### 4. Opening a template's fixed heading before its place leaves the person nowhere

`apps/ui/src/components/process/form/Form.svelte:222`, `form/questions.svelte.ts:95`.

```
template asks path (no default), fixes heading → `under: Log` is drawn, locked
  → pressed: unpin() makes it a hand-made route, whose heading waits for its note
  → goTo("heading") stands on a question that is not drawn
  → the focus is on the body, nothing is open, and j and k find no stop to go on from
```

Reproduced: after the press, `j`, `j`, `k` moved nothing. Only the pointer, `⇥` or `t` and `e` get out of
it. The template is let go of by the same press.

Fix: open the first question still unanswered where the one opened is not among them, and have
`Walk.move` recover from a stop that has gone.

**Outcome**: fixed. The note is opened instead, and the walk goes on from the first question where the one stood on has gone. The heading is then asked once the note is answered.

### 5. Attachments only and back loses a note at the top

`apps/ui/src/components/process/decision.svelte.ts:686`, `apps/ui/src/lib/routing/output.ts:26`.

```
place: a new note at the top, named from its words → path ""
  → output: Attachments only → output: Everything
  → withFolder gives back the arguments without `path`, its value being ""
  → path undefined, which the form reads as not answered
```

Reproduced: the place opens again, and the questions of shape are gone until it is answered. The spec says
the rest stays. A note with a name of its own comes back as it was.

Fix: keep `""` where the arguments given back held it, or have `output` restore the path itself when the
folder has not changed.

**Outcome**: fixed. The arguments given back are kept as they were where their folder is the same.

### 6. A press on the blank of an open line leaves the keys half in it

`apps/ui/src/components/process/form/Form.svelte:215`.

```
caret in a line → press the label, or the space round the rows
  → the focus goes to the question's own box, and `walk.typing` stays true
  → j moves a row and puts the caret back in the line → the next j is typed
```

Reproduced. In that state `h` also goes to the question before rather than up a folder, as `Walk.back`
believes it is in a line. The spec has a person either in a line or in the keys, and a route begun with the
pointer carried on by the keys.

Fix: in `standAt`, a focus on the open question that is neither its line nor a row is the keys.

**Outcome**: fixed. A focus on the open question that is neither its line nor a row is the keys.

---

## Design

None.

---

## Minor

### 7. Two copies of the icons for what may follow a route

`apps/ui/src/components/process/form/Sent.svelte:47`, `apps/ui/src/components/process/Routed.svelte:28` —
`ICONS` is the same table in both. One beside the commands in `Process.svelte`, or a small module of its
own, would serve both drawings.

**Outcome**: fixed. Both read `process/after.ts`.

---

## Non-issues

- **A folder past the end of a listing cut short is asked about as not there**: the forecast has always
  read the listing it was given, and the question is answered with one press.
- **A template's place that is fixed is never looked for**: ADR 90 and the spec say so.
- **Moving away while the folder is looked for calls the route off**: the spec says so.
- **`activates` lets `mod+⏎` on a button through**: that is how Route is reached from any focus.
- **Question ids share a namespace with `tags`, `words`, `preview` and `send`**: no adapter here declares an
  argument by those names, the markdown kinds' being `hashtags` and `triggerTags`.
- **The `folder` question beside a template's own**: core refuses a template that asks for the folder mode,
  so the two never have one id.
- **Specs against the Done plan**: the three listed specs, `CONTEXT.md` and ADR 90 describe what was built.
  Findings 2, 5 and 6 are the code falling short of them.

---

## Resolution

Resolved 2027-01-02, on the same branch. All seven are fixed, and each of the six bugs has a test that
fails without its fix. The outcome of each stands under it.
