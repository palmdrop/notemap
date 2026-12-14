# Review: Follow a link by key (`l`)

**Date**: 2026-12-06
**Status**: Open
**Scope**: `apps/ui/src/lib/command/item.ts`, `bindings.ts`, `item.test.ts`, `docs/specs/shell.md`, `docs/todo.md` (PR #141, `agent/follow-a-link-by-key` vs `main`)
**Plan**: `docs/plans/done/follow-a-link-by-key.md`
**Spec**: `docs/specs/shell.md`

---

## Overall

Matches the plan and behaves correctly. No bugs. The `l` key collides with nothing, the dispatcher already keeps it out of fields and dialogs, and no surface iterates the command list, so the command is never drawn. The one real cost is that `commandsFor` now runs a full markdown render, twice, on every recompute. The spec edit splits an existing amendment marker from its sentence.

---

## Bugs

None.

---

## Design

### 1. `commandsFor` now renders markdown on every recompute

`item.ts:127` — `links(holds)` calls `rendered()` (micromark, then a template parse and DOM walk), then parses the result a second time, then dedupes through a `Set`. Only `[0]` is used. `commandsFor` was documented as pure and cheap ("a surface can ask what a person could do right now"). It is a `$derived` in `Queue.svelte:398`, `Feed.svelte:268` and `Item.svelte:122`. It reruns whenever `current`, `pool.yes` or the item changes, so each selection step and each item refresh renders the whole note. The cost is bounded: one row on the queue and feed, one item on the page. It is also paid while editing, when `whileEditing` throws the result away. The jsdom/browser DOM dependency is fine, since `copyable()` already makes this file browser-bound. Cheaper options: make `link` lazy (resolve inside `run`, with presence checked some cheaper way), or memoise per `holds`. Worth a decision, not a blocker.

### 2. The spec's "Command" section is now untrue as written

`docs/specs/shell.md:2487-2492` — "`Actions` draws the list … a button and a key can never learn two different answers". The amendment at `:1351` carves out `l` for the register keyboard only. This section still reads as universal, and `:2534` ("a palette that lists every command … neither exists") is the only hint that `follow` is drawn nowhere. One line here, saying that a command may be published without a button, would keep spec and code in agreement. The same applies to the CONTEXT.md **Command** entry, though that one is looser.

---

## Minor

### 3. Amended marker detached from its sentence

`docs/specs/shell.md:1352-1354` — the new `l` sentence was inserted before `*(Amended 2026-11-24.)*`. That marker now follows the `*(2026-12-06)*` text, so it reads as dating the `l` sentence. Move the new text after the 2026-11-24 amendment, or put it in its own sentence. The inserted sentence is also one over-long line against a paragraph hard-wrapped at about 100 columns.

### 4. Comment claims what the code does not enforce

`item.ts:126` — "Published for the keyboard alone: no surface draws it." This is true only because `ItemBar` picks by id (`ItemBar.svelte:36`). Nothing stops a later surface from drawing it, and it goes stale the day the palette exists. The why is real (a command with no button is unexpected), but say "no bar picks it by id", or drop the second clause.

### 5. Test gaps

`item.test.ts:169-200`:
- No test that `l` is bound or dispatched. `bindings.ts:16` is unexercised: a typo in `follow: "l"` passes everything. Compare the sibling binding tests, if any exist.
- Order is untested: `follow` after `copy` and before `open`, per the plan.
- The `<https://one.example>` case asserts presence only, not the address opened.
- A relative or `mailto:` link is not covered. `followable()` refuses them, so they are fine, but the "would follow" wording rests on it.
- No test that `whileEditing` drops `follow`. It does, since it keeps only `tag`.

### 6. Plan's manual verification is not recorded

`docs/plans/done/follow-a-link-by-key.md` — the **Verify** step (select a row with two links, press `l`; the caret in the capture box types `l`) is not ticked or noted. The Unknowns (same-origin links, installed PWA) are open and the plan is already **Done**. Acceptable, but say so in the PR.

---

## Non-issues

- **`l` key conflicts** — no other `l` in `BINDINGS`. `dispatch` skips chords while a field has the caret, and while a dialog is open, unless `whileWriting` is set. So the capture box, tag chooser, place line, process surface and filter panel field all keep their `l`. The process surface publishes its own layer and does not publish `commandsFor`.
- **`run` with `window.open` instead of `href`** — settled. Verified: `+layout.svelte:213` sends `href` through `goto`.
- **Callers** — Queue, Feed and Item all get `follow` via the same `$derived`. Marked rows have no `current`, so no `l`. `whileEditing` filters to `tag`. Nothing iterates the list (`ItemBar` uses `commands.find`), and `BarAction` takes its chord by command id, so nothing draws `follow`.
- **Link extraction** — `links()` applies `followable()` (http and https only, absolute only), so `javascript:`, `mailto:` and relative links are excluded. Autolinks, `<…>` and `www.` are included. `www.` becomes `http://`, as it is rendered.
- **`noopener,noreferrer`** — `window.open` then returns `null` by design. `void` is correct.
- **Shipped trail** — the plan is Done, and `shell.md` has the dated 2026-12-06 entry, which links the plan. Last-updated is bumped.
- **Ticking `docs/todo.md`** — consistent with the existing `[x]` entries.
- **Relative `../markdown` import** — matches the file's other `../` lib imports; no alias covers it.

---

## Resolution

<!-- Add once findings are addressed. -->
