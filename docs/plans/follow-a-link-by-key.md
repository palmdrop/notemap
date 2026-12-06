# Follow a link from the selected row by key

**Date**: 2026-12-06
**Status**: Done
**Spec**: `docs/specs/shell.md`
**Closed**: 2026-12-06

---

## Goal

With a row selected on the queue or the feed, or on an item's own page, `l` opens the first link
in the item's words in a new tab. An item whose words hold no link has no `l`, and nothing on
screen draws a button for it.

---

## Settled

- Key `l`. `o` stays `open` (the item's page or its history).
- The **first** link only, in the order written: whatever `links()` (`apps/ui/src/lib/markdown.ts:55`)
  returns first for `client.says(item)`. That is exactly what the rendered row lets a reader
  click: GFM autolinks included, anything `followable()` refuses already dropped.
- Words only. Not an attachment, not a source's or original URL. An are.na Link block qualifies
  because the relay writes its URL into the words (`apps/relay-arena/src/arena/relayed.ts:56`).
- Keyboard only for now. It is a published command like any other, with an id and a label, so a
  palette lists it once one exists. Nothing draws it today without being told to: `ItemBar` picks
  its commands by id (`ItemBar.svelte:36`) and nothing iterates the list.
- Id `follow`, label `Follow link`.
- A `run` command, not an `href`: the layout's key handler sends an `href` through SvelteKit's
  `goto` (`apps/ui/src/routes/+layout.svelte:213`), which is in-app navigation. `run` opens a new
  tab with `noopener,noreferrer`, the same as a clicked link in the rendered words
  (`markdown.ts:23-29`).
- Absent, not refused, where there is no link: a refused command has no key anyway, and no
  surface would draw the reason.

## Spec change

`shell.md:1347` lists the selected row's keys and closes with *"So a key reaches exactly what a
button reaches, on either surface."* `follow` makes that false. The amendment adds `l` to the list
and names it as the one key with no button, until a palette lists the commands a surface
publishes. Dated, in the section's amended-line style.

---

## Tasks

### Phase 1 — the command, its key, the spec

- [x] Create branch `agent/follow-a-link-by-key`
- [x] `commandsFor` (`apps/ui/src/lib/command/item.ts:71`) adds `follow` where the item's words
      hold a link. It goes after `copy` and before `open`, keeping the rule that what leaves the
      row comes last.
- [x] `bindings.ts`: `follow: "l"` among the item's own commands
- [x] Tests beside `item.test.ts`: present with the first link when there are several; absent
      with no words, with words but no link, and with only a `javascript:` link; a bare URL counts;
      `run` opens a new tab on that address with no opener
- [x] Amend `shell.md:1347` as above
- [x] Tick the todo line in `docs/todo.md`
- [x] Typecheck, lint, `pnpm -r --no-sort --silent test`
- [x] `git commit` — `feat(ui): l follows the first link in a selected item's words`

**Verify**: green typecheck, lint and tests. In `pnpm --filter ui dev` (or `agent stage`), select
a queue row holding two links and press `l`: the first opens in a new tab and the shell stays put.
A row with no link: `l` does nothing. With the caret in the capture box, `l` types an `l`.

Depends on: nothing.

---

## Unknowns

- **Same-origin links.** A link to the daemon's own origin (an item page shared into a capture)
  would also open in a new tab, not navigate in place. Accepted for now. If it reads wrong, the
  fallback is `goto` for same-origin addresses, settled in its own change.
- **Installed shell.** `window.open` from the installed PWA should hand off to the system
  browser. Check it once on the phone build. If it opens inside the app window, that is the
  browser's behaviour for every link in the words too, not this command's.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

`pnpm test:stack` is not needed: nothing crosses the HTTP surface, the host's wiring, the
client's transport or the config file.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
