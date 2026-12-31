# Developer TODOs

## Shell — layout and interaction

- [ ] explore graph/canvas views

- [x] command palette

- [x] rebinding keys

- [ ] commands offered on every page: Add a destination, a template, an account or a token, which are
  offered only on their own section now. Perhaps settings too, each picked from in the command
  palette as the theme is.

- [ ] `j` and `k` in the log, in settings and in a batch's route, tag and Manual sheets, which have no
  walking. After [keyboard routing](plans/done/keyboard-routing.md), whose walk they would share.

- [ ] more vim keybindings - full vim editor in capture input (desktop, configurable) and vim shortcuts like "gg" and "G" in other parts of the app.

- [ ] **Nothing bounds a surface being drawn.** A page is exempt from the cache's 500-item cap and
  nothing trims it, so a long scroll holds every row it read. Wants a windowed page that re-reads
  what it dropped ([client.md](specs/client.md#what-the-cache-keeps),
  [review](reviews/done/cache-with-readers-2026-08-26.md)).
- [ ] **Virtualise the lists?** Coming back to a list builds every row before its place: 175 rows,
  about a second at 6× CPU (2026-11-26). Costs: uneven row heights, `j`/`k` and range marking,
  find-in-page and screen readers see only what is drawn.
- [ ] **One observer for the feed's rows.** `Row.svelte`'s `onScreen` makes one
  `IntersectionObserver` per row. A cleanup, not a speed-up (12ms for 125 rows).
- [ ] **Animate a row moving to its new place.** In the feed read by processed time, a row let go
  of after a decision jumps to the head, and the eye loses it. A FLIP move would show where it went.

- [ ] **The item page scrolls on a phone with nothing to scroll.** Not reproduced in emulation
  (2026-11-30): needs which of a tab or the installed app, and a remote-debugging look
  ([plan](plans/done/new-design-fixes.md#phase-6-the-item-page-scrolls-when-it-has-nothing-to-scroll)).

- [ ] routing icon favicon with transparent background so it does not look square in the browser tab

## Composer and capture

- [ ] Consider capture templates: on capture time, I select a capture format which auto-tags and auto-routes (optionally) the finished capture when it is committed.
  - Routing is already free: a capture carrying a trigger tag fires its template. Left: the format.

- [ ] auto-route from relay to destination, for example, configure are.na inbox -> notemap -> template -> destination

- [ ] a proper file-picker library would be ideal, or a more traditional file picker/navigation flow at least, while still allowing text-first input

- [ ] A picker for a destination's `root` in the destination form. Needs a listing before the
  destination exists, and on the fs kind that lets a session enumerate the host's directories.
  Decide that first.

- [ ] searchable files/folders in webdav/fs destinations, investigate if possible

- [ ] consider source to destination auto routing: for example, I might have an inbox that I *always* want routed to a specific destination, using a template.

## Templates

- [ ] add template descriptions
    - and show description, or excerpt, when template is minimized in the settings view

- [ ] Add a way to append text, or insert {{templates}} INSIDE the output of a capture. Requires capture output.
- [ ] add way of picking a separate location for note and assets when using templates
- [ ] Should a template restrict who can fire it? A source-supplied trigger tag fires by design
  ([ADR 34](adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)), so a system
  outside notemap can cause a delivery. If that bites: a per-template restriction.
- [ ] Should a trigger tag come off once it has fired? Staying keeps why the item went where it
  did, but routing it through the same template twice needs the composer
  ([batch-processing](plans/batch-processing.md)).
- [ ] A trigger window per template rather than per host? One number in `config.toml` today. Wait
  until one number has proved wrong both ways.

## Seeing what happened — log, routing records, revisions

- [ ] **Does the shell rewrite a processed note?** `edit` is offered only while unprocessed. Either
  a processed row gets an edit that makes a revision, or shell.md says it never does.
- [ ] Where revisions *appear*: grouping a revision beside its ancestor (client-side, on
  `revisionOf`), and whether queue-by-last-touch comes back as a reader's option.

## The client

- [ ] **rxjs is most of a Node shell's bundle.** The root barrel resolves to the CJS build, which
  cannot be tree-shaken: 279KB of a 472KB bundle, about 7ms per process start, paid by the CLI and
  Raycast on every launch. The browser build tree-shakes it. Whether the client needs rxjs at all is
  the real question ([plan](plans/done/client-store-on-a-filesystem.md)). Replacing it with an
  in-house observable was deferred from [audit-2026-12](plans/done/audit-2026-12.md): not worth it
  yet, and it may never be.
- [ ] **Signed asset URLs. The developer implements this, with guidance. No agent builds it
  unattended.** An `<img>` cannot carry a bearer token, so a shell on another origin cannot draw
  assets. security.md owes a short-lived signed URL ([research](research/mobile-shell.md)).
- [ ] **An edit's tags blink off as it lands.** The settlement draws the pool's answer, which
  carries none of the edit's tags yet, and the tag operations that send them are enqueued only after
  the store has dropped the edit (`outbox/outbox.ts`, the landing). Until then the copy shows the
  item without them, and nothing keeps a log action off them. Either enqueue the next operations
  in the same state change as the settlement, or have the settlement draw them.

## Classification

- [ ] Try JEV for typesafe AI classification/suggestions

## Routing — templates, rules, conversion

- [ ] capture merging: related to batch processing, select multiple capture rows, and/or filter by tags, then process all these at once -> a collective routing record with the body being a merged version of all the items. One frontmatter, one foot of hashtags

- [ ] Conversion - changing or formatting an item on routing, for example, making an item a piece of a TODO list.
  - AI conversions, where a local model formats an entry that may or may not be properly formatted
  - Hand-picked conversions shipped: `block`, `list-item`, `task`
    ([ADR 61](adr/0061-a-conversion-is-a-named-argument-a-kind-publishes.md)). Open: a model in
    the loop, and a conversion that rewrites the whole file.
- [ ] Routing auto-processing - routing a note to a specific destination converts it to a specified format. A todo list, a prose paragraph, a markdown image link, whatever. The format could be a templating language, or natural language, with an LLM in the loop, or a mix.
  - Where the work happens and the preview are settled
    ([ADR 19](adr/0019-a-destination-converts-and-the-delivery-records-what-went.md),
    [ADR 33](adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)); a
    templating language was refused in ADR 61. Open: configuring it, and a model's cost.
- [ ] Routing rules: conditions, fan-out from one gesture, and precedence between rules. Templates
  are the right-hand side ([ADR 34](adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)).
  Fan-out is the expensive part: cancel must say which destination
  ([ADR 37](adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md)).

- [ ] when routing, if the destination is reachable, and if content is INSERTED into a pre-existing file, show snippet BEFORE and AFTER the inserted content, to show how it would look
  also, maybe worth revisting file backups on append/insertion/rewriting, the routing record saves the state of the file BEFORE routing

- [ ] **Rename Marked to Selected.** The glossary's **Marked**, the rows picked for a batch, becomes
  **Selected** across `CONTEXT.md` and the UI's marking code. First needs a new name for the
  existing **Selected row**, since "current" and "active" are on its avoid list.

- [ ] **Manual offline.** A single Manual mark is a direct call today, while the batch form waits in
  the outbox. Make the single mark an outbox operation kind, with its own optimistic draw, undo and
  late refusal.

## Output

- [ ] in-file edits: instead of creating or appending, notemap allows for *inserting* a capture in a file. Only works if file is parsed by, for example, a markdown parser, or some other pattern/filetype that the destination supports. For example, inserting a capture item below a pre-existing heading in a file, or adding a todo list entry at the top of a todo list
    - test if JEV can be used for this
    - notemap keeps a backup of the original file when doing this?
    - Done: a `list-item` or `task` lands first or last under a picked heading
      ([task-conversion](plans/done/task-conversion.md),
      [append-first-under-heading](plans/done/append-first-under-heading.md)). Open: backups, as the
      whole pre-edit file as a blob on the routing record.

## Destinations and adapters

- [ ] Add destination descriptions

- [ ] When verify and repair are built, they cover destination, template and pool-setting records
  ([ADR 20](adr/0020-destinations-are-pool-state.md), [ADR 50](adr/0050-pool-settings-are-pool-state.md)).
- [ ] When rebuild is built, it restores pool settings, and an item's `continues` and `sourceWord`,
  which only the `.json` carries ([mirror.md](specs/mirror.md#rebuild),
  [a-pool-holds-settings](plans/done/a-pool-holds-settings.md)).

## Inboxes
- [ ] raycast extension: add command for viewing queue/feed and editing (BUT NOT PROCESSING?)

- [ ] raycast: scratchpad feature in the raycast notemap - saving as draft, being able to open one or 
  multiple drafts, etc. I often work on a capture, pasting and copying etc, until done, then I send. 
  This could also be solved by giving raycast the ability to edit existing captures.

- [ ] shortcut for taking selected text + URL in browser and sending it to notemap. Might require a proper notemap browser extension, or a smart keybind using raycast or the are.na extension

- [ ] browser extension: create notemap browser extension 
    - for now, in personal flow, this is covered by are.na browser extension + are.na->notemap relay

- [ ] relays: an upstream edit to a processed item resurfaces it in the queue. If that bites, a
  per-source policy in `packages/relay` that archives the revision on arrival.
- [ ] A continuation is drawn at the original's capture time, far down the queue. If they get lost,
  fix it on the drawing side; the capture time has to stay.

- [x] linux notemap inbox similar to raycast, short command, tui maybe, to input, same features as the raycast command.

- [ ] are.na relay: maybe do not push edits as revisions? often, ingestion is a one-time occurrence

- [ ] obsidian extension for notemap? see notes in obsidian, route straight to vault easily?

- [ ] linux keybind to append copied line to notemap current draft

## Pool, store and correctness

- [ ] add a way to edit tags, remove tags, rename tags, see tag statistics, etc

- [ ] When purge lands: `GET /v1/items/:id/routing` reads the item, then its records, so an item
  purged between them answers `200 {"values":[]}`. One core method, or accept the window.
- [ ] Consider redis for jobs in the future. Move the jobs managed out of the store port, let it be its own. Could be a piece of the store db, could be external. (Feel like I reimplement a lot of tried and tested things here.)
  - same for pool/work, all the jobs management. Is there existing tools we could use for this instead?
- [ ] **_Withdraw_ means two things in the store port.** `tx.withdrawWork` pulls a queued job;
  `setRoutingRecordWithdrawn` is CONTEXT.md's withdraw. Rename the first, say `pullWork`
  ([review](reviews/done/withdraw-a-routing-record-2026-10-26.md)).
- [ ] Allow a user to have multiple pools? Use case: I route some captures to another pool, where I do more granular routing.
- [ ] **A `/v1` query parameter is described twice.** The zod schema in a resource's `routes.ts`
  documents it and `utils/query.ts` parses it by hand, so a default can drift between the two.
  Parse with the route's schema, which then carries every rule and turns zod's issues into our
  refusals. Lighter: both read their defaults from shared constants.
- [ ] **A queue filtered by source still walks every item from it.** The planner takes
  `items_source_identity` and sorts, so processed items from that source are read too. An index
  on `(source_id, created_at, id) WHERE processed = 0` would leave them out
  ([review](reviews/done/refused-readback-and-queue-index-2026-12-16.md) #10).
