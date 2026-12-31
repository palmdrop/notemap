# Review: Keyboard routing

**Date**: 2026-12-31
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD`, PR #202 (`apps/ui/`, `docs/`, `CONTEXT.md`)
**Plan**: `docs/plans/done/keyboard-routing.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/actions.md`

---

## Overall

The form, the walk and dialog commands match the plan, and the plain keyboard routes work. The
faults are in going back, in the pointer, and in templates that ask. The worst two: reopening a
heading and pressing `⏎` replaces it with the whole note (1), and a real pointer press on Route or on
a locked answer is lost while a question above it is open (2). The jsdom tests cannot see the second,
since `fireEvent.click` moves neither focus nor layout.

Findings 1, 3, 4, 5 and 6 were reproduced with throwaway component tests, and 2 in Chromium against
the dev server with a stubbed `/v1`. 7, 8 and 9 are from reading.

---

## Bugs

### 1. Reopening a listed answer stands on "the whole note", and `⏎` drops the answer

`apps/ui/src/components/process/form/walk.svelte.ts:118`,
`apps/ui/src/components/process/form/OpenListed.svelte:101`. Two causes, one outcome:

```
heading "Next" held → reopened → first offer is [the whole note], the list filled by a later effect
  → second offer: `offered` pins the marked row, which is "the whole note" → "Next" arrives, not marked
  → ⏎ writes heading ""

heading "Brand new" held (typed) → reopened → no row holds it → first row marked → ⏎ writes ""
```

Seen for both: after `h` from first or last, the marked row was `the whole note`, and one `⏎` locked
`under: the whole note`. The note is then appended to in the wrong place. The spec says the question
"opens on its answer" and "going back drops no answer". The same holds for any optional listed field,
such as a Karakeep list. A required field has no empty row, but a held value the list does not carry
still gives way to the first entry.

Fix: pin the mark in `offered` only once a person has walked or a row holding the answer is there, and
offer the held value as a row of its own where the list has none.

**Outcome**: fixed in `da10679a`. The held answer is a row of its own where the list has none, and is stood on until a person walks.

### 2. A pointer press below an open question is lost

`apps/ui/src/components/process/form/Form.svelte:162`, `form/Locked.svelte:27`.

```
mousedown focuses the pressed button → focusin → walk.stand(id) closes the open question
  → everything under it moves up → mouseup lands on something else → no click
```

In Chromium, with the place open:

- pressing the locked heading, or the words, under it stood on it and did not open it;
- pressing Route in the box, with everything answered, moved Route up 101px and sent nothing;
- pressing a question above the open one worked.

It takes a second press each time. Browsers that do not focus a pressed button (Safari) are spared.

Fix: do not close on a focus the pointer caused. Let the click do the moving, as the option rows
already do by preventing `mousedown`, and add a browser-level check.

**Outcome**: fixed in `da10679a`. The open question closes once the press is over.

### 3. A template that asks for a place cannot be answered with the top

`apps/ui/src/components/process/form/questions.svelte.ts:287`, `decision.svelte.ts:396`. The form counts
a place as answered when it is held at all, `""` included. `askedSettled` wants it non-blank.

```
template asks path → "a-note.md" at the top taken → path "" → question locked as answered
  → decision.ready false → Route dashed: "Nothing can be routed there"
```

Reproduced for a whole path and for a folder. For the folder, the row for the top is also labelled
`not answered`, since `unset` doubles as its name. The form offers a row it cannot route, and gives a
false reason.

Fix: one rule for whether an asked field is settled, used by both, and a name for the top that does not
come from `unset`.

**Outcome**: fixed in `da10679a`. The pool counts a blank asked argument as not given, so the form does too: a new note at the top is given by its name, and the top as a folder is not offered.

### 4. Changing a template's place can leave a route that never becomes ready

`apps/ui/src/components/process/form/questions.svelte.ts:76`, `decision.svelte.ts:396`. A template fixes
`todo.md` and asks for the heading. Opening the place unpins it, and the questions are then a hand-made
route's, where the heading is optional. `askedSettled` still demands it.

- Changed to a note that exists: the heading locks as `the whole note`, and Route says
  `Nothing can be routed there`.
- Changed to a new note: no heading is asked at all, so nothing in the form can make it ready.

Fix: once `placing` is set, what the template asked no longer gates `ready`.

**Outcome**: fixed in `da10679a`. What the template asked gates Route only while its place stands.

### 5. `⏎` on the tags line removes the item's first tag

`apps/ui/src/components/process/form/Form.svelte:196`. `enter` clicks the first button in the stop. With
a tag on the item, that is `remove keepme`, not `Add a tag`. Reproduced: `j` to tags, `⏎`, and
`POST /v1/items/one/untag` goes out. It changes the item itself, at once, with nothing asked.

Fix: have the tags stop open the add line by name (`TagSet` exports `add`), not by position.

**Outcome**: fixed in `da10679a`. The tags line opens its add line.

### 6. Changing the action drops the arguments and does not ask for them again

`apps/ui/src/components/process/form/questions.svelte.ts:190`. `decision.act` empties `args`, but nothing
calls `walk.forget`, so a question of the same name stays met. On Karakeep: `list: Reading`, back to
action, Attachments only, `⏎`. The form lands on Route with `list: no list`, and the bookmark goes into
no list. The spec has what an answer drops "asked again".

Fix: forget every question after the action when it changes, as taking another destination does.

**Outcome**: fixed in `da10679a`. Another action's questions are all asked again.

### 7. Cancelling a route carried over from the box does not stand on Route

`apps/ui/src/components/process/Process.svelte:332`. `carried.stood` is passed to every `Form` the page
mounts, not only the first.

```
box on the heading → o → page → Route → Cancel in the window → Form mounts again
  → resume(stood) → stands on the heading
```

The spec says it goes back "to the form standing on Route".

Fix: use `carried.stood` for the first mount alone.

**Outcome**: fixed in `da10679a`. Where the person stood is let go once the form is sent.

---

## Design

### 8. A quick `⏎` on first or last overrides what was remembered

`apps/ui/src/components/process/form/questions.svelte.ts:259`, `decision.svelte.ts:44`. `lands` opens as
soon as the heading is answered. What the note and heading last took is asked 250ms later, plus the
round trip. Until then the question stands on `Last`, and `⏎` there is recorded as the person's choice,
so a remembered `first` is dropped. The run of `⏎` ADR 90 is built around is the case that hits it.
Either wait to offer the rows, or let an untouched default give way to the late answer.

**Outcome**: fixed in `da10679a`. A default left as it stood gives way to the late answer; one walked to or pressed stands. A route sent before the answer arrives still goes with the default.

---

## Minor

### 9. Open as a page over an unsaved edit can lose sight of the route

`apps/ui/src/components/quick/RouteBox.svelte:57`. The box closes before `goto`. If an edit on the page
under it has changes, the navigation is held and asked about, and Stay leaves the person with neither
the box nor the page. The answers sit in `carry` until that item's route page is next opened, where they
come back unannounced.

**Outcome**: fixed in `da10679a`. The edit is asked about while the box still stands.

---

## Non-issues

- **`mod+⏎` on a folder does nothing**: the spec says so, a folder being no answer.
- **`x` has no offline refusal in `cancelling`**: `listing.svelte.ts` does not publish it while the pool
  is out of reach.
- **The quick route keeps its box when the window narrows**: `boxed` is read once on purpose, so the
  answers survive.
- **`l` and `o` each serve two commands**: never live on one surface together, and the spec names both
  pairs.
- **`commandOf` skips layers in a dialog**: the header's icons stand for the page.
- **Specs against the Done plan**: the three listed specs, `CONTEXT.md` and ADR 90 describe what was
  built. Findings 1, 6 and 7 are the code falling short of them.

---

## Resolution

Resolved 2026-12-31, on the same branch, in `da10679a`. All nine are fixed, each with a test that fails
without its fix. The outcome of each stands under it.
