# Review: a route tag's question opens at once (PR #145)

**Date**: 2026-12-09
**Status**: Resolved
**Scope**: `apps/ui/src/components/primitives/controls/TagSet.svelte`, `apps/ui/src/lib/asked.ts`, `apps/ui/src/components/item/Tags.svelte`, `apps/ui/src/components/capture/Capture.svelte`, `apps/ui/src/components/capture/Capture.test.ts`, `docs/specs/shell.md`
**Spec**: `docs/specs/shell.md` (the trigger tag question)

---

## Overall

The state machine holds up. Each path through `stepping` handles `ask` being undefined, the late
answer is dropped by the right guards, and the held-description case never paints the waiting
state. Typecheck and the touched suites pass (`svelte-check` 0/0; Capture, controls and item
tests green). The most serious problem is in the docs. `askAhead` describes destinations nobody
has chosen, and `shell.md` says four times that this never happens. The new paragraph sits
directly above one of those sentences. Second, while the question waits, focus stays on the tag
line behind the veil, outside an `aria-modal` dialog. Anything typed lands in a dimmed field the
person is not looking at, and a screen reader hears nothing.

---

## Bugs

### 1. `askAhead` breaks a stated shell invariant, and the spec was not updated

`apps/ui/src/lib/asked.ts:107` and `docs/specs/shell.md:2901-2905`. Opening the tag line now
describes every destination behind an asking trigger template. `shell.md` still says the opposite
in four places:

- `:2912-2914`: "Describing a destination is I/O that can hang on an unmounted drive, so **only the chosen one is ever described**". This is the paragraph right after the new text.
- `:1729-1730`: "A destination is described only once it is taken, describing being I/O that may hang."
- `:4227`: "Only the chosen destination is described; `describe()` may hang."
- `:4528`: "Choosing a destination describes that destination and no other."

The code is right, and these sentences are stale. `core.md:1473` and ADR 26/30 say `describe()`
answers from the declared shape and never leaves the process. The fs and webdav adapters confirm
it (`destination-fs/src/destination.ts:106-113`). Under the project's own rules, though, the spec
and the code have to agree in the same change, and this change reverses a stated decision.

Fix: amend those four lines in the same PR. Say that describing never leaves the daemon (core.md,
ADR 30), so describing ahead is free, and keep the old reasoning as a dated note rather than
deleting it. Without this, the next reader will either take `askAhead` out again or keep running
into the contradiction.

### 2. While waiting, focus and typing stay on the tag line behind the veil

`TagSet.svelte:631-632` (`inert={step !== undefined}`), `:474-482`, `:801-822`.

```
take() → stepping set, ask undefined → dialog (aria-modal) drawn without an input
→ line still focused, not inert, behind the veil → keys go into `draft` through the line
→ answer arrives → question input mounts with `draft`, line goes inert, focus jumps
```

What this causes:
- **Typing goes somewhere you can't see clearly.** On wide screens the inline line and on a phone the sheet's line sit dimmed under the veil, while the question sits in front with no field. Typed text shows up in the wrong box, then jumps into the question. The `// … what is typed meanwhile is the first answer` behaviour is real, but nobody can see it happening.
- **Accessibility.** Focus sits outside an `aria-modal="true"` dialog, so assistive tech hides the focused element's context and never announces the dialog. The `Asking` status (`Asking.svelte`) starts `visibility: hidden`, which keeps it out of the accessibility tree, and flips visible at 250ms. Screen readers often don't announce that flip. For a screen-reader user the tag still looks dropped, which is the bug this PR set out to fix.
- The line keeps `aria-expanded="true"` and `aria-controls="{id}-tags"` (`:641-642`) while no listbox with that id exists.

Fix: draw the question's input as soon as `stepping` is set and focus it then. While `ask` is
undefined, give it `aria-busy="true"`, `aria-label` = the template name and `aria-describedby` =
`{id}-step` (which already holds the `Asking` status), and keep the listbox out. Make the line
`inert={stepping !== undefined}`. This puts focus inside the dialog, makes type-ahead visible
where it will be used, and on a phone moves focus inside the tap/Enter flush instead of from a
promise callback, which keeps the keyboard up more reliably. The existing Tab/arrow/Enter swallow
then works on that input unchanged.

---

## Design

### 3. The waiting state is TagSet behaviour, tested only through Capture, only on wide screens

`Capture.test.ts:651-710`. These three tests run at jsdom's default 1024px, so they cover the
inline `adding` line only. The phone path has no test: outer non-field `TagSet`, `open()` →
`askAhead` → `sheet`, inner field `TagSet` holding `stepping`, `leaveOff` → `done()` refocusing
the field line, the CloseWatcher. The key swallow (`TagSet.svelte:474-482`) and type-ahead are
untested on either width. The project wants tests beside what they test, and
`components/primitives/controls/controls.test.ts` already drives `TagSet` with `viewport(390)`.

Fix: add primitive tests there, with an `ask` that returns a promise the test controls:
(a) on a phone, the question opens in the sheet while waiting, and Enter/Tab/↓ do nothing;
(b) text typed while waiting is the question input's value once the answer is in;
(c) `askAhead` is called once per `open()`, and `add()` on the outer set calls it too;
(d) the counter case in #4. Keep the Capture tests as integration tests for the wiring.

### 4. The counter guard is never exercised

`TagSet.svelte:394-399`. Test 3 (`Capture.test.ts:696`) closes the question, which sets
`stepping` to undefined, so `stepping === undefined` returns first. Deleting `mine !== asked`
breaks no test. Retaking the *same* tag doesn't exercise it either, because both takings share
the pending promise in `described`'s `asking` map and resolve together. The guard only matters
when the first taking's answer comes back while a different question is open. For example: take
`route/a` (destination X, slow), Esc after 1.5s, take `route/b`. At 2.0s, `a`'s `DESCRIBING`
timeout resolves with typed fallback steps, and without the counter `b`'s question would ask
`a`'s fields.

Fix: a test with two asking templates on two destinations. Hold the first, take and put away the
first tag, take the second, release the first, and assert that the second's question still waits
(or shows its own label).

---

## Minor

### 5. `!adding && !field` in `take()`'s callback is now dead

`TagSet.svelte:397`. `close()` clears `adding` and `stepping` together, and `stepping` is set
synchronously, so `stepping === undefined` covers every case the old guard did. Mutation testing
will report it as a survivor. Drop it, or keep it knowingly.

### 6. `asked` now names three things in one file

`TagSet.svelte:196` (the counter), `:177` (`const asked` in `done()`, which shadows the counter)
and `:215` (`const asked = step` in the listed effect), on top of the `Asked` type. Rename the
counter, for example to `taking`, to match the `listing` counter at `:212`.

### 7. The spec doesn't say what the keys do while waiting

`docs/specs/shell.md:2901-2903`. The code swallows Enter/Tab/arrows and carries typed text into
the first answer. The PR body says so, but the spec doesn't. Add one clause once #2 settles where
the typing goes.

### 8. Test 2 can't tell the tag from the template

`Capture.test.ts:686-688`. `getAllByText("todo")` with length 2 passes because the tag
(`route/todo` → `todo`) and the template (`name: "todo"`) have the same text. It would still pass
with the template line missing if "todo" appeared twice anywhere else in the dialog. It also
doesn't check that the asking mark is drawn. Fix: give the fixture a distinct name
(`todo({ …, name: "Todo list" })` or a local override), assert that name, and assert
`within(question).getByRole("status")`.

### 9. `askAhead`'s filter is checked only by one template on one destination

`asked.ts:107-116`. Nothing shows that a trigger template asking nothing is skipped, that a
template with no trigger tag is skipped, or that two templates on one destination produce one
request. A small `asked.test.ts` beside it would cover all three.

### 10. `askAhead` must travel with `ask`

`Tags.svelte:104-105`, `Capture.svelte:371-372`. Both callers pass the pair, and a future caller
that passes only `ask` brings the two-second blank back without any error. That's acceptable at
two callers. If a third appears, consider making `ask` the one prop that carries both.

---

## Non-issues

- **Flash when the description is already held.** `take()` sets `stepping`, Svelte flushes the waiting dialog in a microtask, and `askFor`'s `Promise.race` over an already settled `described` resolves a few microtasks later, so the input is in the DOM before the next paint. Nothing waiting is ever painted. Below 250ms but not held, `Asking` stays hidden and `grow` animates the panel from header height to full, which is smooth.
- **`askAhead` on every `open()`.** `described` returns the held or in-flight promise, so repeat opens cost a filter. A refused destination is asked again on each open. That's one local request, and `described`'s doc comment says this on purpose.
- **`askAhead` not passed to the inner field `TagSet` or to Batch/Composer sets.** The outer `open()` already called it, and Batch/Composer pass no `ask`, so they have nothing to ask ahead of. Batch rows go through `Tags.svelte`, which passes both.
- **Ordinary tag taken while waiting.** It can't happen: rows aren't drawn, the veil takes the pointer, and Enter is swallowed. After Esc, `stepping` is undefined and the late answer is dropped.
- **Sheet closed while waiting.** The veil covers the sheet's Done, Esc is stopped at the line, and Back goes to the newest CloseWatcher (the question's). If the inner component were destroyed anyway, the leftover callback writes to dead state. The `found === undefined` → `onadd` path predates this PR and only fires for a template that disappeared.
- **`editing.wait` races.** The edit's save/cancel sit behind the veil, `mod+Enter` is swallowed as Enter, and `dispatch` respects `defaultPrevented`. Nothing new here.
- **`aria-activedescendant={stepping === undefined ? active : undefined}`.** This is correct now that the line can stay focused while a question is open.
- **The template line uses `stepping.ask?.template ?? fires?.(stepping.tag)`.** Both sides are `triggeredBy(tag).name`, so the text doesn't change when the answer arrives.
- **Comments.** All the new comments say why or state a contract, and none point at docs. They follow the project's comment rules.
- **Client spec unchanged.** The cache stays page-local in `described.svelte.ts`, and `client.md` stays as it is, as intended.

---

## Resolution

1. Fixed. `shell.md:1729`, the paragraph after the new text, and the invariant at `:4227` are amended with dated notes: `describe()` never leaves the daemon, the composer still describes only the chosen destination, and the tag line describes ahead. `:4528` ("Choosing a destination describes that destination and no other") is left as it is. It is about the composer's choice, and it is still true there.
2. Fixed. The question's input is drawn and focused as the tag is taken. While waiting it is `aria-busy`, labelled by the template's name and described by `{id}-step`, which holds the `Asking` status. It has no `aria-controls` or listbox until the steps are in. The tag line is `inert` whenever a question is open, and its `aria-expanded` is false meanwhile.
3. Fixed. `controls.test.ts` covers the phone path: the question opens in the sheet with focus on its field, the line is inert, Enter, Tab and ↓ are swallowed, and text typed while waiting becomes the answer. It also covers `askAhead` being called on each `open()`.
4. Fixed. A test with two tags, each with its own pending `ask`, checks that the first's late answer doesn't reach the second's question. It fails with the counter removed (checked by hand).
5. Fixed. The `!adding && !field` guard is gone.
6. Fixed. The counter is now `taking`.
7. Fixed. The spec says the field takes the caret, that typing meanwhile is the first answer, and that `⏎ ⇥ ↑↓` wait.
8. Fixed. The fixture template is named `Todo list`. The test asserts it, the status, the busy field holding focus, and the missing listbox.
9. Fixed. `lib/asked.test.ts` checks that two asking templates on one destination make one request, and that a trigger template that asks nothing and a template with no trigger tag make none.
10. Accepted for now: two callers pass both props.
