# Review: designs the specs still describe after the code replaced them

**Date**: 2026-12-14
**Status**: Resolved
**Scope**: `docs/specs/*.md`, `CONTEXT.md`
**Plan**: `docs/plans/done/specs-describe-the-current-design.md`

---

## Overall

Six read-only Sonnet agents read the eight specs against the code. They listed every passage that
describes a design the code no longer has, and every passage of reasoning about a design that was
later reverted. Each entry names the file and line in the code that shows the current design. The
riskiest entries were checked by hand: the trigger tag's give-back, the held row, authentication
in http-v1.md. These are the cases where the code might have been the one that was wrong, and in
each the spec contradicted itself and the code matched its newer half.

This is the worklist for Phases 3 to 6 of the plan. Line numbers are as of `251c9bec`. Dated asides
are not listed: `spec-dated-aside` finds every one of them.

**shell.md is the outlier.** Its first half still describes the register-era shell — the rail,
action strips on rows, the list head with `filter ▾` and `tags ▾`, a process surface in ruled
regions, a record opened in place. The shell was redrawn phone-first after that
([ADR 71](../../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md),
[ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)), and much of the text was
never rewritten. Rewriting it means describing the shell from the code and from
`docs/design/mobile/`, not editing passages one by one.

Findings that are not about the specs:

- `apps/daemon/src/errors/refusals.ts:139` says `unreachable` cannot be raised on a route.
  `packages/core/src/pool/routing/prepare.ts:177` raises it. The comment is stale.
- `sync.md:48-50` says the outbox never carries deliveries. A replayed `tag` operation carrying a
  trigger tag fires its template on the daemon, so one can cause a delivery. Not settled.

---

## shell.md, lines 1–1908

Replaced designs:

- `47-52` — `/items/:id` is not a surface — it is: `routes/items/[id]/+page.svelte`
- `193-199` — the capture field takes the caret when the queue is drawn — `focus={false}`,
  `components/queue/Queue.svelte:510`; same at `1751-1752`
- `367-376` — the collapsed row's rail holds date, time and tags, with pending under the stamp — the
  rail holds the time; tags are in the body, pending is a corner dot, `item/Row.svelte:486-595`
- `381-385`, `649-653` — a trigger tag is its name in bold small caps — route icon and name,
  bordered, `primitives/marks/Trigger.svelte:15-19`
- `387-392` — a selected row is a ruled box with an action strip as its foot — tinted `bg-picked`,
  no foot but the edit bar, `Row.svelte:479,594`
- `415-419` — leaving an edit asks `unsaved changes to <stamp>` with keep editing / revert / save —
  `lose your changes?` with Keep editing / Lose changes / Save, `item/Edit.svelte:164-172`
- `464-468` — every row reserves the action strip and box edges — none drawn, `Row.svelte:486-600`
- `560-563` — the index stamp is date and time, with a fixed gap past half a day — always read by
  day, time only, `queue/IndexLine.svelte:121`
- `572-582`, `623-626`, `642-643` — the list head holds `timeline ▾`, `tags ▾`, the order and
  `clear 2` — no list head: order and view are in the filter sheet, opened from the header's icon,
  which carries the count; clear is Reset in the sheet's foot, `tags/FilterPanel.svelte:309-320,410`,
  `frame/Header.svelte:35-36`
- `617` — the filter's foot is `clear n` and Show — Reset and `Show n`, `FilterPanel.svelte:410-419`
- `641`, `730` — taken tags and bands are marked `▸` — ticked boxes, `FilterPanel.svelte:329-338`
- `674-682`, `693-695`, `714-717` — search is a line in the list head, and the control reads
  `filter 3 ▾` — search is in the header, and the filter is an icon with a count,
  `Header.svelte:35-36,123-135`
- `866-870` — the deep tier is reached from `process`, a swipe, the feed and the item — from the
  quick route's More options, `process/Process.svelte`
- `872-876` — three regions, two columns from 64rem — item left and steps right from 900px,
  `Process.svelte:209,214`
- `878-895` — the head holds the capture with `edit`, then a box with `restore` and `done` — Edit is
  in the check step, with Restore and "Use these words", `process/Check.svelte:98-111`
- `897-902` — ruled sections for destination, output, place, tags and preview — steps where / how /
  place / check, `Process.svelte:294-310`
- `904-926` — the destination field narrows templates, destinations and `otherwise` — the band is
  `other`, on a phone only; wide, Discard and Manual are in the item's bar, `routing/Where.svelte:94`
- `933-938`, `952-959` — a taken template draws its place read-only with `edit` — Questions steps,
  and the check says "set by X; change it for this route", `process/steps.svelte.ts:239`
- `996-1003` — the foot holds previous, next and `route` — Back / Next / Route on a phone, Route
  alone wide; previous and next are keys, `Process.svelte:335-385`
- `1016-1019` — `esc` comes back with `?selected=<id>` — `trail.leave`, nothing selected; nothing
  writes the param, `Process.svelte:137-139`
- `1113-1133` — remembered places listed beside the path line with counts — `PathLine` draws the
  tree; remembered places feed the ghost, `routing/PathLine.svelte:141-142,502-540`
- `1354-1366` — a `words` row with `rewrite`, worded apart from the row's `edit` — both are Edit,
  `Check.svelte:104-111`
- `1509-1512`, `1519-1526` — `open` is the last action on rows; the item's actions are the row's —
  rows draw no actions; the item's bar has Discard, Manual, Route, and ⋯ holds Edit, Copy, History,
  `item/ItemBar.svelte:98-132`
- `1533-1534` — `from cache` is in the rail — a line under the words, `item/Item.svelte:249-258`
- `1544-1593`, `1620-1630` — the item is a register; a record is a folded line opened in place, in
  a ruled frame — words, a boxed Routing of rows linking to `/records/{id}`, then tags; the record
  page has a state box, facts and a bar, `Item.svelte:229-296`, `record/Record.svelte:422-516`
- `1632-1659` — `withdraw` and `reinstate` on the item, the record and the log, the name struck
  through — on the record page only, with a Withdrawn state box, `Record.svelte:420-445,500-508`
- `1675-1703` — a selected row's foot holds the actions — no foot; actions are the item's bar or the
  hover icons, `Row.svelte:594`
- `1862-1865` — the gutter bar is solid when marked and outlined at the cursor — marked rows are
  `bg-chosen`, the cursor an outline, `marks/Gutter.svelte:16-23`, `Row.svelte:471-478`
- `1874-1881` — in batch mode the list's head holds count, discard, all, clear — the header does,
  `Header.svelte:68-110`

Reasoning about reverted designs:

- `624-629`, `693-696` — a tags view and a line of tags, each drawn and taken out the same day
- `1192-1195` — the struck-through "list drawn only while it has the caret"
- `1392-1398` — "superseded, kept for its reasoning": a change drops the preview
- `1509-1512` — "making the row's body navigate was the rejected half" — a click on the selected
  row opens the item, `Row.svelte:297-306`

## shell.md, lines 1909 to the end

Replaced designs:

- `1947-1967` — carried tags are pressed words; a press selects, then `×` slides in — chips, `×`
  always there, `controls/TagSet.svelte:370-372,519-600`
- `2123-2125`, `3660-3663` — the status line says `N pending` and the queue's count, on every
  surface — `N waiting` with a dot, on the queue, feed and log, `status/Counts.svelte:24-33`
- `2126-2129`, `2151-2164` — pending is a ruled square, asking three stepping squares — a corner
  dot and a spinner, `marks/Dot.svelte`, `marks/Asking.svelte:55-64`
- `2470-2476` — five kinds are said out loud — seven, with `delivery-withdrawn` and
  `delivery-reinstated`, `lib/action-log.ts:12-20`
- `2523-2525`, `3438`, `3571-3572` — no count of the queue exists — `/v1/counts` gives it, drawn in
  the menu and drawer, `frame/Menu.svelte:30-58`
- `2560-2561` — a log record opened by a press grows — it links to the record's page
- `2563-2592`, `3631` — the order control is a chooser in the head with `latest processed`, its key
  remembered per surface, and `filter 2 ▾` — two segmented rows in the filter sheet, one key,
  `controls/OrderSelector.svelte:50-80`, `lib/order.ts:78`
- `2631-2645` — the settings menu is in bands — quiet group labels, `settings/Menu.svelte:34-52`
- `2674-2691` — settings is the register grid, with `9rem` uppercase facts, and no marks but `+` and
  `↗` — a `--spacing-settings` column, `6.5rem` small labels, icons by kind,
  `routes/settings/+layout.svelte:28-50`, `primitives/rows/Facts.svelte:11`
- `2704-2744` — destinations expand in place, disabled ones hidden behind `show N disabled`, the
  form drawn under the row, an inline delete line, `use it anyway`, and `default (none)` — each has
  its own page (`?open`, `?open&edit`), disabled ones are drawn muted, delete is a dialog, the form
  has a docked bar, `settings/Destination.svelte:121-218`, `settings/DestinationForm.svelte:201`
- `2746-2760` — templates open in their row with uppercase facts, and `a template needs a name` —
  their own page, and `Name it to save.`, `settings/Template.svelte:117-217`,
  `settings/TemplateForm.svelte:339,372`
- `2782-2788` — accounts carry `edit` and `remove` in their row — a page each; remove is a dialog in
  the form, `settings/Accounts.svelte:122-176`
- `2794-2804` — the access and API lines' wording — `<b>No password.</b> …`; `api` with
  `reference ↗`
- `2815-2866` — storage's `SIZE` column, `142 assets in 140 files`, and `reclaim now` — a Stats
  block, and `Reclaim {size}`, `settings/Storage.svelte:202-330`
- `2891`, `3538-3543`, `3640` — `ROWS` under Appearance, and furling the rail — gone; Appearance has
  theme and hand, `settings/Appearance.svelte`
- `2896-2899` — pool settings are `yes`/`no` with the chosen bold — `Segmented`,
  `settings/PoolSettings.svelte:68-79`
- `2945-3015` — the log's rail holds the stamp and kind, rows are unruled, a routing row opens in
  place — time only in the rail, kind and fact on the first line, every row ruled, the record on its
  own page, `log/LogRow.svelte:159-191`
- `3021-3062` — history and batch heads say `HISTORY` and `BATCH`; views are a `views ▾` panel with
  `▸` — `this item` / `this batch` bands with an `All of the log` box; views are toggles in the
  filter sheet, `log/Log.svelte:181-220`, `log/Views.svelte:43-65`
- `3079` — the log's half-day gap — only the queue's index has one
- `3297-3298`, `3415-3419` — old register widths kept until views are redrawn — none is in
  `tokens.css`; every view is redrawn
- `3434` — nothing navigates away to process — the route page `/items/[id]/process`
- `3666-3683` — notices oldest first, the newest sliding in at the bottom — newest first,
  `status/Panel.svelte:60-64`
- `3686-3689` — every way out of the queue is behind one control — Manual, Discard and Route on the
  row, discard in one press with undo, `Row.svelte:540-563`
- `3719-3721` — `routing <template>` — `Sending to **Vault**`, `status/Panel.svelte:72-76`
- `3749-3750` — the daemon is reachable, unreachable or unasked — available or unavailable,
  `settings/Server.svelte:40-48`
- `3755` — the log's rail holds the date — the time, under a day band

Reasoning about reverted designs:

- `2025-2032`, `3496-3499` — the chooser costs nothing because the composer only opens when
  reachable — it opens offline
- `2102-2108`, `3435-3437`, `3738` — only the chosen destination is ever described — settings and
  the tag line describe every one, `controls/TagSet.svelte` `askAhead`
- `3456-3464` — "no skeletons" — skeletons after 250ms, `marks/Skeleton.svelte`
- `3475-3487` — the held row "retired 2026-09-14" — the queue still holds the selected row and a
  route's row through its window, `queue/Queue.svelte:137-255`
- `3489-3505` — one way out of the queue, discard costing two gestures
- `3515-3523`, `3529-3537` — "settings is not a register", and the destination list as the probe —
  both superseded, by the phone-style list and by `/v1/health`
- `3544-3560` — "routing is a modal, not a panel" — the route page and the quick sheet
- `3567-3570` — pending as muted ink in the rail
- `3573-3574` — "one theme mocked" — every colour role is a `light-dark()` pair,
  `styles/tokens.css:19-52`

## core.md

Replaced designs:

- `125-127`, `1240-1245`, `1724-1725` — a route made by hand attempts once, inline — every decision
  reserves and enqueues a job due the undo window later, `pool/routing/route.ts:25-100`
- `430-437` — a delivery landing after purge appends `routed` and refuses — the job finds nothing
  and appends nothing, `pool/routing/delivery.ts:89-112` (purge is not built either way)
- `1254-1256` — only a tag-fired reservation gives its tag back — any template-made one does,
  `pool/templates/fire.ts:180-201`; the spec's own `1058-1060` says so
- `1370-1373` — a pool without a mirror loses ADR 9's drop-and-rebuild path — stored data changes
  only by migration ([ADR 81](../../adr/0081-a-live-pool-changes-only-by-migration.md))
- `1473-1476` — a source registry in configuration declares `autoRequest` — none exists
- `234-235`, `1745-1746`, `1831-1832` — there is no revision chain, and a second edit appends a
  second revision — the chain exists, and a second edit is refused `not-head`, `pool/edit.ts:131-133`,
  `pool/lines.ts:8-18`

Reasoning about reverted designs:

- `244-248` — the refusal to classify a revised item, and why it was wrong
- `369-371`, `396-399` — before the store held the asset registry; the sweep deleting blobs after
  commit
- `444-455`, `503-509` — the queue not taking an order, and last touch as its key
- `625-630` — destinations as configuration
- `665-670` — routing requiring a reachable destination
- `1382-1391` — an asset reference carrying the blob hash
- `1466-1472` — the source registry
- `1644-1649` — the `frontmatter|hashtags|none` switch, now `hashtags?: boolean`
- `1809-1814` — `root_id` and `revision_depth` in the feed key

## CONTEXT.md

- `525-526` — Routing record: only a tag-made record gives its tag back — any template-made one does

## client.md

Replaced designs:

- `1389-1393` — `sending` does not survive its process — it is a lease, `outbox/outbox.ts:80`
- `1359-1361` — online only, offline a seam — the offline slice is built, `ports/store.ts`
- `1016-1018` — the web draft keeps words and tags and nothing else — also tag arguments and held
  attachments, `apps/ui/src/lib/draft.ts:1-16`

Reasoning about reverted designs:

- `899-906`, `1376-1379` — the window before hand-over placed in the outbox, refuted twice
- `1408-1415` — reachability on the `Transport` port, which was never built

## http-v1.md

Replaced designs:

- `24-30`, `89-91`, `105-108`, `133-135`, `2154-2157` — authentication out of scope or not yet
  built — sessions, tokens and accounts, `apps/daemon/src/middleware/authenticate.ts`
- `201-205` — health once said nothing else belonged
- `495-507` — the queue's content-time key — capture time
- `708-709`, `890-892`, `2042-2044` — `item-superseded` — gone; `not-head` refuses
- `2061-2065` — `asset-hash-mismatch` — gone
- `1321-1329`, `1424-1425` — the route's inline attempt, `rejected-by-destination` and
  `delivery-outcome-unknown` — a pending job and `200` with `until`
- `995-997` — destinations once stable — not stable
- `785`, `795-808` — tags by most-used, `lastAdded`, the chain exclusion — frecency; `items` and
  `unprocessed`
- `2112-2113` — client generation deferred — types are generated from `openapi.json`

Reasoning about reverted designs:

- `2139-2141` — the hand-rolled UUIDv7
- `503-507`, `890-892`, `795-799` — the reasons for the content-time key, the old revision rule and
  `lastAdded`

## mirror.md

- `455-457`, `476-478` — the format is cheap to change before the freeze, and drop-and-rebuild —
  the pool is live, [ADR 81](../../adr/0081-a-live-pool-changes-only-by-migration.md)
- Reasoning: `189-193` (abandoned jobs counted as pending), `274-286` and `496` (`asset-missing`)

## security.md

- `24`, `28-30`, `95-98`, `127-128`, `148-152` — authentication to be built, or the proxy's — the
  daemon authenticates
- `335-341` — the content-type rule skipped bodyless writes — it covers every write
- Reasoning: `219-224` (plain HTTP once a refusal), `664-669` (the bodyless gap), `704-711` (no
  authentication for now), `727-731` (`POST /v1/assets`, now `PUT /v1/assets/{id}`)

## sync.md

- `45-50` — routing no longer requires a reachable destination, with the old rule beside it

## cli.md

None.

---

## Resolution

1. **Fixed.** shell.md, both halves: split into `shell.md` and `docs/specs/shell/`, each file
   rewritten from the code, `docs/design/mobile/DECISIONS.md` and ADRs 71–76, and reviewed side by
   side. Where the code and the design disagree the spec says what both agree on, and the
   disagreement is in the audit's Phase 9. The code findings are in its open items.
2. **Fixed.** core.md and CONTEXT.md, rewritten and trimmed (#159).
3. **Fixed.** client.md and http-v1.md (#158).
4. **Fixed.** mirror.md, security.md, sync.md and cli.md (#157).
5. **Fixed.** The two findings not about the specs are in the audit's open items; sync.md now says a
   replayed trigger tag fires its template.
