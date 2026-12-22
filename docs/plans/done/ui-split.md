# UI split

**Date**: 2026-12-17
**Status**: Done
**Spec**: `docs/specs/shell.md`
**Closed**: 2026-12-22

---

## Goal

> Queue and Feed draw their lists through one shared piece, `TagSet.svelte` is split along the
> concerns it mixes, `Queue.test.ts` is table-driven where cases differ only by input, and
> `apps/ui/src/lib/` is grouped into folders. A person using the shell notices no difference.

The last of four plans for Phase 6 of [audit-2026-12](../audit-2026-12.md), after
[client-split](client-split.md). It also takes Phase 7's `Row.svelte` item and Phase 8's
`Queue.test.ts` item, which the Queue/Feed change rewrites anyway.

---

## Where it stands

- `components/queue/Queue.svelte` (700 lines) and `components/feed/Feed.svelte` (498) each hold
  their own list logic. The audit reports the overlap, and the implementer maps it before
  extracting anything. Their tests are 3,935 and 1,057 lines.
- `components/primitives/controls/TagSet.svelte` is 917 lines.
- `components/item/Row.svelte:110` runs `notices.history.findLast` for each row drawn.
- `apps/ui/src/lib/` is flat, with 183 entries apart from the `command/`, `installed/`,
  `sharing/` and `worker/` folders. `$lib` reaches it from everywhere, so moving a file rewrites
  imports across the app.
- The `lib/` move conflicts with any other open UI branch, so it lands when none is open. None is
  on 2026-12-21: `new-design-fixes` and `drag-in-attachments`, both merged, were closed that day.

---

## Tasks

### Phase 1: Queue and Feed share their list

Depends on nothing.

- [x] _(2026-12-21)_ Create branch `agent/ui-split`
- [x] _(2026-12-21)_ Map what the two lists share and where they differ, under **Design** below, and commit it
      before the code. Where the two differ in a detail nobody would miss, one side wins and the
      logic is shared. Where the difference is something a person would notice, each surface keeps
      its own
- [x] _(2026-12-21)_ Extract it, as a module under `lib/` or a component, whichever the map shows. Each surface
      keeps what is its own _(`components/list/`: `listing.svelte.ts` and `List.svelte`, beside
      `itemHref` and the search line they reach; the hold itself is `heldIn` in `lib/list/held.ts`)_
- [x] _(2026-12-21)_ `Queue.test.ts` is table-driven where cases differ only by input. Tests of the shared part
      move beside it, run once rather than per surface
      _(45 queue and 8 feed tests moved to `list/List.test.ts`, run on a fixture listing; 13 feed
      tests that repeated a moved one dropped, and the queue's order test made a table over both
      surfaces. Few queue cases differed only by input: the hovered row's offers, selected or not,
      are one table. A new test covers the selection moving to the row that took its place, which
      nothing tested. 185 cases before, 175 after)_
- [x] _(2026-12-21)_ Verify: `pnpm check`
- [x] _(2026-12-21)_ Commit

### Phase 2: `TagSet.svelte` and the row

Depends on nothing.

- [x] _(2026-12-21)_ `TagSet.svelte` split along its concerns, named in **Design** first. Its tests follow the
      pieces
      _(`controls/tags/`: TagSet from 917 lines to 559, beside `Carried`, `Offer`, `Question`,
      `asking.svelte.ts` and `offer.ts`. The two TagSet tests that checked only which rows are
      offered moved to `offer.test.ts`, with `valueRows`, which had no direct test. A trigger
      tag's drawn name is `triggerName` in `lib/trigger.ts`, in place of four copies)_
- [x] _(2026-12-21)_ A row reads its notice without walking the whole history: an index by item, kept by
      `notices`. A test that the right notice is drawn as notices arrive and leave
      _(`notices.pointingAt(href)`, the history grouped by where each notice points)_
- [x] _(2026-12-21)_ Verify: `pnpm check`
- [x] _(2026-12-21)_ Commit

### Phase 3: `lib/` in folders

Depends on Phases 1 and 2, and on no other UI branch being open.

- [x] _(2026-12-21)_ Write the grouping under **Design**, folders by concern: the vocabulary of `CONTEXT.md`
      where it fits (routing, tagging, capture, the log…), then the shell's mechanics (motion,
      input, layout). Keep it short, and get no folder to a single file
- [x] _(2026-12-21)_ Move the files with their tests, and rewrite the imports. Add `$lib/<folder>` aliases only
      if ADR 0025's rule calls for them
      _(14 folders; 112 files and their tests and fixtures moved, 202 files' imports rewritten; no
      new alias)_
- [x] _(2026-12-22)_ Verify: `pnpm check`, then build the UI and open it staged
      (`agent stage agent/ui-split`): the queue, the feed, an item, the route page, settings
      _(`pnpm check` and the build green, 2026-12-21; smoke-tested staged by the developer, 2026-12-22)_
- [x] _(2026-12-21)_ Commit

### Phase 4: close

- [x] _(2026-12-21)_ `docs/specs/shell.md` and `docs/specs/shell/*` updated where they name a file that moved _(two
      paths in shell.md; the audit's open items that point at moved code)_
- [x] _(2026-12-21)_ [audit-2026-12](../audit-2026-12.md): Phase 6's last three items, Phase 7's `Row.svelte`
      item and Phase 8's `Queue.test.ts` item ticked, each linking this plan
- [x] _(2026-12-21)_ Open the PR, review it into `docs/reviews/`, resolve the review _([review](../../reviews/done/ui-split-2026-12-21.md))_

---

## Design

_(Each phase's split goes here before its code.)_

### Phase 1: what Queue and Feed share

Read from `Queue.svelte` and `Feed.svelte` on `main` at 890b1c5e. Most of what they share is
line-for-line the same: about 250 lines of script and 150 of markup in each.

**The same in both**, apart from naming:

- the `footed`, `moved`, `refused`, `shown`, `motion` and `back` derivations, each over the
  surface's own store;
- marking and the batch: `Marking`, `batched`, `extend`, the `keepOnly` effect, and the
  `Marked` and `Confirming` markup;
- `select` through `picked`, `reveal`, and `walk`, including reading past the last row;
- the selected row's commands (`commandsFor`, `reached`) and the published list: `listCommands`,
  `markCommands`, filter, search and view;
- `read(view)` and the `FilterPanel`;
- the row snippets (`heading`, `entry`, `whole`, `opened`) and both views' markup: `Refused`,
  `Skeleton`, `Index` or the day-headed rows, then `More`.

**Different in a detail nobody would miss.** One side wins and the code is shared:

| Where | Queue | Feed | Shared as |
| --- | --- | --- | --- |
| Where the selected row stood | an index | an index with the order and key it was read in | the feed's: a stale index falls back to `placeOf` after the order changes, rather than landing anywhere |
| The selected row the client stops holding at all | the selection moves to the row that took its place | the selection points at nothing, and `j` starts at the top | the queue's |
| `onprocess` from an index line | looks the item up in `rows`, then opens it | opens the id | the feed's: both are `quick.open(id)` |

**Different in a way a person would notice.** Each surface keeps its own, passed in:

- **Which rows are drawn.** The queue adds rows in their routing window (`seen`, `asked`,
  `windowed`, `inWindow`, `withWindows`: about 110 lines) and refused captures from the outbox
  (`RefusedRow`). The feed, read by processed time, holds a row a decision moved where it was
  selected. Both then hold the selected row's own copy where it stood: one function in
  `lib/held.ts`, beside `placeOf`, whose processed-time reorder applies only where the list is
  read that way, so the queue never reaches it.
- **The capture box at the head of the queue.** `atCapture`, `toCapture`, `captureFocused`,
  walking up off the first row into the box, `enter` into it, and its three commands. The shared
  part takes an `ontop` for walking up off the first row and a `deselect` that the queue widens.
- **What an empty list says.** The feed draws its empty state in the register and hides the index
  while bare; the queue keeps both views drawn and puts `Drained` after. A snippet each.
- **The queue's own furniture.** The + on a phone, the held hint, the title, arriving with
  `?selected=`, `swiped.shut` on leaving, `firings` on each row, `shelves` on the index.
- **The feed's own.** `revises` on the row's commands, and day headings by the key it is read by
  (`dayAtFor`).

**Shape.** Two pieces. The circularity, which rows are drawn depending on what is selected and
selecting on which rows are drawn, was first meant to be the surface's: a class it builds, from
whose `selected` it derives its rows. What landed turns it round, so the listing holds both sides.

- `components/list/listing.svelte.ts`: a factory each surface calls while it is set up, given its
  store, its loader, and its `surface`, which also says whether a sealed row's edit revises it (the
  feed's do). It holds `selected` and the held row's copy, derives `rows` through `heldIn`
  (`lib/list/held.ts`), and holds the marking and the batch, filtering, `select`, `deselect`,
  `walk`, `extend`, `reveal`, the published commands and the `footed`/`moved`/`shown`/`motion`
  state. The surface's hooks are `live` (the rows it draws before the selected one is held in
  them: the queue's routes in their window), `ontop`, `ondeselect`, `onenter` (when nothing is
  selected) and extra commands. It lives in `components/` since it reads `searching` and
  `itemHref`, which `lib/` never imports.
- `components/list/List.svelte`: the markup both draw, given the listing and snippets for what a
  surface adds around it (`head`, `empty`, `after`) and on a row (`firings`).

Each surface keeps its own furniture: the queue at about 290 lines, the feed at about 50.

**Tests.** Of `Queue.test.ts`'s 137 tests, about 60 are walking, marking, batching, the held row
and the views, which are the listing's: those move to `List.test.ts` and run once, and `Feed.test.ts`
drops the ones it repeats. About 40 are the row's own (swipes, hover, editing and its leaving,
trigger tags waiting on an edit), mounted through the queue; they stay where they are, since moving
them to `Row.test.ts` is outside this plan. The rest are the queue's own. Table-driven where cases
differ only by input; the count before and after goes in the commit.

**Open.** The audit's open item on a batch or an edit leaving a row drawn where it stood until the
selection moves is about the hold rule this phase moves. The extraction keeps the behaviour as it
is; settling that item is its own change.

### Phase 2: what `TagSet.svelte` mixes

Five concerns in one file, which move into a folder of their own,
`components/primitives/controls/tags/`:

- **A carried tag**: its chip, the states it is drawn in (filed, waiting, filtered, on only some,
  a trigger tag), and its `×`. `Carried.svelte`.
- **Which rows are offered**: the empty line's handful with trigger tags apart, the narrowed list,
  the row for a fresh name and where it goes, and a field's values. Pure, so `offer.ts`, with its
  own unit tests.
- **The offer drawn**: the listbox of rows, walked and taken, used both under the line and in the
  question. `Offer.svelte`.
- **A trigger tag's question**: which field is asked, what the destination lists for it, giving a
  value and stepping back. `asking.svelte.ts`, and the dialog it is drawn in, `Question.svelte`.
- **The control itself**: the line, its keys, the `+`, the field layout and the phone's sheet.
  `TagSet.svelte`, which composes the rest.

`controls.test.ts` holds the order selector's tests and TagSet's: each goes beside its component.
The trigger tag's name without `route/` is written out in six places; it becomes one function in
`lib/trigger.ts`.

A row reads its notice through an index kept by `notices`, keyed by item, in place of
`history.findLast` per row.

### Phase 3: `lib/` grouped

By the vocabulary first, then by the shell's mechanics. Tests and fixtures go with their files;
`command/`, `installed/`, `sharing/` and `worker/` stay as they are.

| Folder | What it holds |
| --- | --- |
| `capture/` | draft, attachments, channels, dropped, receiving, walking, picking, refused, landed |
| `routing/` | routing, firing, firings, processing, quick, quicking, records, outputs, output, forecast, path-line, cut, presence, vocabulary, capability |
| `templates/` | templates, template-draft, template-state, trigger, arguments, asked |
| `destinations/` | destinations, destination-state, described, roots, looks, names, naming, candidate-browsers, candidate-cache, candidate-list, schema-form |
| `item/` | lineage, excerpt, edit-on-open, last-opened, markdown, link, unfurls, highlighting |
| `batch/` | batched, batching, marking, selecting |
| `list/` | filter, filtering, order, view, held, held-hint, paging, refusal, scroll-mark, arrival, by-name, steady |
| `log/` | log, actions, batch-log, kinds, action-log |
| `status/` | notices, outgoing, tallies, said |
| `client/` | client, session, reachable, observed, pending, undrained-since, waited |
| `input/` | pick, swipe, swiped, swiping, holding, keyboard, modality, caret, clipboard |
| `motion/` | motion, moving, anchored, shown |
| `frame/` | breakpoint, handedness, theme, heading, framed, fitted, visible, trail, lasting, preload, leaving |
| `time/` | stamp, when, days |

No `$lib/<folder>` aliases: `$lib` already reaches every folder, and ADR 0025 adds an alias only
where a folder is crossed into relatively.

---

## Unknowns

- **How much Queue and Feed really share.** If the map shows little beyond markup, Phase 1
  shrinks to that, and the item says so in the audit.
- **Whether the `lib/` move is worth its churn.** If the grouping comes out unclear, or other UI
  work is open, Phase 3 is dropped here with the reason, and the rest of the plan stands.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A refactor, guarded by the existing tests. A table-driven test checks the same cases as the tests
it replaces: count the cases before and after.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
