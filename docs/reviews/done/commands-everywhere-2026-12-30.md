# Review: Commands everywhere

**Date**: 2026-12-30
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` (PR #197): `apps/ui/src/lib/command/`, `apps/ui/src/lib/frame/heading.svelte.ts`, and the surfaces in `apps/ui/src/components/` that publish or draw commands
**Plan**: `docs/plans/done/commands-everywhere.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/row.md`, `docs/specs/shell/capture.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/log.md`, `docs/specs/shell/settings.md`

---

## Overall

The catalogue, the merged ids, the batch's keys and the specs match the plan, and `pnpm check` is
green. **It should not merge as it is**: leaving an edit on a queue or feed row throws, and the
editor stays open, by Cancel, `esc` or Save (1). `main` does not do this. The suite misses it
because the queue's edit tests draw the queue without the header.

---

## Bugs

### 1. Leaving an edit on a queue or feed row throws, and the editor never closes

`apps/ui/src/components/item/EditBar.svelte:26-48`, read by
`apps/ui/src/components/frame/Header.svelte:40`. The edit's commands moved from `Edit.svelte`, whose
publisher read no state, to `EditBar.svelte`, whose `attach` and `save` read `editing.busy`. A row
draws `EditBar` under `{#if selected && editing !== undefined}`, so its `editing` prop is `undefined`
as soon as the edit closes, while its layer is still published:

```
Cancel, esc or Save → Row's `editing` = undefined
→ the header's commandOf("search") is run again, before the row's block is torn down
→ it calls every layer from the top; EditBar's reads editing.busy
→ TypeError: Cannot read properties of undefined (reading 'busy')
→ the update is abandoned: the field and its bar stay, and commandOf("search") goes on throwing
```

Reproduced with the existing `Queue.fixture.svelte` (header and queue, in the layout's order): select
a row, `e`, then each way out. All three throw, and the field is still drawn 400ms later and after a
further `j`. Save does send the edit first, so the words reach the pool while the editor looks
unsaved. The same test passes on `origin/HEAD`, and on this branch when the header is not drawn. The
feed uses the same row and header. The item's own page did not throw.

Fix: publish from `Edit.svelte` again, outside the fading block, with nothing in the published
getter reading a prop that can be gone. **Holding the first `editing` in `EditBar` is not enough.**
Its wrapper has `transition:fade` (`Row.svelte`, `data-foot`), so the layer outlives the edit by
150ms. With that fix tried in a scratch copy and the fade running, a second `mod+⏎` during the fade
sent the edit twice, where `origin/HEAD` sends it once, and a second `esc` was swallowed. On the feed
a second save of a sealed item risks a second revision. Test it with the header drawn, for all three
ways out, and with a fade that takes time: jsdom reads the duration as 0.

---

## Design

### 2. Four commands say they can be taken while they are busy, and then do nothing

`apps/ui/src/components/settings/Destination.svelte` (`retiring`, `removing`), `Access.svelte`
(`leaves`), `Storage.svelte` (`reclaims`). Each has no `refusal` while its work is out, and a `run`
that returns early. The button is greyed by a separate `disabled` or `working`. So the command and
its button give different answers, which `actions.md` says cannot happen ("What refuses a command
greys its button"). Nothing shows it today, as none of these has a key. The palette will list them
as live, and taking one will do nothing.

`EditBar`, `FormBar` and `Capture` already do it the other way: a `refusal` while busy, with
`working` drawn beside it. Use that here too. `Box` and `LinkRow` would then need `BarAction`'s rule
that `working` hides the refusal's words, or the words will flash up on every press.

### 3. On the route page, `esc` closing the words' box depends on the order of two calls, and no test holds it

`apps/ui/src/components/process/Process.svelte:130`, `:224`; `apps/ui/src/lib/frame/heading.svelte.ts:34`.
The page now publishes `back` twice: once through `headed`, which leaves, and once itself, which
closes the words' box first. `publish` sets the depth in the component's own context, so a second
call in one component lands one deeper, and the later one wins. It is right only because `headed` is
called first. `Record` and `Destination` call them the other way round, harmlessly, so there is no
convention to follow.

With the two swapped in a scratch copy, `esc` with the box open asks to leave the page, and all 235
tests in `components/process` still pass. Add a test for `esc` out of the open box. Better, have one
`back` on the page: give `headed` the way out that knows about the box, or let a page say its head's
`back` is its own.

### 4. Clear draft reaches a draft its button never did

`apps/ui/src/components/capture/Capture.svelte:135-151`. The Clear button is drawn only for a draft
kept from last time. The command is published for anything held, including words typed a moment ago
and files just picked. It does not ask, and there is no undo. `capture.md` describes this, so it is
written down, but the plan's task was to make the existing button a command. With no key it is
unreachable until the palette lands, where one wrong pick loses the note being written. Decide
before then: publish it only while the button is drawn, or ask first.

---

## Minor

### 5. References to names that are gone

- `docs/design/mobile/DECISIONS.md:171` says the keys are "as `bindings.ts` has them". That file is
  deleted here; it is `catalogue.ts` now.
- `apps/ui/src/components/item/Row.svelte:189` says the foot is where `close` and `save` are. They are
  `back` and `commit`.
- `apps/ui/src/components/queue/Queue.test.ts:997` and `:1023` name `close` and `save` too.

---

## Non-issues

- **A form's Cancel is a command `FormBar` builds and does not publish.** The page's head publishes
  `back`, and in all three forms both run the same `done`.
- **`t` with rows marked while the capture box is selected.** The box and the batch's bar publish at
  the same depth. The bar mounts later, so the batch has the key.
- **`D` on the route page discards at once, dropping a half-made decision.** The Discard button there
  already did, and "As built" names the key.
- **`Row` and `IndexLine` build every command for every row.** The list is a `$derived` read only
  while a row is hovered or swiped, so rows at rest parse no links.
- **`clear-filters` reads `list.filter` while the filter's count reads `reading.filter`.** The button
  it stands for was drawn from `list.filter` before.
- **The unpublished-entry test reads source rather than mounting.** The plan's stated fallback, and
  ADR 87 says what it does not show.
- **ADR 76 still names `bindings.ts`.** An ADR stands as it was on its date.

---

## Resolution

Resolved 2026-12-30, on the same branch.

- **1** is fixed in fe54eac3. `Edit.svelte` publishes again, outside the fading bar, and holds the edit
  it was drawn for, so nothing published reads a prop that has gone. The commands are defined once, on
  `Editing`, and the bar draws them. `queue/editing.test.ts` covers Cancel, `esc` and Save with the
  header drawn and a fade that takes time.
- **2** is fixed in fe54eac3. Each of the four carries a refusal while busy, and `Box` and `LinkRow`
  keep their words while the work is out.
- **3** is fixed in fe54eac3. A page has one `back`: a head may name what `esc` does where that is
  not its way out, and the route page's does. A test holds `esc` out of the words' box.
- **4** is fixed in fe54eac3 by publishing Clear only while its button is drawn: on the capture page,
  for a draft kept from last time. Offering it more widely is the developer's to decide.
- **5** is fixed in fe54eac3.
