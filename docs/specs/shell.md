# Spec: The web shell

**Status**: Implemented
**Last updated**: 2026-12-12
**Shipped**:

- 2026-12-12 — **A trigger tag's route is drawn once the tag itself is answered**, not once
  everything on the item has been sent, so a tag put on after it no longer holds back the window.
  A queue the log missed more than a page of has its first page read again; every row walked keeps
  its place, its mark and its selection.
  ([plan](../plans/client-cache-and-catching-up.md))

- 2026-12-12 — **A note's markdown never loads an image.** An image is drawn as a link to its
  address, and a link preview leaves it out, so opening a row no longer fetches from a third party. ([plan](../plans/audit-2026-12.md))

- 2026-12-09 — **A Karakeep destination is drawn as one.** Its kind is named `karakeep` and drawn
  with the link icon, and withdrawing one of its records asks after the bookmark.
  ([plan](../plans/karakeep-destination.md))

- 2026-12-06 — **An index line swipes without being opened.** Left to the route, and on the queue
  right onto Manual and Discard, said by icon alone. The swipe is one piece shared by the row and
  the line.

- 2026-12-06 — **An edit's field is as tall as it needs.** When wide it grows with its words; on a
  phone it takes the screen between the head and the bar, its tags under it. Neither has a handle.

- 2026-12-06 — **On a phone a double tap edits; when wide a double click does nothing.** A quick
  double tap on a row or an index line opens the item with its words in the field, the selected row
  included; a slow one still opens it to read. A phone never edits in the row. When wide, `e` and
  `p` are the way, and a double click is the browser's.

- 2026-12-06 — **A name is found by its letters in order.** Every line that narrows a list finds
  `project-ideas` from `prid`, after what starts with the line and what holds it whole. The rule
  moved into `@notemap/text`, shared with the command line's capture box.

- 2026-12-06 — **`l` follows a link.** On a selected row or an item's own page, `l` opens the
  first link in the item's words in a new tab. A key without a button, published for a palette to
  list later. See [follow-a-link-by-key](../plans/follow-a-link-by-key.md).

- 2026-12-05 — **Pickers draw the pool's frecency order, and keep it while open.** Tags, templates,
  destinations and remembered places come ranked from the pool and are not ranked again here; an
  open offer does not reorder as the pool is read again, and settings lists by name. See
  [frecency-ordering](../plans/frecency-ordering.md).

- 2026-12-03 — **The Raycast form captures whole.** Its tags, and what a trigger tag asks, travel
  with the capture as the web shell's do, so a capture is held whole or not at all and is never made
  in part. What it shares with the command line — capturing, attaching a file from a path, what a
  trigger tag asks — lives in one package. See [cli-tui](../plans/cli-tui.md).

- 2026-11-30 — **Fixes after the phone-first rebuild.** A scroll never moves a row, and a flick
  swipes; a swipe left says Route; a held row marked manual says so; each route in its window has
  its own line; a hovered row offers Copy; a list read cold draws its skeleton, never `load more`;
  a link preview keeps one shape and marks a missing picture; search is a box on a phone; a filter
  tag changes only when pressed; a template's place is cut in its folders; the status line spaces
  what happened from what it happened to; the installed app's splash is the icon's grey. See
  [new-design-fixes](../plans/new-design-fixes.md).

- 2026-11-27 — **Starts offline-first.** Nothing waits on knowing who is signed in: the store is
  drawn at once, and sign-in only on an answer that nobody is. Reach is said only once known, and a
  network that swallows requests reads `offline` within seconds. Signed out, the installed shell
  still captures, held until someone signs in. Rows lay the page out once per change, and link
  previews are not drawn offline. See [offline-first-start](../plans/offline-first-start.md).

- 2026-11-26 — **Opens at once.** Every page is drawn from the kept shell, without waiting on
  the daemon, and from who was last signed in here. A newer build is fetched and kept in the
  background, and offered once it is. The installed shell offers a Capture shortcut. See [installable-shell](../plans/installable-shell.md).

- 2026-11-25 — **Phone fixes from the first days on a device**
  ([plan](../plans/phone-ui-fixes.md)). A tapped filter sheet leaves the keyboard down; the tag offer
  opens on the roomier side of its line and fits above the keyboard; the capture page is the view's
  height, its bar held still. A swiped row shows what it uncovers, and a queue row swiped right
  stands open on Manual and Discard; a hovered queue row offers both beside Route, selected or not.
  The row last opened is marked at its edge rather than tinted. A hand setting puts the + at the
  lower left. Then, from a second round on the device: on a phone `+ tag` opens a sheet, a tap in the
  composer leaves the keyboard down, a move to another surface draws a line while under way and
  every surface's code is fetched ahead, and holding a row selects it without a second's wait.
  Then, on 2026-11-26: a list come to starts at its top and reads a page, back and forward keep it
  as it was, and a long list is drawn after the view is on screen; a click or a tap selects a row,
  offering its `+` on a phone, and a second opens it; the row last opened is tinted faintly; settings end where their rows
  do; back steps back through the route; with the keyboard up a sheet's main action moves to its
  head and a page's bar is one short row.

- 2026-11-25 — **Installed on a phone.** The shell installs from the browser, opens without the
  daemon from the files a service worker keeps, and is offered in Android's share sheet: what is
  shared is added to the end of the draft. A newer build is said in the status line with Reload and
  loaded on the next move that loses nothing. Back puts a trigger tag's question away as it does
  every sheet. See [installable-shell](../plans/installable-shell.md).

- 2026-11-24 — **The phone-first shell, after its second review**
  ([review](../reviews/mobile-first-rethink-pr-130-2026-11-24.md)). Previous and Next are entries in
  history and back walks them; Discard moves on; the manual decision says **Manual** again; a row's
  edit has the item's bar; rows walked to clear the header; no empty tag line on a phone; a trigger
  tag's question has its own field and the tag offer opens downward; sheets stand on the keyboard;
  settings' menu has a foot; the old register's pieces and tokens go.

- 2026-11-23 — **Settling, and skeletons.** Skeletons where nothing is cached (superseding "no
  skeletons"); a routed row's line holds its shape while records are read; the bold face preloaded;
  the tag line a box of a tag's size; the batch's tag sheet with its field at the head; the place
  line naming its folders; a heading field listing its headings at once.

- 2026-11-19 — **Bars at the foot, and two squares.** A docked bar stays at the foot of its pane at
  every width; the item reads as a row does, a route's window on its record's line; settings and a
  record's page run to the window's edge at a readable measure; the date and what was captured today
  under the menu.

- 2026-11-18 — **The phone-first shell, after its review** ([review](../reviews/phone-first-shell-review-2026-11-18.md)).
  The item drawn as its own view rather than a selected row; the log's rows in the queue's
  register; one tag chooser in the blocks register; a selection takes the header; a route's
  window survives a reload; leaving the route page goes back; no strip under a selected row;
  a form's Save at its head when wide; settings' sections nested in the menu at full width.

- 2026-11-18 — **The phone-first shell, tuned after use.** An item opens across the window when
  wide; the list marks the row last opened; selecting tints and ticks a row with no gutter, and
  rows hold their height; a row takes a tag in place; the log is filtered and ruled as the lists
  are; settings add from their lists; the place picker is a tree of rows; a link's preview is a
  quiet box; bars and rules line up across the menu and the page. ([plan](../plans/phone-first-shell.md))

- 2026-11-16 — **The phone-first shell** (ADRs 71 to 76): new tokens, faces and icons; a header,
  a drawer, a menu column or rail, and a status line only while something is true; rows by day
  with a filter sheet and search in the header; capture as a page on a phone and a box when wide;
  the item full screen or beside its list; the quick route and a route's row kept through its
  window; the route page in steps on a phone; selecting for a batch by holding a row; the log by
  day; settings as pages, each destination, template and form a page of its own with defaults
  drawn as picked; the route page in steps on a phone and as one surface when wide, with a check
  and a routed state; a record's own page in the one vocabulary; rows that say a delivery rejected
  or a capture refused. ([plan](../plans/phone-first-shell.md))

- 2026-11-12 — **A batch is one row in the log**, counted in its notice's words and opening to
  every entry it wrote, wherever those fell, drawn inside it. A batch's notice opens the log read by that batch,
  which names the items it refused or skipped while this shell holds its answer. ([plan](../plans/batch-in-the-log.md))
- 2026-11-12 — **What a search found is highlighted.** Each term is drawn bold wherever a
  row's words hold it, in any case and with or without accents.
  ([review](../reviews/search-highlight-2026-11-12.md))
- 2026-11-12 — **A typed setting shows an example while it is empty.** The destination form and
  the account form draw a field's `x-notemap-placeholder` in its box; the description is still not
  drawn.
- 2026-11-01 — **The queue and the feed can be searched.** A line in the list head, `/` from either
  surface, on the address as `words=`; every term must be in an item's words or its attachments'
  names, in any case and with or without accents. ([plan](../plans/features-from-the-mobile-rethink.md))
- 2026-11-01 — **A route made by hand is in flight until it lands.** It waits a short window
  before anything is attempted, counting down on the status line with `undo`, then nothing while
  the delivery is attempted, and `cancel` only once the pool is retrying it; the process surface
  offers the same beside where the item has gone,
  and a held row's line for a record not yet delivered ends in what its route in flight offers. The
  landing is the notice.
  ([plan](../plans/features-from-the-mobile-rethink.md))
- 2026-11-01 — **A decision made by hand can be saved as a template**, from the routing record's
  block or from the notice saying it landed. The form opens prefilled from the record; a note name derived
  from the item is left off, so the template names each item's own note. A routed note named after
  its capture is a short slug, and a taken one is never appended to: the composer draws it as a new
  note beside the one that is there.
  ([plan](../plans/features-from-the-mobile-rethink.md))

- 2026-10-30 — **Rows can be marked for a batch on the queue and the feed**, and tagged, untagged,
  discarded or undiscarded at once. A tag changed on a marked row changes every marked row, and a
  trigger tag or a discard is confirmed first. The status line
  counts a batch down as one line with one cancel, and says what came of it in one notice. ([plan](../plans/batch-processing.md))

- 2026-10-29 — **The composer's tag row offers no trigger tag.** Routing by a tag from beside the
  place being chosen read as a second way to decide the same thing, and templates are offered there
  already. One typed in takes its template into the decision instead, and nothing is tagged or
  routed until that is committed. A trigger tag the item carries is still drawn, and cannot be taken
  off while its record stands. ([plan](../plans/trigger-tag-after-a-template-route.md))

- 2026-10-29 — **`under` files where it was typed, and `↑↓` start where the line is.** Leaving or
  committing a browsed field settles the head of one title to it only where the field may hold
  nothing but what the destination has; a heading typed half-way is a heading of its own. The first
  `↑↓` on the place line lands in the level the caret is in rather than at the top of the tree, and
  while it walks, the row walked to is the only bold one.
  ([plan](../plans/under-files-where-typed.md))

- 2026-10-29 — **`esc` steps back in the place line, and leaving the composer with something
  entered asks first.** In the place line `esc` takes off the half-typed name, or the last folder
  taken where there is none, and on an empty line is the field's own. Leaving the composer by `esc`
  asks before going once a destination or template was chosen or the words were rewritten, and is
  immediate otherwise. ([plan](../plans/escape-steps-back-in-the-composer.md))

- 2026-10-28 — **Files are dropped or pasted anywhere on the page.** The open edit takes them, and
  otherwise the capture box; a full-viewport overlay says which while files are held over the page,
  and a drop with nowhere to go is kept from the browser. A pasted picture attaches unless the
  clipboard carries text. A dropped folder is read through, hidden files left out, and a drop of
  more than three files or 25 MB asks first. The `×` that takes an attachment off now *removes* it.
  ([plan](../plans/drag-in-attachments.md))

- 2026-10-26 — **A delivered record can be withdrawn from its block.** It asks the destination
  first and says only whether the thing is still there; a withdrawn record is struck through, and
  `reinstate` is offered where the withdrawal was made until an edit begins. The item view leaves
  out records read withdrawn. Routing a note onto a
  path that is a folder now says so, on both file kinds. ([plan](../plans/withdraw-a-routing-record.md), [ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md))

- 2026-10-23 — **A routing record is one line until it is opened.** On the item and in the log,
  a record reads as its destination, its place and what was done, and opens in place into the
  block; what was sent is read on opening. A pending record keeps `cancel` on its line. A log row
  of a routing kind is the capture's words, `→`, and that line; the block's `item` is gone, and the
  log's block is the record itself, read on opening. What the delivery was given and how much it
  wrote are at the bottom of the block rather than behind `arguments`. A log row names its capture
  by its words and never by a shortened id, and first words are read without their Markdown marks.
  ([plan](../plans/collapsed-routing-records.md))

- 2026-10-21 — **The feed reads by `processed` as well as by capture, and filters by state,
  destination and source.** The order chooser has `captured` and `processed` bands, kept on the
  address as `by=processed`; `tags ▾` is `filter ▾`, with bands above the tags. A row moved by its
  own decision waits while selected, and by day the headings head the day each row was processed.
  ([plan](../plans/feed-reading-options.md))

- 2026-10-20 — **The Raycast form keeps a draft and takes attachments alone.** A note left with
  Escape comes back on the next launch with its tags, until a capture is made; a refused one keeps
  it. A capture with attachments and no words is taken, and says the file it carried, or how many.
  Attachments sit under the note. ([plan](../plans/raycast-capture-form.md))

- 2026-10-19 — **A trigger tag asks what its template asks before it lands.** The template form
  marks a field asked with the `ask` at the end of its line; the tag chooser then asks for each in turn, offering a fixed set or
  what the destination lists, on the row, in the capture box and in a held edit. The process surface
  draws a taken template's asked fields open with the caret in the first, and the status line says
  where a firing goes. ([plan](../plans/template-arguments.md), [ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))

- 2026-10-16 — **One place line in the composer and the template form, and `⏎` never routes.** A
  template's path field draws the composer's typed line rather than the schema-driven browser,
  which could not take a folder, and the caret starts in the form's name. In the line and the
  browser alike `⏎` takes, completes or settles; routing is `⌘/ctrl+⏎` alone, and
  `⌘/ctrl+⇧⏎` writes a free name beside a taken one into the line. The forecast word and the
  button beside it are gone: a note to be added to reads `[append]` in the tree. Neither list keeps
  a floor, and `under`'s is drawn only while it has the caret.
  ([plan](../plans/path-picking-and-enter.md))

- 2026-10-14 — **`under` lists the note's headings, and `as` chooses a shape.** Once the place line
  names a note, the heading field offers that note's headings and stays typeable where the
  destination cannot answer; it never takes the caret. `as` (`block`, `list-item`, `task`) is
  chosen beside the place, and `frontmatter` is not offered while it is anything but `block`. The
  template form does the same. ([plan](../plans/task-conversion.md))

- 2026-10-13 — **The Storage section is one figure per row, under a column of sizes.** Sizes share
  one right-aligned column; what each root holds takes a line of its own beneath it rather than a
  column beside it, which no narrow window had room for; `TOTAL` and `FREE` sit together under a
  space; the paths fold away behind `show`; and the free figure is said once per figure rather than
  once per root. `ASSETS` replaces `BLOBS` and `RECLAIMABLE` replaces `UNUSED`, neither of the old
  words meaning anything to a person reading a screen.
  ([plan](../plans/what-notemap-takes-on-disk.md))

- 2026-10-12 — **A Storage section says what notemap has taken.** The eighth settings section, after
  Server: a row per root with what it takes and the space free where it lives, the assets
  beside the blobs they are stored as and what holding identical bytes once saved, the mirror's
  records and files, the daemon's own database, and the deployment where the daemon declares one.
  `unused` is the shell's word for a blob nothing names; the database's own free pages are answered
  on the wire and drawn nowhere, nobody being able to act on them. It reads the live facts and asks for a measurement in the same moment,
  drawing the remembered one until the fresh lands, and `reclaim now` is inert until there is
  something to take. Elsewhere: a capture carrying more than one attachment totals them, and a
  record says how much the delivery wrote. ([plan](../plans/what-notemap-takes-on-disk.md))

- 2026-10-10 — **An edit holds what is picked and attaches it as it saves.** A file picked in an
  edit went into the client's store at once, where `drop`, `revert` and closing without saving left
  its bytes held with no operation to release them. The edit now holds the file itself, draws it
  through the browser's own handle on it, refuses one too large as it is picked, and attaches at
  `save` — the shape the capture box has always had. A save that cannot be made now says so and
  leaves the edit open rather than closing over the words. The Raycast form's capture, which named
  its asset wrongly and so both lost the attachment and left its bytes behind, names it properly
  and lets go of what a capture that never happened had attached, and `pnpm reclaim` takes the
  bytes either of them left ([running.md](../running.md#bytes-a-shell-is-holding)).
  ([plan](../plans/an-edit-lets-go-of-its-bytes.md))

- 2026-10-10 — **A capability that carries the attachments alone is offered only where there are
  some.** Reached by a board declaring one beside its `create`: the process surface asks which,
  where it asked nothing before, and leaves the carrier out for a capture with no attachment — so a
  kind whose other capability is then its only one settles that one again and asks nothing.
  ([plan](../plans/arena-takes-every-file.md))

- 2026-10-09 — **What arrives from elsewhere shows up.** A capture from a relay, Raycast or
  another device lands on an open feed or queue within the watcher's tempo, placed where it sorts,
  and the status line says `captured` — once per read, however many came. The page does not
  move under a reader scrolled into it: the shell holds the row in view where it stood, and a row
  arriving above the reader arrives still. ([plan](../plans/live-arrivals.md))

- 2026-10-08 — **Attachments only.** Where a destination can place a capture's attachments
  alone, an `output` section before `place`, on the process surface and the template form, offers
  `everything` or `attachments only`. Taken, the place becomes the folder they go in, `edit` goes,
  and the preview lists the paths they would land at.
  ([ADR 57](../adr/0057-a-capture-can-be-routed-as-its-attachments-alone.md),
  [plan](../plans/attachments-only.md))
- 2026-10-08 — **Scrolling stops clear of the status line, and the quiet places say plainly.** A row
  walked to by `j`/`k` comes into view whole, its foot included, clear of the status line, gliding
  there; an edit that attaches or drops a file brings its row back into view once it has settled.
  An emptied filter says `Nothing matches both a and b.` beside a ruled `clear filters`, the drained
  queue `Queue is empty.` at the queue's left, an empty panel `No notices.`. The panel's notices
  lead with what happened in bold, name the capture as `<stamp>: <first words>`, go to it by
  `open`, and slide out as `clear` lets go of them; its head no longer leads to the log. An empty
  capture says `nothing to capture`. The process surface's head draws no tags, the composer's
  `tags` being where they are, and `keep the capture's` is `restore`. A picture the pool has
  measured keeps its room before it arrives ([ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md)).
- 2026-10-07 — **Attach anything, and as much as you like.** The capture box and an edit take any
  number of files of any kind. The first two pictures in slot order are drawn above the words;
  every other attachment — a PDF, a recording, a third picture — is a line under them, its name in
  bold, which downloads it, and its size, set off from the words by a short rule. A file larger
  than the pool takes is refused when it is picked. Every capture is stamped `web`.
  ([plan](../plans/attachments-of-any-kind.md))
- 2026-10-02 — **A place reads as one path, and the line follows the mark.** A pending `create`
  reads `…/a.md`, or `…/2026/` until it has a filename, where it read `…/2026, a.md`. A field
  marked as a path draws the typed line whatever its kind is called.
  ([ADR 55](../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md),
  [plan](../plans/path-roles.md))
- 2026-10-02 — **The first day shares the list head's line.** By day, the first heading is drawn
  on the head's line before anything scrolls, as it already was once held at the top.
- 2026-10-02 — **The shell grows with the screen.** The one size is the reader's own at 350px and
  below, a quarter more at 500px and half as much again at 1200px and above, growing in straight
  lines between, and everything sized with it: the shell at 1200px reads as it did at 150% zoom.
- 2026-10-02 — **Minor fixes to the row and the line.** By day, a row's time is bold, so it stands
  apart from the tags beside it. A routing line takes two lines at most: the destination on one,
  the place and its turning mark on the next where both do not fit, each cut with `…` rather than
  wrapped. The status line is as wide as a selected row's box, and below `narrow` it spans the
  screen with no rule at its ends. The item surface draws no rule of its own under the capture's
  box, or against the bar above it: both read as a doubled line.
- 2026-10-01 — **Fewer dots, and marks where words were.** Nothing the shell says separates its
  parts with `·`: a bold word names a thing, plain text qualifies it, and a list in a sentence is
  said in words — the destination bold and the place plain on a routing line, `routed **Vault**`
  and `routing **research**` on the status line, `**14 routed** last today` in the composer,
  `Nothing tagged a and b is waiting.` A
  setting a capability takes per delivery — `frontmatter`, `hashtags` — is never read as part of
  the place, and a template's opened facts give each its own line. A pointer that is a handle
  rather than a path, an are.na block's id, gives way to the place the decision named. `pending`
  on a row and on a record is a turning mark rather than a word, a revision is `[+]`, the log's
  views are one multi-select `views ▾` beside the order, a link preview with nothing to show folds
  away, a preview stands the capture's picture above what would be written, and the shell asks the
  pool how a fired template went just after its window closes rather than on its ten-second tempo.

- 2026-10-01 — **The queue's head holds, and rows move again.** The list head holds at the top
  with `timeline ▾`, `tags ▾` and the order at its right, and by day the heading held there shares
  its line, without the weekday below `narrow`; `v` turns the view. Rows, index lines and day
  headings slide in and out again. A tag taken from the offer with the mouse keeps the row
  selected, and the offer sets trigger tags apart beneath the rest.
  ([plan](../plans/queue-polish.md))
- 2026-10-01 — **The tag chooser holds its places.** Selecting a tag moves nothing beside it: every
  carried tag holds room on both sides, and the `×` takes it. The `+` holds the room its line opens
  at, so it wraps where the line would, and the line is drawn across that room rather than widening
  into it. The offer is anchored to its line and stays put as it closes.
- 2026-09-30 — **The status line.** One ruled line at the foot of every surface replaces the corner
  and the bar's glyph: `notices` and the newest live notice on the left, with its `undo`; on the
  right a route a trigger tag made counting down its window with `cancel`, `N pending`,
  `N in queue` and `offline`. A panel opens above it on a press or `n` with this session's notices,
  the captures the pool refused, and everything in flight. A fired template is in flight rather
  than a notice. No notice is dismissed or has to be cleared — `notices` counts what went wrong
  until the panel is opened — and the line says a failure in a few words, `retrying:` or
  `routing failed:`. A refusal is said once and let go, except a capture, which is held until it is
  edited back into the capture box or deleted. *(As first shipped the line offered `dismiss` and
  counted `N to clear`; both went in review on 2026-10-01.)*
  ([ADR 54](../adr/0054-the-shell-speaks-from-a-status-line.md),
  [plan](../plans/status-line.md))
- 2026-09-30 — **A trigger tag taken during an edit waits for the save.** It is drawn in the grey
  until then and sent once the edit has landed, so it files the saved words; letting the edit go
  takes it away unsent. Ordinary tags are sent at once, as before.
  ([ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md))
- 2026-09-29 — **Rows by day.** Appearance offers `rows` as `auto`, `by day` or `rail`, held on the
  device. By day, the queue and the feed, in the timeline and the index, head each day with its
  date and weekday, sticky while its rows scroll, and a row keeps only its time. Below `narrow`
  the rail holds the time alone and the rest follows the capture; above it, the rail keeps its
  width. A heading held at the top spans the screen, so a selected row's box scrolls under it
  cleanly. The rail's rule no longer notches where two rows meet, in either layout.
  `auto`, the default, is by day below `narrow` and the rail above it. The register now has two
  layouts. A carried tag is marked `#`, and a selected tag is bold. The item's own
  surface draws its capture as the queue's selected row, box and foot, in either layout. See [ADR 52](../adr/0052-reading-by-day-is-a-readers-choice.md) and
  [rows-by-day](../plans/rows-by-day.md).

- 2026-09-29 — **The capture box answers from outside its field, and the way back keeps its place.**
  With the box selected and the caret out of the field, `mod+⏎` commits it and `e` goes back into
  the field beside `enter`. A row come back from processing is held where the queue's order puts
  it, where it used to be drawn at the foot. Destinations, templates, pool settings and the tags in
  use are read whenever the pool comes into reach with the door open, rather than once on start,
  so a read refused before signing in no longer leaves the tag chooser offering nothing.

- 2026-09-28 — **The tags a surface holds, and a filter by them.** A `tags ▾` control beside the
  order, opened by `f`, lists every tag with how many items on that surface carry it, trigger tags
  apart beneath with the template they fire, and takes tags into and out of a filter of the queue
  or the feed; a filter may hold several tags, all carried, and a row marks the ones it carries.
  The filter lives on the address and is never remembered, back takes a tag off, the panel clears
  it whole, and an emptied filter never says the queue is drained. See
  [filter-by-tag](../plans/filter-by-tag.md).
- 2026-09-27 — **An edit asks before it is left, and the capture box is walked.** `edit`
  rewrites the capture in the body itself, and `close`, `revert`, `attach` and `save` take the
  actions' place in the foot; no decision is reached meanwhile, and the tags stay live. Leaving an
  edit with changes, by any way at all, asks in a dialog naming the capture — `revert` or `save`,
  and `esc` goes back into the field. The item's own surface does the same. A selected row growing or
  shrinking no longer loses its box's edges while it moves. The capture box is selected as a row is: focusing it lets go of the row,
  `esc` then `t` tags the capture, `j` goes to the first row and
  `k` from there comes back into the field. The process surface says where the item has gone
  already on one line under its stamp, keeps `tags` open so its `+` is always there, marks a
  preview awaited from the keystroke rather than from the request, and leaves disabled
  destinations out of the bands — a template on one says `its destination is disabled`. A notice
  wraps a long path rather than overflowing, and the corner keeps inside a narrow screen. A chooser
  drawn before the templates were read now offers their trigger tags once they are.
- 2026-09-25 — **A wait is seen, and a change moves.** A request the shell holds no answer to
  draws three stepping squares where its answer or its action already stands — after 250ms, gone
  the moment it lands, never a word, and naming a destination once it is slow to answer — so
  nothing on the page moves to say it is waiting. Rows slide into and out of the queue, the feed and
  the log, except for what a read brought; a notice rises into the corner; a section, a settings row
  and `more` open by sliding; the selected row's box fades; the process surface's next item fades
  up. Durations are three tokens, zero under `prefers-reduced-motion`, with an easing for what
  travels and an even one for what fades. And the jumps a working session found are gone: a row
  keeps its tag line, so selecting it and opening the tag line move nothing; the page keeps its
  scrollbar's gutter and its face from the first paint; a reload draws its rows where they stand;
  the log reads what a record sent once a page; an unfurl keeps its picture's room and fades the
  picture in; a row, a section of the process surface and a settings form grow into whatever they
  come to hold. Every surface and the bar share one 72rem measure, a paragraph keeping its 38rem, so
  nothing in the bar moves on the way to the process surface. The capture box rules its picture
  off above the words; a selected tag is ruled round, its `×` inside; tags slide in and out, and
  the tag chooser opens and follows its narrowing without holding a key back. A bold word — the
  current surface, view, index line or log tab — holds its width, and a selection fades evenly
  both ways. The log moves only what the watcher brings, and a view or order chosen fades the old
  reading out and the new one in. See [loading-and-motion](../plans/loading-and-motion.md).
- 2026-09-24 — **The corner lets go, and the lists read on.** `marked manual`, `discarded` and a
  landed `routed **research**` no longer stand: a notice that offers something lingers long enough to
  reach for it, nothing leaves the corner while the pointer is over it or focus is inside it, and
  every notice can be dismissed. Only `routing **research**`, whose `cancel` exists nowhere else,
  still stands. The feed, the queue and the log read their next page as the reader scrolls within a
  screen of the foot, and `j` past the last row held reads it before stepping; `load more` stays as
  the keyboard's and a failed read's way to ask again, and keeps its width while it loads.
- 2026-09-24 — **Clickable links, and what they point at.** A bare URL typed in a capture is a
  link, by the GFM autolink-literal extension over the still-CommonMark renderer, and a followable
  link is underlined. Every link in a note draws a fixed-height block with what the daemon read of
  it — picture, site, title, description — on the rows, the item surface and the process surface,
  governed by the pool setting `unfurl`, and asking nothing while it is off or unread. **The cost,
  stated plainly:** a page holding several distinct links is that many outbound requests from the
  daemon the first time it is read; the daemon's hour-long cache makes every later read free, not
  the first. See [ADR 51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md) and
  [clickable-links-and-link-previews](../plans/clickable-links-and-link-previews.md).
- 2026-09-24 — **A Settings section for Pool settings.** Routed `/settings/pool`, after the
  others: one row per pool setting, a boolean drawn as the two-option `yes`/`no` row every boolean
  here has been since 2026-09-21, unavailable rather than guessed while the pool is out of reach.
  The shell reads pool settings when it starts and again when the section opens, so a change made
  on another device is what it draws. See
  [ADR 50](../adr/0050-pool-settings-are-pool-state.md) and
  [a-pool-holds-settings](../plans/a-pool-holds-settings.md).
- 2026-09-23 — **Accounts in settings.** A new `/settings/accounts` section lists every account
  grouped by kind: where it came from, whether a secret is set, and which config accounts a stored
  one shadows. Its form is built from each kind's `accountSchema`. The secret field is never filled
  from the daemon, and left blank on an edit it keeps the held secret. The section that held
  sign-out and access tokens is renamed `access`, since **account** means the outward thing. See
  [accounts-in-the-auth-db](../plans/accounts-in-the-auth-db.md).

- 2026-09-22 — **The capture box keeps a draft.** What is typed into it and the tags chosen for
  it are there again after a reload, a crash, a closed tab or a visit to another surface, until
  a capture commits them; a picked picture survives the visit and not the reload. Held by the
  shell, on the device, in the browser's own storage. Plan: [capture-draft](../plans/capture-draft.md).
- 2026-09-21 — **A form offers only what means something, and says what silence comes out as.**
  A `boolean` field is a row of two options, `yes` and `no`, held as `true` and `false` — the
  same control an enum gets, and never the browser's checkbox, on the terms the order control is
  not its `select`. In the composer and on the template form, taking the option already taken
  gives it back — absent meaning *inherit* — unless the field is required, which has no absent
  to go back to; and **what absent comes out as is marked hollow** — `▹ none` beside a solid
  `▸`, with `(default)` said to a reader that cannot see the mark — read off the destination's
  settings where the schema says the argument inherits (`x-notemap-inherits`), and off the
  schema's default otherwise. The destination form keeps its blank option instead, which already
  names what it comes out as: `default (no)`. A field the schema offers only under a condition
  (`x-notemap-when`) is not drawn while the condition does not hold, judged against those same
  values, and whatever it held is not sent: the markdown kinds' `trigger tags` appears only once
  `frontmatter` is `full` or `hashtags` is `yes`, since a switch about the tags means nothing
  while no tags go, and a condition is judged with a hidden field holding nothing, so one can
  never hold through what a person cannot see. A record draws a flag as the word. The first flag
  is that one, off unless said, so a `route/` tag stays in the pool unless a route or a template
  asks to send it. On the
  template form the pattern vocabulary sits **under the last field a pattern can be written
  into**, rather than under whatever switches follow it.
- 2026-09-18 — **Four small things from a working session.** The capture box carries the tag
  chooser in its foot, so a capture arrives classified and a trigger tag among its tags files it
  on arrival; `mod+⏎` commits the capture box and saves the editable shape, `⇧⏎` being a new line
  like `⏎` everywhere else; a carried tag pressed to select it is drawn inverted, so the `×` has a
  word it visibly belongs to; every button that can be taken shows the pointer, which
  Tailwind's preflight had left on the arrow; and the editable shape attaches and drops a picture,
  the capture box's own gesture, so what a capture carries is edited where its words are.
- 2026-09-16 — **Settings, redrawn.** Phase 6 of [shell-redesign](../plans/shell-redesign.md):
  settings becomes the register's own grid, menu on the rail, one section beside it, routed as
  `/settings/{destinations | templates | account | server | appearance}`; no lede or tally in any
  head; a row's facts on the process surface's `9rem` grid; no marks but `+` and `↗`; a disabled
  destination hidden until shown; deleting asks in the actions line itself, in alarm; `session` and
  `tokens` become `account`, `daemon` and `sources` become `server`; the shell's own words —
  `disabled`, `available`, `ok` — beside the pool's. The client carries the daemon's version
  alongside `at` and `ms` on every reachability mark.
- 2026-09-15 — **A command is what a key and a button both reach.**
  [keyboard-commands](../plans/keyboard-commands.md): every deed is a command a surface publishes
  while it is on screen, a binding names its key, and one dispatcher resolves every chord against
  what is published — so the actions a row draws and the keys that take them are one definition.
  The feed gains the register's keyboard it never had, a selected row adds `e`, `c`, `o` and `u`,
  discard moves to `D`, tagging to `t`, and `esc` in a field leaves the field on every surface. A page for changing
  the bindings and a palette are the same seam read again, and neither exists yet.
- 2026-09-15 — **A round of minor changes after a working session.** The row keeps its foot's
  height and its box's edges, so selecting shifts nothing, and reads its routing line short; the
  queue holds the selected row after a decision until the selection leaves it; the composer draws a
  taken template's place read-only, bolds the trail it names, heads its preview with the full path,
  and stays after a route for a second place; the tag chooser is an overlay that marks its match
  once typed into, offers a `+ name` row, removes on a second press, and draws a filed trigger tag
  inert; a typed line break is drawn as one. See
  [shell-minor-changes](../plans/shell-minor-changes.md).
- 2026-09-14 — **The log on the register.** Phase 5b of
  [shell-redesign](../plans/shell-redesign.md): the kind under the stamp in the rail, as words; one
  fact per row and never an id; the record block under a routing kind; the views as tabs on the
  head's rule; `history` above a log narrowed to one item; the half-day gap; no count.
- 2026-09-14 — **The item as a register, and the record as a block.** Phase 5a of
  [shell-redesign](../plans/shell-redesign.md): the item draws its routing records as rows under
  one rule, each a block that reads as the file it became — destination and place as a path, what
  was done and the template that did it, what was sent exactly as sent, the item's attachments
  above it — with `arguments`, `open`, `cancel` and `undo` in its foot; the record's own address is the
  same register narrowed to one; notes and outputs are rendered as CommonMark by one renderer;
  `history` on the item leads to the log narrowed to it; `unarchive` is `undiscard`.

- 2026-09-14 — **The first version, looked at.** After the review of
  [shell-redesign](../plans/shell-redesign.md): the page narrows to 56rem and the process surface
  alone keeps 72rem; paragraphs are set apart by a blank line; the selected row's foot is ruled
  on four sides and `edit` on a row draws the capture box's shape; the feed says where an item
  went in a line and in no word; the log loses its lede and its source and draws the kind
  inverted. A decision on the process surface advances to the row after the item rather than the
  top of the queue, a quick decision on the queue moves the selection to the row that took the
  place, and coming back with a row selected leaves the caret out of the capture field.
- 2026-09-14 — **Processing is a surface.** `/items/{id}/process` replaces the modal composer:
  the capture at a fixed head, editable in place for this delivery alone; ruled sections —
  `destination` narrowing three bands, `place`, `tags`, `preview` asked for as soon as the place
  is settled — in a scrolling middle; `route`, `previous` and `next` in a fixed foot. Two columns
  from 64rem, stacked below. A decision advances to the next item in the queue and returns to the
  queue when none is left; `esc` returns with the item selected. Phase 4 of
  [shell-redesign](../plans/shell-redesign.md); the first version of the redesign is complete.
- 2026-09-14 — **The queue row and the quick tier.** The register is two columns and one rule; a
  selected row is a box with its actions as the foot — `process`, `manual` and `discard` left, `edit`,
  `copy` and `open` right — and `manual` and `discard` act from the row at once with `undo` in the
  corner. No state word on the queue; a trigger tag is small caps of its name; `+` only on the
  selected row. The capture box replaces the capture row, the furl goes, an index view joins the
  timeline in a list head of its own, the drained queue is one line, and `j k ⏎ p m d + esc` work
  the list. Phase 3 of [shell-redesign](../plans/shell-redesign.md); processing still opens the
  modal.
- 2026-09-14 — **One face, one size, ink on white.** The shell is set in Bricolage Grotesque at
  15px throughout, black on white with one red for failure and destruction, the dark theme its
  inversion. The bar is `queue`, `feed`, `log` and `settings` and one status glyph; the order control
  moved into the head of each list, the palette into settings. Every retired role — the second
  face, the second size, muted ink, green, the accent — is gone from the tokens and gated out.
  Phase 2 of [shell-redesign](../plans/shell-redesign.md); the row and the composer are still the
  old ones.

- 2026-09-13 — **The log is narrowed to a view.** Five words under the lede — `everything`,
  `routing`, `captures`, `classification`, `pool` — each a fixed set of kinds the pool is asked for,
  carried on the URL as `kind=`.
- 2026-09-13 — **A name is found by a word in the middle of it.** Every line that narrows a list —
  the flat browse, the place line's segments, the tag chooser, the destination line, the places
  used before — matches by the head of a name first and anywhere in it second, where it matched
  the head alone. `⇥` and a committed line still go by the head matches alone. One rule in one
  place, so the next algorithm is one change.

- 2026-09-11 — **One tag chooser, on the row and in the composer.** The row's field beside a
  browser datalist and the composer's row of every tag in use are both gone; both places draw one
  chooser. What the item carries is a row of pressed words, each taken off by pressing it; `+`
  opens a line with the pool's offer in a **panel beneath it**, drawn in flow, narrowed as the line is typed into.
  `⇥` completes what was typed and walks the offer once there is nothing left to complete, `↑↓`
  walk it, `⏎` takes the one walked to or what was typed, and `esc` or leaving the line puts it
  away and takes nothing. The composer's row reads the client's held copy of the item rather than
  the item it opened on, so a tag taken there draws taken at once without the row keeping its own
  account.

- 2026-09-10 — **The composer can rewrite the words one delivery carries, and a record says which
  words went.** A `words` row in the right column, directly above `would write`, drawing the
  capture; `rewrite` opens it for typing and `keep the capture's` puts it back. The words survive a
  change of destination, never survive the composer, clear the preview when they change, and carry
  nothing where nobody changed them. A record that carried its own words draws them above what was
  sent. `rewrite` is one delivery where the row's `edit` is the item.
  ([routing-edits](../plans/routing-edits.md),
  [ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md))

- 2026-09-09 — **A channel reads as its title everywhere a decision is drawn.** The template form's
  line, the settings template list, a routing record and a row's routing line all say `Reading`
  where they said `12345`. Names are **remembered** in the browser so a list draws them without a
  round trip each and says them while the account is asleep — a cache and not a record, possibly
  months out of date, and a stale title says which channel where an id says nothing. Typing a
  **slug** now resolves to the lasting form for a channel outside the answered page too, a slug
  being the name that is in a channel's own URL.
  ([ADR 44](../adr/0044-naming-a-value-is-a-second-question-a-destination-answers.md))

- 2026-09-09 — **A lasting name is read back as the name a person knows, however many channels the
  account has.** Where a field may hold only what the destination already has, the line reads the
  entry's label while the field keeps the value — so a template browsed into an are.na channel says
  `Reading` rather than `12345`, which is what taking the lasting form cost when it landed. The
  browse's own page answers it where it can, and where it cannot the destination is **asked what
  that one value is called** — a page is capped, and the channel a template is pinned to is as
  likely to be outside it as in it.
  ([ADR 44](../adr/0044-naming-a-value-is-a-second-question-a-destination-answers.md))

- 2026-09-09 — **The `⇥` walk reaches every answer, the log keeps an oldest-first walk, and a
  subject says the capture's own words wherever a surface has only its id.** The walk completed
  again on every press, so past the second answer it put the shared prefix back and the third was
  unreachable; completion is the first press alone now. A burst larger than one read reset the page
  whichever way it was being read, where the rule it was written for is newest-first only. The
  narrowed log's own heading says what the rows say. A field's `default` reads the way a value
  arriving from the other direction reads, scalars included.

- 2026-09-09 — **A note that is there is not drawn as one to be made.** The typed line drew the
  note under the folder it lands in with a `+` whether or not it was there, so appending to a note
  showed the note and a `+` copy of it beneath — a promise of a second file, which is `⇧⏎`'s job
  and not what committing would do. The `+` is now the tail that is genuinely missing; the note's
  own row wears the accent instead, as the row the line names.

- 2026-09-09 — **A template applied is a template tagged, and a field starts where its destination
  says.** However a template is reached, the item ends up carrying its trigger tag: taking one from
  the `where` list routes and then applies the tag, which the pool absorbs as classification rather
  than firing a second copy, so the tag says why the item went where it went whichever way it was
  filed. The other direction closes: a **trigger tag taken in the composer's own tag row files the
  item**, so the composer closes on it rather than leaving a second decision half-made beside a
  route already on its way. A field's `default` is drawn — a suggestion the person types over, never
  written into a template's own arguments — and `⇥` in the schema-driven browse **walks what still
  matches** once there is nothing left to complete.

- 2026-09-08 — **A template browsed into a channel is rename-proof, and is offered no advice that
  cannot work.** A candidate may answer under two names — the one a person reads and the one that
  survives a rename — and the surface takes the half it needs: the composer the readable one, since
  its decision lands now and its record is read back, and the **template form the lasting one**,
  since a template fires on a tag for months and a name that rots takes the template with it. A
  field may also say it holds only something the destination already has, and the template form
  draws no pattern vocabulary beside one: a channel is joined rather than made, so `{{captured_at}}`
  expanded into it could only ever name a channel nobody has.
  ([plan](../plans/arena-destination.md),
  [ADR 42](../adr/0042-a-candidate-carries-both-its-readable-name-and-its-lasting-one.md))

- 2026-09-08 — **The browse becomes a line, and one capability stops being a question.** The
  schema-driven control is now the shape the typed line already had: one field, what the
  destination offers under it, **narrowed to what is typed**, `⇥` to finish a name and `↑↓⏎` to
  take one — so an account of two hundred are.na channels is typed at rather than scrolled
  through. It completes to the **value** and matches on the label as well, because the two need not
  be the same string: a channel is read by its title and filed under its slug. Descent stays, being
  the one thing the line has no use for. A long answer draws as a handful with the rest a press
  away, what a destination last said is drawn while it says it again, and a title named exactly
  resolves to the value it stands for — while anything unrecognised is left as written and still
  routes, an answer being one page of what a destination holds. And a destination declaring **one**
  capability has it settled rather than asked: `do` is drawn only where there is something to pick
  among. ([plan](../plans/arena-destination.md))

- 2026-09-08 — **A field the schema fixes is chosen wherever it appears.** The destination form and
  the composer read a schema's `enum` the way the template form already did, so an enum setting or
  argument is a row of options rather than a box typed from memory *(and a `boolean` two of them,
  from 2026-09-21)* — which is also what stops
  `folder` being typed from memory in the composer. Taking the option already taken gives it back,
  absent being a value of its own for a field that means *inherit*. A record says what a delivery
  did in bare verbs — `Created`, `Appended` — the destination being named on the line beside it.
  ([plan](../plans/arena-destination.md))

- 2026-09-07 — **One tag files it where it goes.** Routing templates are a third band in the
  composer's `where` list, above the destinations and reached by the same typed match:
  taking one draws what it resolved to and leaves it editable, a template being where a decision
  starts rather than a form. A **Templates** section in settings holds them, each row asking its own
  report as the page draws, a stranded one repointed by an ordinary edit. A tag that a template
  declared is **marked as one**, naming the template, everywhere a tag is offered — and putting one
  on an item gives the corner `routing **research**` with a real `cancel` while the window is open —
  said by the shell that tagged as soon as it can name the record, the log being polled more slowly
  than the window lasts, and drawn as news rather than as an alarm —
  then `routed **research**` once it lands.
  ([plan](../plans/routing-templates.md),
  [ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md),
  [37](../adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md))

- 2026-09-07 — **Every capture is a `note`, and settings says where things come from.** The shell
  still stamps two sources — `web-manual` and `web-image` — but there is one payload type, so what
  it draws as a picture is decided by each attachment's media type. Settings grows a fifth section:
  every source the pool has seen, what it captured and how long ago the last of them was, counted
  up while the page is open. It is how a relay left running is seen to still be running.
  ([plan](../plans/memos-relay.md))

- 2026-09-08 — **The queue stops lying about what is left.** Arriving at it reads it again, and
  the action log the shell already watches takes a row off it the moment something else processes
  the item — a trigger tag, or another device. The feed is unchanged, nothing ever leaving it.
  ([plan](../plans/held-row-and-a-fresh-queue.md))

- 2026-09-08 — **The row is held, not watched out.** Processing leaves the row open at its own rank,
  drawn as any processed row is and offering `process` again, so a second destination is one more
  gesture rather than a hunt through the feed. It goes when the reader closes it, opens another row
  or presses `esc`; the one-beat linger and its timer are gone. A row's word now tells `routed`,
  `retrying`, `manual` and `discarded` apart on the feed as well as on the queue.
  ([plan](../plans/held-row-and-a-fresh-queue.md))

- 2026-09-05 — **One way out of the queue.** `route`, `done` and `archive` were three controls of
  unclear rank; they are one, `process`, which opens the composer and never closes. What differed
  between them is the composer's first step, where a band below a rule holds the two answers no
  destination gives — `manual`, which asks where it went and offers to take the text, and
  `discard`, which acts when it is taken and is offered back from the corner. The composer opens
  with the pool out of reach, drawing what cannot be taken as unavailable, so a queue can still be
  drained offline. `unarchive` stays beside `process` on the rows that have it, all four actions
  fit one line, and `esc` gives a step back before it gives up the composer.
  ([plan](../plans/one-way-to-process.md))

- 2026-09-04 — **The shell's second pass.** One row serves the queue and the feed, opening in place
  on both, and a double click on either goes to the item's own surface. An open row is one band
  rather than two lit panels, carries only the facts that answer something, and offers its actions
  as two aligned lines by what they do — leaving the queue, then working with the item. `done` asks
  where it went and is not offered twice; `copy` takes the capture's text and says so in the
  corner; a decision made by hand can be taken back. A record reads as its destination and the
  place it landed rather than as the capability that carried it. The composer splits into two
  columns once a destination is taken — the line, the word and the tree on one, everything
  consulted or settled after it on the other — and stops moving while it is typed. The shell draws
  its own choosers, the drained queue says one quiet thing, the capture row commits on `⇧⏎` and
  shows the picture it holds. ([plan](../plans/shell-second-pass.md))

- 2026-09-04 — **The composer asks what would be written, and the record shows what went.** A
  `preview` beside `route`, asked for and never volunteered, drawing what this destination would
  write now with the sentence saying that is what it is. A destination that offers no preview and
  one that could not be reached are drawn as the ordinary conditions they are, with routing still
  live. The record view draws the destination's note about what it could not carry, reads the
  output on arrival, and makes the pointer a link where the destination offered one to follow.
  ([plan](../plans/delivery-output-and-preview.md))

- 2026-09-03 — **The corner says what happened, not only what was refused.** A gesture that empties
  a row says where it went, names the capture it was about, and says `retrying` where the pool
  recorded a decision it has not carried out; the row lingers wearing what became of it rather than
  vanishing; and the shell learns of a delivery that failed, or was given up on, minutes later by
  reading the action log on its own tempo. Confirmations go on their own, failures hold until they
  are cleared, and every notice leads to where the whole of it can be read.
  ([plan](../plans/notices-as-they-happen.md),
  [ADR 32](../adr/0032-a-shell-learns-what-happened-by-reading-the-log.md))

- 2026-09-03 — **An item has an address, and a routing record can be read.** `/items/{id}` draws
  one item as a surface of its own and `/items/{id}/records/{recordId}` draws one record in full —
  the destination by name, the capability, the state, when the decision was made, the arguments it
  was given against the capability's own schema, and the pointer, as text. Triage is untouched:
  the row still opens in place, keeps its one line per record, and gains `open` and the way into a
  record as links. An item surface is not a register — no fold, no order, no position — and the
  two surfaces that are keep theirs while a person reads one item. It is also the one surface that
  says what it was drawn from, having no count to mislead and being where a person looks to find
  out what happened. A record says what the delivery did rather than the capability that did it,
  every address in the shell is a route the compiler checks, and the rail sheds the source and the
  id on every surface that drew them. ([plan](../plans/item-route-and-record-view.md))

- 2026-09-03 — **Both kinds that write files draw the typed line.** The webdav kind answers
  `candidates`, so a Nextcloud vault completes the way a folder does rather than falling back to a
  plain field. ([plan](../plans/typed-routing-composer.md))

- 2026-09-02 — **A routing composer you can type.** The place is one monospace line with the
  hierarchy drawn beneath it rather than walked through, what will happen read off it and said in
  one word, and the folders that are not there named before anything is committed. Places routed to
  before rank into the completion list and the best is offered as a greyed continuation, taken by
  its own key; one that has since vanished is marked rather than silently re-made. The destination
  is taken by typing as well as by pointing, and leaves the line once it is. `do` stops being a
  step where the line draws the place, tags are offered beside it, and a destination that cannot be
  asked refuses nothing.
  ([plan](../plans/typed-routing-composer.md),
  [ADR 31](../adr/0031-the-adapter-decides-create-or-append-at-delivery.md))

- 2026-09-02 — **Settings stops waiting to be asked.** The daemon row draws from the client's own
  reachability rather than knocking with a destination read, and says how long ago the pool last
  answered; every offered destination is asked what it can do and whether it is really there as the
  page draws, per row. A webdav destination's account is chosen from what the daemon declares
  instead of typed. ([plan](../plans/destination-checks-and-accounts.md))

- 2026-09-02 — **The action log is a surface of this shell.** `/log` is a route of the app rather
  than a page the daemon serves: the same register, the kind wearing the state mark, `detail`
  flattened generically into pairs rather than stringified, and the accent spent on the three kinds
  that are failures and on the failure code beside them. Its rail takes a measure of its own, and
  the order and the subject filter live on the URL. The count of what is shown, and a refusal in
  its place, sit in the chrome.
  ([plan](../plans/log-in-the-shell.md), [ADR 29](../adr/0029-the-action-log-is-a-shell-surface.md))

- 2026-09-01 — **A required field left blank is sent blank, not dropped.** Both forms built from a
  schema — the composer's arguments and a destination's settings — omitted every empty field, so a
  filesystem destination's `directory`, which is required and means the root when it is empty, was
  refused as missing. Routing into a vault's own root was a thing the form described and could not
  do. An optional field left blank is still absent, which is what optional means.
  ([plan](../plans/destination-webdav.md))

- 2026-08-31 — **The composer walks what a field could hold.** A field carrying
  `x-notemap-candidates` draws a browser in the `Group`/`Option` idiom `where` and `do` already
  use — entries at the current scope, `back`, `use <label>` where the scope stood in is something
  the field may hold, and `clear` at the top — beside its free-text input rather than instead of
  it. An entry may be somewhere to look without being something to take, which is how browsing for
  a note descends through folders. A refusal to browse reads as the ordinary
  condition, never an alarm. The control is chosen through a lookup keyed by destination kind,
  falling back to the schema-driven browser for every kind that registers nothing; none does yet.
  ([plan](../plans/destination-targets.md))

- 2026-09-01 — **Settings holds the access tokens.** What exists, when each was last used, a name
  to mint one under, and the string shown once with a way to copy it — because the daemon kept a
  hash and has nothing to answer with afterwards. Beside the destinations, in the same one-column
  measure, and drawn only for a session: the routes are a session's alone, so a token-carrying
  shell is not offered a section it would only be refused.
  ([plan](../plans/login-and-access-tokens.md))

- 2026-08-31 — **The shell draws a login, and nothing behind it.** Where a password is set and
  nobody is signed in, the chrome draws one surface and no pool material — cached or not — because
  drawing it because it happens to be local would make signing out mean nothing. It goes on saying
  how much unsent work it holds, which is the person's. Settings gains the way back out.
  ([plan](../plans/login-and-access-tokens.md))

- 2026-08-26 — **Offline is said twice, not three times.** The register entry that named a surface
  drawn from the cache is gone from the queue and the feed; the chrome's mark and a row's `pending`
  already carried it. In its place the foot of a surface with more to read says the pool is out of
  reach and offers no page it cannot fetch. A read the pool refused keeps its entry, in the accent.
  ([plan](../plans/quieter-offline-marks.md))
- 2026-08-26 — **A capture made yesterday no longer looks like one the pool has.** A row says
  `pending` in the rail while this client's outbox still holds work about it, muted rather than
  inverted: what became of an item in the pool and what has not been sent yet are different claims,
  and an archived row that has not drained carries both. A surface drawn from the cache says so
  once, in the register, so three rows do not read as a queue nearly done. The read failure beside
  it is the refused one alone — unreachable was already stated in the chrome, and a surface repeats
  it nowhere. A picture draws the bytes the client is holding until the pool has them.
  ([plan](../plans/shell-offline-marks.md))
- 2026-08-26 — **The end a reader starts from survives a reload.** The order control's choice is
  named on the URL and remembered per surface, so a read reloads as the one that was being read and
  a shared link opens at the end it was shared at. The queue and the feed keep their own, having
  different ends to start from. ([plan](../plans/reconnect-and-remembered-order.md))
- 2026-08-25 — **The action log is a register.** `/log` stopped being a second visual language —
  rounded cards, a system sans, a weight nothing else uses — and became the same two columns as
  the queue and the feed, with the shell's bar on top. It still loads nothing but the daemon, so
  the roles are restated in the page and a test holds that copy to `styles/tokens.css`. `/docs`
  stays as it is. ([plan](../plans/queue-two-column-rail.md))
  *Superseded 2026-09-02*: drawing the register in two places was the cost this carried, and it
  came due. The page is deleted rather than repaired, and the copied palette and its test go with
  it ([ADR 29](../adr/0029-the-action-log-is-a-shell-surface.md)).
- 2026-08-24 — **Settings is legible.** One column at a reading measure, no rail and nothing to
  furl, with the hierarchy carried by capitals, tracking and rules rather than by a second type
  size. Destinations open in place to what they can do and the four things that can be done to
  them; the daemon section says where this shell is talking to and whether it answers, timed, on
  request. Deleting asks first and offers retiring instead, and the pool's refusal lands inside the
  asking. A **`--color-good`** role joins the four: green is a result and never an intention.
  ([plan](../plans/queue-two-column-rail.md))
- 2026-08-24 — **The register is two columns, and routing is a modal over them.** The left column
  became a **metadata rail** carrying the stamp, the state word, the tags and where the item went on
  every row, and the item's facts on the one that is open; the right column carries the capture and
  nothing else. Both surfaces are one grid, so the columns stay in register down the page. The rail
  **furls** from the bar and takes the stamp into the body with it, so a furled rail never costs a
  row its way open. Routing left the register for a **modal**, which is what let the spine, the
  separators, the connector and the panel the page had to widen for all go. The bar gained the furl
  toggle, the order control, and `N waiting` — the outbox count that answers the pending mark this
  spec had been carrying as an open question. **Not shipped**: `record` beside `capture`, nothing
  capturing audio. ([plan](../plans/queue-two-column-rail.md))
- 2026-08-24 — **A row says it was revised, and offers the edit only where there is one to make.**
  The word on the older row is `revised` rather than `superseded`, since a revision does not replace
  what it names, and the edit action is drawn from `archived`, `routing` and `revisedInto` on the
  row itself. The last touch stopped being described as what the queue is ordered by and reads as
  what it is: the only record that an unprocessed note was rewritten. **Not shipped**: any way to
  ask for a revision — the queue offers the edit and holds unprocessed items only, and the feed
  offers none, so a revision is something this shell can read and not something it can make.
  ([plan](../plans/editable-until-processed.md),
  [ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md))
- 2026-08-20 — **The designed shell is built.** `apps/ui` draws the queue and the feed as one
  register: two columns, one line weight, ink structure, and the accent reserved for action and
  alarm. Every colour, face, size and measure is a role defined once in `styles/tokens.css`, and the
  three Tailwind namespaces are cleared so a component naming its own colour does not compile — a
  test over `src/components`, `src/routes` and `src/styles` is the second gate. The queue is the root route and
  carries capture as its first row; a row opens in place on its own stamp, one at a time, and
  routing escalates into a composer beside it that steps through where, what to do, and the
  arguments the schema asks for. The feed says what became of a row and keeps tags editable on every one of
  them. A refusal has the bottom-left corner to itself; work merely waiting for the daemon is left
  to the one mark in the bar. Settings enters at the bar's right end and holds the exits to the
  daemon's own pages. **Not shipped**: CommonMark, the renderer being unchosen; and a visible mark
  for pending work.
  ([plan](../plans/shell-design-port.md))
- 2026-08-20 — **A row says where it went, and a tag field completes.** `Item` carries a routing
  summary ([core.md](core.md#routing)), so the feed draws `routed` and a `routing` line naming the
  destinations and what is still pending, without a read per row; the records themselves are still
  what an opened row reads, and it no longer asks for them where the summary says there are none.
  The tag chooser completes from `GET /v1/tags` and still takes a name that is on no list.

---

## Outcome

A person opens notemap on a phone or at a desk, captures a thought in one gesture, watches it land,
and works the queue down to nothing. The interface is legible about which of two conditions it is
in — the pool within reach or out of it — and never dresses the ordinary one as a failure.

This spec is the shell's half of what [client.md](client.md) deliberately leaves out: "component
trees, styling, layout and the choice of UI framework are the shell's." It names the surfaces'
shape, the vocabulary the components are written against, and the token roles the visual direction
fills in. It does not name a colour or a font; those come out of the design session and land in
`apps/ui/src/styles/tokens.css`.

---

## Scope

### In scope

- Two surfaces: **the queue**, which carries capture as its first row, and **the feed**, plus
  **settings**, which is chrome's own page rather than one of the two.
- **Settings**: the destinations a pool can reach, what each can do, the **routing templates** that
  file to them, and whether the daemon answers.
- **The row**: one design serving both the list and an item being processed, in a collapsed and an
  opened state.
- **An item at an address**, and one of its **routing records** at an address under it: what an
  item is and what became of it, and what one decision was — where it went, what it was given, and
  where it landed.
- **The chrome**: navigation over the surfaces, and **the status line** at the foot of every one —
  the shell's notices, what is in flight, the counts and reachability.
- The **token roles** — colour, type, spacing, named by role — that every component is written
  against, and the rule that no component names a colour directly.
- Rendering a note as CommonMark, and drawing a payload type this shell does not know.

### Out of scope

- **An enrichment surface.** Suggestions and artifacts are not on the wire (below), so settings
  holds destinations and the daemon's pages and nothing about enrichment.
- **An archive surface.** `/v1/archived` exists and no shell surface reads it. Archived items are
  marked where they appear in the feed; nothing lists them.
- **A standalone item route.** Processing happens in the row (below), so `/items/:id` is not a
  surface this shell draws.
  *Superseded 2026-09-03*: it is one. Triage never left the row, but a routing record carries an
  argument object, a pointer and shortly the whole content that was delivered, none of which fits
  in a register row and none of which anyone reads at a glance
  ([below](#an-item-has-an-address)).
- **`/docs`.** The playground is a vendored Swagger UI, and restyling somebody else's application
  is not this design's job. `/log` left this list on 2026-08-25, being drawn in this language while
  still the daemon's markup, and is a surface of this shell outright since 2026-09-02 (below).
- **Enrichment.** Suggestions and artifacts are not on the wire — `Item` carries no enrichment
  field and the two suggestion operations have no encoder — so there is nothing to draw and no
  slot is guessed at.
- **New client behaviour**, with one named exception: the reader's order control, drawn here and
  built in the port, which carried the parameter into `@notemap/client`.

---

## Behavior

### The shape of the shell

*(Rewritten 2026-11-13, [ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)
and [ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md).
From 2026-08-20 it was two columns designed at 375px and given air on a wider screen, four words in
a bar for navigation, and one ruled status line under every surface.)*

**One build, drawn for a phone first.** The queue, the feed and the log are lists under a
**header**. A page that acts — the item, capture, a route, settings — docks its actions in a bar at
its foot. Filters, the notices, the quick route and questions open as **sheets** from the foot.
An item opens full screen. Below 900px every width draws this.

**The header** is the title in the display face and, on a list, icons for **search**, **filter**
(with how many tags it holds) and **notices** (with a red count of what went wrong). Each icon
stands for the surface's own command — `/`, `f`, `n` — so a key and a press do one thing, and the
counts come from the same rows as everywhere else. A page that is not a list has the title alone,
until its own header is drawn.

**Navigation is the drawer** on a phone, opened from the header's menu icon and coming in from the
left over a veil: `queue`, `feed`, `log` and `settings`, each an icon and a word, the current one on
the band, the queue with how much it holds. Under them, how much has waited to send a second or
more, as the status line counts it, and at its foot
whether the pool answers — `online`, or `offline, last answered 12:31` in ink — and who this is.
*(Amended 2026-11-19, by the developer, to see how it reads.)* **Under the surfaces, two squares**
in the box grey: today's date (the month, and the day in a large figure) and how much was captured
today, counted by the pool from this device's midnight. In the drawer and the menu column, not on
the rail.
**A move to another surface still under way after 250ms draws a line along the top** *(2026-11-25)*,
a third of the width running across it, the wait the asking mark keeps, so a quick move shows
nothing; the drawer closing first is then not a move that did nothing. **Every surface's code is
fetched once the first is drawn and the page is idle**, so a move waits on drawing and not on the
network. The line also runs while a list is drawing rows it held back (below).

**A list come back to stands as it was left; a list come to starts at its top** *(2026-11-26)*.
Back and forward — from an item, from the log's row, between filters — put the queue, the feed and
the log back as they were: every row walked, and the view where it was. Any other arrival — the
drawer, a link, a reload, opening the app — reads the list again from its first page and lets go of
what was walked past it, so arriving costs a page however far the reader went last time. Until that
page is answered, the list draws a page of what the device holds
([client.md](client.md#surfaces-drawn-from-the-cache)). **A list holding more than a page when it
is drawn is drawn once the view is on screen**: the move lands at once, on the list's skeleton and
the line along the top, and the rows follow, the view then put back where it was. Rows are not
drawn as they come into view; every row walked is built.
**The four words in the bar went** on 2026-11-13. Capture is not a surface: it is the head of the
queue.

**A wide window** (900px and wider) draws the same views, and a handful of pieces take a wide form.
**The menu is a column**, always there, from 1200px, holding the same as the drawer; **from 900 to
1199px it is a rail of icons**, each with its count as a small figure and its word as its label, and
at its foot a dot for whether the pool answers. The header loses its menu icon. The status line
runs under the list only. The other pieces' wide forms — the capture box, the item across the
window, a panel or a dialog for a sheet — are described with each. A docked bar stays docked at
the foot of its pane at every width *(2026-11-19)*.

**With the keyboard up on a phone a bar gives the words the room** *(2026-11-26, being tried)*. The
keyboard is up while a field that types has the focus and the view is short of its tallest by
about a keyboard, so one put away by Android's back with the focus left behind counts as down.
**A sheet's foot gives way**, and its main action — Done, Show — stands in its head beside the ×.
**A page's bar is one short row**: its main action small at the right, the others icons alone,
the line over it as it was. Pressing an action leaves the focus where it was, so the bar does not
grow under the finger before the action runs.

*Amended 2026-11-18.* **`notemap` at the menu's head** goes to the queue. **The search** sits at the
right of the header, beside the filter and the notices. **One height for each bar**: the header and
the menu's head are `--spacing-bar`, the status line and the menu's foot `--spacing-foot`, and a
page's subject sits in the header's bar when wide rather than on a line of its own. **A band's top
rule lies on the rule above it**, so no two rules meet as one thick one. **Pages read from the
left** beside the menu, at their measure, rather than centred in the window.

**The chrome carries what is true of the shell rather than of any item**, and says it on the status
line ([below](#the-status-line)) while it is true, and in the drawer or the menu: the queue's size,
what is waiting to send, whether the pool answers. The order control is a reading preference and
sits in each list's filter; the palette is a preference and sits in settings.

### Capture is the head of the queue

*Redrawn 2026-11-13 ([ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md),
[ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)).
It was a ruled box above the list at every width from 2026-09-14; the box is now the wide form,
and a phone writes on a page of its own.*

**Below 900px, the + and the capture page.** A round + floats at the queue's lower right — lower left
for a left hand, chosen under Appearance *(2026-11-25)* — clear of
where the status line goes with a few pixels between, and stays there when the line is gone. It
opens **`/capture`**, a page titled `capture` in the header: the field fills it, with **no
placeholder and no clock**, since the capture is stamped when it is sent. Under the field are its
tags, and at its foot a docked bar: **Attach**, **Tag** and **Save**. **Save with nothing to send
says what is missing** on the line over the bar — `Nothing to capture yet: write something, or
attach a file.` — rather than doing nothing. Saving goes back to the queue. **A draft kept by
closing the page says so** when the page opens again — `Draft kept from last time.` — with
**Clear**, which starts over. The draft is the same one the box holds, words, tags, the answers its
trigger tags were given and its files, kept across a reload. *(Amended 2026-11-18, after the
review.)* **The page is closed by ×**, which goes back. Its bar is **Attach**, **Camera** and
**Save**; Tag is the + tag above it. **Save stays dashed until there is something to send**, and
pressed then says what is missing. **The page is the view's height and no more** *(2026-11-25)*:
the header and the bar hold still, the field gives up height to its tags and files, and what does
not fit scrolls between them.

**At 900px and wider, the box at the top of the queue**, running the width of the list's pane:
the field, `Write, or attach…`, then Attach, the tags, `Ctrl+Enter`, and a filled **Capture**,
the field and the controls on the rows' words column (`--spacing-words`) *(2026-11-18)*, and **in
the time column the time it would be stamped with now**, so the box reads as the row it is about
to be. The capture page keeps no clock.
`mod+⏎` captures from the field.

**At every width, a capture says where it landed**, since the queue reads oldest first by default
and a new one lands out of sight: `Captured, at the end of the queue` (or `at the top`, read
newest first) on the status line, with **Show**, which brings its row into view.

**A trigger tag added while writing** asks what its template asks, and the tag is put on only once
it is answered; closing the question leaves the tag off. Once it is on, a line under the tags says
what will happen when the capture is sent: `Routes by **Todo**, list Next once it is sent`.
*(Amended 2026-11-16.)* The question is asked in the quick sheet's shape, here and on the item:
a sheet at the foot on a phone, or a panel by the tag line when wide, headed with the trigger's
name and a close that leaves the tag off, then the template's row, then the answers ruled, each
ending in **Route** on the last question and a chevron before it. The question's own field keeps
the tag line's keys: `↑↓` walk the answers and `⏎` takes one.

What follows from 2026-09-14 still holds of the box, and of the page where it says so.

A capture asks nothing — text, any number of attachments, send. Nothing waits on the pool: the client
mints the asset id and holds the bytes, which go up with the capture when it drains
([client.md](client.md#an-attachment-made-offline)), so a file is captured in the turn the
button is pressed whether or not the daemon is there — and the box attaches and captures in one
gesture, bytes with no capture behind them being bytes nothing will claim.

The queue is therefore where notemap opens: the surface you are meant to empty, with the way to
add to it at the top of it. ~~**The field takes the caret when the queue is drawn**: the surface
exists to be typed into, and a click before the first keystroke is a click nothing asked for.
*Except on the way back from processing with a row still selected* *(amended 2026-09-14)*: the
keys are that row's then, and a caret in the field would swallow them.~~ *Amended 2026-11-18*:
**the field takes the caret only when it is pressed**, or reached by `k` from the first row. The
header's search, filter and notices are icons with keys now, and a caret taken on arrival typed
`f`, `n` and `j` into the box instead of doing what their tooltips said.

**The box is selected the way a row is** *(2026-09-27)*. It is the head of the queue, and one thing
is selected at a time, the box or a row: anything in the box taking the focus selects it and lets
go of the selected row, which slides out if it was held. **Nothing marks it selected**: the caret in
the field says where the keys go, and a heavier rule said it twice. `esc` in the field leaves the field and keeps the box selected, so the keys
reach it: `t` opens its tag chooser, `enter` or `e` goes back into the field, `mod+⏎` commits it,
`j` goes down to the first row, and `esc` again lets go of it. `k` on the first row comes back up into the field. So the box
is walked as the row above the first, and `esc` backs out of it as it backs out of everything else
rather than going down into the list.

**`mod+⏎` commits it**, from inside the field it is written in or with the box selected — the same chord that routes on the
process surface, and the one most editors commit on. `⏎` there is a new line, which prose wants,
and so is `⇧⏎` *(amended 2026-09-18; `⇧⏎` used to commit, which is a line break nearly everywhere
else)*.

**A capture is classified where it is written** *(added 2026-09-18)*. The foot carries the chooser
the row and the process surface draw ([Tagging](#tagging)), labelled `Tag the capture` so a page
holding both has two names for two controls. The tags chosen go **on the envelope** rather than as
operations after it: the item arrives carrying them, so a trigger tag among them fires its template
as the capture lands, exactly as one arriving from any other source would, and the status line says so
with the same `cancel` the row's chooser earns. Committing clears them with the text.

**What is typed is not lost before the button** *(added 2026-09-22)*. The box keeps a **draft**
of its words and its tags in the browser's own storage, written as they change and cleared when
a capture commits, so a reload, a crash, a closed tab or a visit to the feed and back finds the
box as it was left. A capture that fails keeps it. The attachments are held in memory rather than
written: it survives the box being drawn again — the feed and back — and not the page, so a box
restored after a reload comes back with its words and no attachments, which are picked again. One
draft per origin — two tabs share it, and the last write wins; it is never sent and the pool
never sees it.

**What is attached is drawn before it is committed**, where a capture is read with it
([Content](#content)): **every picture above the field**, as a thumbnail beside
its line, and **every other file under the field**, just above the foot whose `attach` brought it —
each with the line a captured attachment is read as, whole rather than cut, and a `×` that removes
it. Every picture is a thumbnail here, not only the first two a capture draws, since it is looked
at to decide whether it goes. **Past three pictures, and past five other files, each list
scrolls** *(2026-10-28)*, showing a sliver of the next so it reads as more, and is scrolled to its
end as a file arrives, so many files never push the field out of sight and the newest is always
seen. **A list is ruled off from the field only while files lie scrolled past the edge they
share** — the pictures' bottom, the other files' top — the rule fading in once a few pixels are
hidden there and out again when none are *(2026-10-28; the pictures were ruled off from the field
always until then, and the box drew the two lists differently from an edit)*. `attach` picks one file or several, and pressing it again adds to what
is there; a file **dropped** anywhere on the queue, or a picture pasted, is added the same way
([Dropping and pasting](#dropping-and-pasting-files)). Each slides in and out, fading, and each part of the box opens with its first file and
shuts with its last. *(Until 2026-10-07 every file was listed above the field, which put a file
on the opposite side of the words from where the capture it made would draw it.)* The bytes go up with the capture and cannot be taken back
once they have, so the one moment to look at what was picked is before the button, not afterwards
in the feed. **A file larger than the pool takes is refused when it is picked** *(2026-10-07)*, in
the box's own failure line, naming each file it refuses, in the pool's words, and is not attached:
the box would otherwise take it and the drain refuse it, possibly days later. It is asked again at
the button, since the limit may have been learned since a file was picked, or a refused capture
put back with the file that was refused. Where the shell has not yet reached the pool to learn the
limit, the drain's refusal is what says so. **Files are attached as the capture is made, and a
capture that fails lets go of every file it had attached** — the box keeps them, to be sent again
— since bytes held for a capture never made are bytes nothing would claim.

**Every capture is a `note`** — prose, attachments, or both — because there is one payload type,
and **every capture the shell makes is stamped `web`** *(2026-10-07)*. Until then it stamped
`web-manual` for a typed note and `web-image` for one with a picture, so that policy could differ
between them; none ever did, and with any file attachable the split no longer named a difference
anyone would set policy on ([ADR 38](../adr/0038-text-and-image-collapse-into-one-payload-type.md)).
Items captured before keep the sources they were stamped with. The shell decides how to draw an
attachment by its **media type**, never by the payload's ([Content](#content)).

### Dropping and pasting files

*Amended 2026-11-13: files dropped or pasted land in the capture box when wide, and on the capture
page on a phone; a phone's queue has no box to take them, and a phone seldom drops anything.*


*Added 2026-10-28.* **A file dropped anywhere on the page is attached**, and so is a picture
pasted. What takes it is **the open edit**, on whichever surface draws it, and otherwise **the
capture box**; one edit is open at a time, and it outranks the box the queue draws beside it. A
surface with neither — the feed with no edit open, the log, settings — takes nothing, and **still
keeps the drop from the browser**, which would open the file in place of the app and take with it
whatever the box holds in memory.

**The whole viewport is the target**, and it says so while a file is held over it: an overlay,
ruled and inset from the window's edge, reading `attach to the capture`, or `attach to` and the
capture being edited, named as the leaving dialog names it. It is raised only by a drag that
carries files — dragged text, a link or anything on the page raises nothing and is left to do what
it does — and only where something would take them. While what would take them is being sent, the
overlay says so instead (`the capture is being sent`, or the edit `is being saved`) and a drop
attaches nothing. A drag that starts on the page — one of its own thumbnails — is not a file
arriving, though a browser marks a dragged picture as carrying files. **A link dragged out of
another tab is not taken**: it arrives as an address rather than bytes, and the page may not fetch
them; a picture dragged out of one is taken only where the browser hands its bytes over as a file.
The overlay goes when the drag leaves the page, or once it has gone quiet for a second, since a
drag over the page is heard several times a second and a leave can be lost with the element it
was leaving. **While a dialog is open nothing arrives** — the leaving dialog, or the one asking
about files below — and no overlay is raised, as no key reaches past one either.

**A paste attaches only what the clipboard holds as files, and only where it holds no plain text.**
A copy out of a word processor or a spreadsheet carries a picture of the text beside the text, and
is pasted as the text. **A paste goes to the field it lands in**: in the box's field it attaches to
the box, in an edit's to the edit, and with the caret in no field to what a drop would go to. A
paste into any other field that takes text — a tag chooser, a destination form — is that field's.

**A dropped folder is read through**, its own folders with it, and each file in it becomes an
attachment of its own, named by its filename alone — two files of one name from two folders arrive
as two attachments of one name. What is **hidden** inside a folder (a name starting `.`) is left
out, a hidden folder counting once; a hidden file or folder dropped by name is taken. While the
walk runs the overlay says `reading` and the folder's name. **A walk stops at 500 files** and
attaches nothing, saying so on the status line, so a folder dropped by accident is never read,
nor even listed, whole. A file that cannot be read is named on the status line, and nothing of
that drop is attached.

**What is many or large asks first.** Up to three files, together under 25 MB, attach at once; any
more, or more bytes, open a dialog — the one dialog every question is asked in — titled *Attach these files?*, saying how many files, how
much in all and to what, the first five by name and size, how many more, and how many hidden
ones were left out. The count, the size and each name are bold, and nothing else is, so `and 12
more` never reads as a file; a capture being edited is named in quotes, with **Cancel** and **Attach**, **Cancel**
taking the focus, since what is asked about may have arrived by accident *(2026-11-23)*. `esc`, the backdrop and
**Cancel** attach nothing. A paste is asked about the same way. One arrival is settled at a time: a
drop made while a folder is being read waits its turn. Where what would take the
files closed while they were asked about, nothing is attached and the status line says so. Where
nothing is asked, the hidden files a folder left out are said on the status line.

What arrives goes the way `attach` goes: each file the pool would refuse is refused by name in the
same place, and the rest slide in where `attach` would have put them. **The box is brought into
view** once it has grown, since a drop can come from far down the queue; an edit's row already is
([The row](#the-row)).

### The row

*Redrawn 2026-11-13 ([ADR 73](../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md),
[ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)).
The rail, the ruled box of a selected row and the `rows` setting went; what follows from 2026-09-14
still holds where it does not speak of them.*

*Amended 2026-11-16.* **A delivery turned down after its window is said on the queue row it came
back to**, in red under the route icon: `Rejected by **Vault**: taken.md is already there`, or
`Not delivered to **Vault**` for one the pool gave up on. The line and the strip say the same, and
the notices keep it; the row says it for this session, the shell holding no record of a failure the
pool kept none of. **A capture the pool refused is a row at the queue's end**, kept on this device:
its time, its words, `Refused by the pool: why. Kept on this device only, until it is changed or
deleted.` with the cloud-off icon, and **Copy**, **Edit** (which opens it on the capture page) and
**Delete**, which asks first, it being the only copy. It has no item page: it is not in the pool.

**Rows are read by day, at every width.** Each day has a band: the weekday in the display face,
then the date, then how many rows the day holds in a circle at the end. The band holds under the
header while its rows scroll beneath it. A row is ruled under, white, and runs the width of its
pane: on the left a narrow column holding the time alone, at `text-time`; on the right the body,
holding in order the capture's words, a link's preview (which is not a link: a grey box with the
page's title, a line of its description and its site, its picture beside them where it offers one
*(2026-11-18)*), the record lines with
the route icon and the end of the path, the tags, and the state lines in words. **The waiting dot**
sits in the row's corner while something about the item is waiting to send.

**Tags are small boxes of the box grey** with their `#`; **a trigger tag is the route icon and the
name after `route/`**, everywhere — a row, the item, the filter, the offer — never `#route/…` and
never small caps *(2026-11-13; bold small caps from 2026-09-14)*. The `+ tag` that adds one is a
dashed box.

**A selected row** — by its time when wide, or walked to by `j` and `k` — is tinted `picked`, with
a ruled edge while the keys are on it; its actions are the item's, and nothing is drawn under it
*(amended 2026-11-24, to say what was built on 2026-11-18: it was drawn on the band with a beige
strip of actions, and a tap selected it rather than opening the item)*. **When wide**, a row under the pointer turns the box grey and offers **Route**
beside its words, at a readable measure rather than at the window's edge.

**Processing starts in the row.** The queue is one scrollable list a person works freely
([client.md](client.md#the-queue)), and leaving it costs the reader their place — so every
decision that needs no destination is taken from the row, and only the one that does leaves it,
for [the process surface](#the-process-surface). The row has two states, collapsed
and **selected**, and **one row is selected at a time**.

**Collapsed, a row is a stamp, tags and text.** In the left column — the **rail** — the capture
time as date and time on one line, tabular, and under it the tags as plain words in a wrapping
row. In the right column — the **body** — the capture, rendered, capped at the prose measure. An
image is large enough to recognise and bounded so it cannot swallow the list; a picture whose
capture has not drained draws the bytes the client is holding, so the row looks the same before
the upload as after it. Text clamps only when it is genuinely long, with a cue saying how many
lines more. **No state word on the queue**: every row on it is unrouted, and a word saying so on
each says nothing. A **pending** word stays, under the stamp, where an outbox operation about this
item has not drained. Nothing on the collapsed row is a control except the tags, which are taken
off by pressing them, and the stamp, which is the accessible way to select it.

**Under the text, a block per link** *(2026-09-24)* — what each link points at, as
[Content](#content) describes, outside the clamp so a long note's cue does not hide them.

**A trigger tag is drawn as the name after `route/`, in bold small caps** *(until 2026-11-13: since,
the route icon and the name)* — `journal`, not
`route/journal → journal`. The style is what says the word files the item; the namespace is not a
decision and is not repeated on every row. The chooser's offer keeps the whole name, being what is
typed against, with the template it fires beside it after an arrow: `route/journal → journal`.

**Selected, a row is a box.** One click anywhere on either cell, or `enter`, draws a rule around
both columns — the rail's own rule running through it — with the **actions as the box's foot**:
`process`, `manual` and `discard` on the left, `process` bold and `discard` in the alarm; `edit`,
`copy` and `open` on the right, ruled on all four sides so the foot is a strip of its own. Words only, no
marks. The box reaches a little outside the columns so the text inside it does not move when it
appears. **Nothing else changes**: no fill, no colour, no facts appear.

**`edit` rewrites the capture where it is read** *(amended 2026-09-27; it drew a second ruled box
inside the body, with its own foot, and the row's actions still under that)*. The body's words
become the field, with no ring or colour from the browser, and **the box's foot trades the actions
for the item's editing bar: Attach and Cancel, and Save at the right** *(2026-11-24; it was `close`,
`revert` and `attach` in words with a bold `save`, `revert` drawn while the edit held a change)*. The
row's bar and the item's are one bar. **No decision is reached while it is
open** — its foot draws none, so no key reaches one, and `enter` does not open process on it — but
the tags are: `+`, `×` and `t` work as
on any selected row, a tag being an outbox operation of its own and not part of the edit. **A
trigger tag is the exception** *(2026-09-30)*: taken while the edit is open it is drawn on the row
in the grey, titled and announced `files the item once the edit is saved`, and `save` hands it to
the client with the edit, which sends it only once the edit has landed
([client.md](client.md#editing-and-the-hand-over-seal)) — so what it files is the saved words, on
the revision where the pool made one. Sent at once, it would reach the pool first and file the words
from before the edit. A `save` whose words are unchanged sends no edit at all, only the tag. `×`
takes a waiting one off without sending anything, and an edit that is let go — `revert`, or
`revert` in the question — takes every waiting trigger tag with it. An ordinary tag taken meanwhile
is sent at once and stays, being classification rather than a decision. The grey is the one the
shell otherwise spends on an inert control; here it says *not sent yet*, and the tag stays a
control that can be taken off.

**Leaving an edit with changes asks first** *(2026-09-27)*. However it is left — `close` or `esc`,
`j`/`k`, another row, the capture box, another page — an edit whose field holds something the item
does not say, or holding a trigger tag waiting for the save, stops, and a **dialog** asks: `unsaved changes to <stamp>: <first words>`, with
`keep editing`, `revert` and a bold `save`, `save` taking the focus. `save` and `revert` answer and
go on with whatever was asked, the way it was asked — the other row, the page, back or forward
through history, a link out of the app. `save` attaches what has been picked before it sends, and a
picked file counts as a change. `keep editing`, `esc`, a press outside it or the dialog
closing any other way goes back into the field, the row brought into view. It is a dialog rather than a line in the
row's foot because the question arrives wherever the person has scrolled to, often far from the
row. An edit left with nothing changed closes without asking. Nothing an edit holds outlives it,
picked files included *(2026-10-10)*, and the row always draws what the item says: `copy`, the
process surface and a route all read the saved words, and a row drawing unsaved ones would show one
text and send another. Leaving the tab
or reloading is the browser's own question, the only one a page may ask then. **An edit closed from under the person** — its capture processed, on this device or another, or gone from the list — closes quietly: processing it was the person's own doing. **The attachments are
editable there too** *(added 2026-09-18; any number and any kind since 2026-10-07)*: each one the
item carries is drawn on the side of the words the row being edited drew it — every picture above
them, as a thumbnail, and every other file under them behind the short rule — with the box's `×`
beside it, each list scrolling past three pictures or five files and ruled off from the words while files
lie past their shared edge, as the box's are — where the files have the short rule, it spans the
row instead. Opening an edit therefore moves no file across the words, though each picture shrinks
to the box's size and gains its line, and a third picture and after, a line under the words when
read, joins the thumbnails above them. **A file attached or removed brings the row back into
view** once it has grown or shrunk into its new height *(2026-10-08)*, since a picture arriving
above the words or a line under them can carry the row past either edge of the screen. `attach` in
the foot adds files after them, as does a file dropped anywhere on the page or a picture pasted
([Dropping and pasting](#dropping-and-pasting-files)), and **a file
larger than the pool takes is refused as it is picked**, in the status line and the pool's words,
and is not taken. **What is picked is held and attached as the edit is saved** *(2026-10-10)*, the
way the capture box attaches at its button and for the reason given there — and where the box has
one way of never being sent, an edit has a remove, a revert, a discard and a close. So the `×` on a
picked file takes the file and nothing else, and a picked picture is drawn through the browser's
own handle on it rather than through the client. `save` attaches what is picked and sends the edit
naming what the edit then holds, in that order and every slot numbered afresh, uploading any fresh
file on the way, and stamps it `web`. **A save that could not be made leaves the edit open**,
holding the words, and says why on the status line: a file the pool would now refuse is removed
and named, bytes that could not be held are let go of again, and an operation that could not be
recorded takes its bytes with it. A save asked for from the leaving dialog and not made leaves that
question unanswered: the edit stays where it is, and nothing goes on towards wherever the person
was leaving. The item's own surface edits the same way, its actions giving way to the same foot. The
one thing the selected row adds to the rail is a `+` after the last tag, which
opens the chooser in place ([Tagging](#tagging)). **Its place is kept on every row** *(2026-09-25;
since 2026-11-24 when wide only)*:
a row with no tags still holds the tag line, empty, so selecting a row and opening the line move
nothing — the price being one line more in the rail of a row that carries no tags — and is how a template is applied, a template
being a tag. `esc` deselects, and leaves the editable shape first where the row is in one
([below](#a-command-is-what-a-key-and-a-button-both-reach)). Every other way the person moves the
selection asks first where the shape holds changes; losing it to anything else — the item processed
or gone — leaves the shape too, the box's foot going with the box, and quietly.

**Every row reserves the foot's height and the box's edges, selected or not** *(amended
2026-09-15)*: the strip a selected row's actions sit in is drawn empty on every other row, with the
rail's rule running through it, and the box's edges are drawn on every row and coloured on the
selected one — so selecting one shifts nothing above, below or inside it, by so much as the pixel
a border is. The list a person is scanning does not resettle under them.

**One row serves both surfaces.** The queue's and the feed's differ in what they offer and never in
what they are, so there is one of them, and what a surface hands it is what differs: a processed
row leaves the queue and is seen on the feed, which offers nothing and keeps every row it holds.
**The selected row is held until the selection leaves it** *(amended 2026-09-15; it left at once
before, and a first trigger tag only seemed to hold it)*: a decision made on it — `manual`,
`discard`, a trigger tag, a route made on the surface and come back from — takes it off the queue
and leaves it drawn where it stood, from the client's own copy, with its state word and its routing
line (`✓ Manual` for a manual mark; until 2026-11-30 the queue drew no routing line, so a manual
mark said nothing on its row), so the decision can be looked at and taken back from the row it was made on. `esc`, `j`/`k`
or selecting another row lets it go, and **letting go is when it slides out** *(2026-09-25)*: the
selection is already on the next row while it does, and no key can land on a row on its way out.
So `D` `D` `D` no longer walks the list — `D` `j` `D` `j` does — which is the price of being able to
read what one just did.

**In the feed, a routed row says where it went, and no word repeats it** *(amended 2026-09-14; it
carried `routed`, `manual` and `retrying` as words over the line)*. The feed is the pool read
completely, so routed and discarded items are in it. A routed row carries a routing line — `→
**Obsidian vault** …/2026-09-13.md`, `→ **manual**` — naming the places it went and, from the
summary, that something has not landed yet as the turning mark at its end, its count in the mark's
label ([core.md](core.md#routing)). **The destination is bold and the place plain**
*(2026-10-01; a `·` stood between them, and between everything else on the line)*. **The place is cut
to its last segment** *(amended 2026-09-15)*, prefixed `…/` where more than that came before it, so
a long path does not wrap the line into several — the full place is still in the element's own
`title`, a hover away. **A record's line takes two lines at most** *(2026-10-02; in the rail the
arrow, the destination and the turning mark could each end up on a line of its own)*: the arrow
and the destination are one unit and the place with the mark after it another, and the line breaks
between the two and nowhere else. Each is cut with `…` where it does not fit on its own line, so
the mark always ends the place. **On a phone the place is always on the second line, and when wide
always beside the destination, cut** *(2026-11-23; it went under only where it did not fit, so a
place read late, or named after it was read, changed the row's height)*. **A summary is drawn in
the records' shape** *(2026-11-23; it was one line in the body's size, `→ **Vault**, manual`)*: a
line per place it went, `manual` as `✓ Manual` *(2026-11-24; `✓ Done` for a day)*, the place held by a skeleton while the records are
read, its turning mark ending the last line. **A held row's line for a record not yet delivered ends in what its route in flight offers**
*(2026-11-01; amended 2026-11-03, when it always said `cancel`)*, on the queue and the feed alike, as
a mark by hand's ends in `undo`: `undo` inside the window, nothing while the delivery is attempted,
and `cancel` once the pool is retrying it — read from the same route in flight the status line
draws, so the two never disagree and the window's edge goes from `undo` straight to nothing. A
pending record this shell never saw decided offers `cancel`, being one the pool may be retrying. A
delivered one offers nothing there, being withdrawn in its block. An unrouted row
carries nothing, the absence being the word. The only state words left are the ones no line
says: `discarded`, `revised`, and `[+]` on a revision *(2026-10-01; the word `revision` before it,
which read as one more tag)*, with `revision` as its label and hover. A delivery that failed is the log's and the status line's to
say, not the feed's. Where it went is read off the records the row asks for when it is selected,
on whichever surface it is. Tags stay editable on every row in the feed, including a discarded
one, which also offers `unarchive` among a selected row's actions. Nothing is muted: there is no
fainter ink.

**A whole cell selects the row it belongs to**, both of them, which is the reach a rail carrying
tags and a body carrying prose both want. A control inside one — a tag, an action, a field — is
worth clicking for its own sake and is not that click. The stamp stays a button, and is what says a
row can be selected at all.

**On a phone a double tap on a row opens the item editing** *(amended 2026-12-06; until then a
double click went to process, at any width, and a quick double tap routed where a slow one opened
— two gestures told apart by speed alone, and the swipe already routes)*. A slow double is two
taps: the first selects, the second opens the item to read. A quick one opens it with its words in
the field, and **it does so on the selected row too**, where the first tap has already opened the
item: a second tap within 300ms of the one that opened it is the double's, swallowed rather than
pressing whatever it landed on, and turns the arrival into editing. A sealed item opens editing too,
since its own surface revises it; a discarded one only opens. An index line takes the same double.
Selecting is a toggle, so a naive double would select the row, deselect it, and then navigate — a
flicker nobody asked for. A click carries how many of them it is and the row takes only the first,
so the gesture reads: select, nothing, go. **When wide a double click does nothing**, on a row, a
line, the item's words or the route's: `e` edits and `p` routes, and a double click on prose is
the browser's, selecting a word.

**The keyboard on a register** is the same keyboard on the queue and on the feed, because a
register walks the same way whatever it holds. `j`/`k` walk the rows, moving the selection and
bringing the whole of it into view, its foot included, gliding there unless motion is off *(2026-10-08)*; a row taller than the view comes into view from its head, so its stamp is what is read first whichever way it was walked to — and off a held row, which then goes; `enter` selects the first row where
none is, and opens process on the one that is; `esc` leaves the row's editable shape where there is
one and deselects otherwise; `f` opens the tags panel ([below](#tags-and-a-filter)); `v` turns the
list to the other view *(2026-10-01)*. The selected row adds every command its own actions draw
([below](#a-command-is-what-a-key-and-a-button-both-reach)): `p` process, `m` manual, `D` discard,
`u` undiscard, `e` edit, `c` copy, `o` open, `t` the tag chooser. So a key reaches exactly what a
button reaches, on either surface. *(Amended 2026-11-24.)* A row no longer draws its actions — they
are the item's — so its keys reach what the item's bar and ⋯ menu draw rather than anything on the
row; a command with a refusal has no key. The one key with no button is `l`, which follows the
first link in the item's words in a new tab: it is published like the rest, for a palette to list
once one exists, and an item whose words hold no link has no `l` *(2026-12-06)*. On the queue
the capture box is the row above the first ([above](#capture-is-the-head-of-the-queue)): `k` off
the first row goes into its field, and `j` from the box is the first row.

**Discard is the one deed shift guards.** `D`, not `d`: it is the only key here that sends an item
away, and a capital is one deliberate press rather than a different gesture. Nothing else is
guarded, the status line's `undo` being what makes the rest cheap to take back.

**The index is a second view of the same list**, chosen in the filter beside the order *(amended
2026-11-24, to say what was built on 2026-11-16; from 2026-10-01 it was `timeline ▾` or `index ▾`
in the list head, and before that `timeline` and `index` at the head's left, the current one
bold)* — and carried on the URL as `view=index`,
remembered per surface the way the order is. One line per item: the stamp as `2026-09-13 07:02`,
the first words cut at a word with `…`, the tags at the right, dropped below the narrow
breakpoint. **Where more than half a day passed** between two items the list opens a gap of one
fixed size, the same whether a day or a month passed: time passing is read from the space.
**The selected line opens into the whole row** *(amended 2026-10-20; it was the line set bold)*:
the same row the timeline draws, with its actions, its tags and its editable shape, growing out of
the line where it stood rather than sliding in, and shrinking back into it when the selection
leaves. Everything the selected row answers on the timeline it answers here — `enter` goes to
process, `e` edits, `t` tags; `j`/`k` walk the lines; on a phone a double tap on a line opens the item editing.
The feed has the same view. By day, the index takes the same headings as the timeline,
each line keeping its time alone, and opens no gap: the heading already says that a day passed.

**The list head holds at the top** *(2026-10-01)*. It is three controls at the right —
`timeline ▾`, `tags ▾` and the order, in that order — and nothing at the left, and it holds at the
top of the page while the rows scroll beneath it, as a day's heading does, at a day heading's
height. Held there, it covers what scrolls under it, spanning the screen with its rule beneath, as
a heading does and for the same reason. **By day, the two share the line**: the heading held at the
top shows through the head's left, and the head draws nothing over it but its controls. **The first
day's heading is on that line from the start** *(2026-10-02; it stood under the head, a line's room
between them, until it was scrolled to the top)*, unless a refusal is said between the two; the next
day's heading still slides over the last, under the controls. Nothing at the head moves as a
heading comes and goes: the controls stand at the right whether or not a date is beside them. A row
walked to by `j`/`k` stops clear of the line, by day or not, and clear of the status line at the foot.

#### Rows by day

*Rewritten 2026-11-13 ([ADR 73](../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md)).
From 2026-09-29 ([ADR 52](../adr/0052-reading-by-day-is-a-readers-choice.md)) reading by day was
the reader's choice under Appearance, `auto`, `by day` or `rail`; the choice went with the rail.*

**Each day is headed once**, before its first row in whichever order the list is read, and the
heading comes and goes with the rows it heads: the last row of a day leaving takes the heading
with it. A row walked to by `j`/`k` stops clear of it and of the header above it *(2026-11-24; it
allowed for the heading alone, from before the header was held)*. **A heading held under a later
one is hidden** rather than left to show at an edge: held is where its sticky top puts it, under
the header. **The row keeps only its time**, the heading
having said the day; the stamp still names the whole instant to assistive technology. **The first
row of a day lays its top edge on the heading's rule.** The index reads by day too: a heading per
day, and a line per item with its time, its first words and its tags.

#### Tags, and a filter

*Amended 2026-11-18, after the review.* The bands are labelled as Order and Tags are
(State, Destination, Source). **On the queue a source is counted by what the queue holds**
(`unprocessed` on `GET /v1/sources`), and **every template's trigger is offered** under
Templates, the queue rarely holding one. The bar is **Reset** and **Show n**, n the rows shown.
A list that matches nothing offers a box named for what narrows it: Clear search, Clear filter,
or both, centred under the box with room above it *(2026-11-19)*.

*Amended 2026-11-13: the filter is a sheet, or a panel at the right when wide, opened by the
header's filter icon, which counts what the filter holds, or by `f`. It holds, under plain labels,
the **order** (Oldest first, Newest first; the feed also When captured and When processed — held
while the list is read again, and greyed only once that read has taken longer than 400 ms, so a
press elsewhere in the panel does not flash it *(2026-11-23)*), the
**view** (Rows or Index), the feed's bands for what became of an item, its destination and its
source, then the **tags** — each a box that can be on, filled and ticked when on, with its count —
found by typing into a line, and the trigger tags apart under **Templates**, each the route icon
and its name. Its foot is `clear n` and **Show**. **Search moved to the header** *(2026-11-13)*: on
a phone the search icon, or `/`, turns the header into the search line, `Search the queue`, with a
way back; when wide the line is always in the header. The list head holds only what a batch does.
**The search line is a box at every width** *(2026-11-30; on a phone it was ruled under until
then)*.*

*Added 2026-09-28.* **The list head holds a `tags ▾` control beside the order**, the way to a
**filter** ([CONTEXT.md](../../CONTEXT.md)) and what answers which tags exist at all, which nothing
did before. It reads `tags 2 ▾` while two tags filter the list. *(It is `filter ▾` since 2026-10-20,
the feed's taking more than tags: [below](#a-filter-by-state-destination-and-source).)* A tags view
— a third view beside `timeline` and `index`, taken a tag at a time — was built first and replaced
the same day: a filter of several tags meant going back and forth between it and the list once per
tag.

- **It opens a panel with a line to find a tag in**, the caret on it — except on a phone opened
  by a tap, where nothing takes the caret, so the keyboard stays down *(2026-11-25)* —
  and every tag beneath with
  how many items on this surface carry it: the queue counts the unprocessed ones, the feed every
  one, as the pool counts them. Typing narrows the list as completion does. `f` opens it from
  either surface.
- **Pressing a tag, or `⏎` on the walked one, takes it into the filter or out of it**, and the
  panel stays open for the next. `↑`/`↓` walk the lines, the walked one outlined *(2026-11-30; it
  was bold, and followed the pointer)* — whenever the line holds a word, on a phone too, since
  `⏎` takes it from any keyboard; only the line moves the walk, so a tag changes when it is
  pressed and never when pointed at. A tag in the filter is marked `▸`. `esc`, or leaving the panel, shuts it and changes nothing.
- **`clear 2` beside the line takes the whole filter off** at once, one entry on the history, the
  count saying how much it takes. Drawn only while there is a filter, and it has no key.
- **Any set can be taken**, whether or not an item carries all of it: a filter no item answers says
  so, and that is worth being told. So the panel offers the whole list
  of tags in use and counts each on the whole surface, never beside the filter.
- A tag this surface holds none of is not offered — the queue does not offer a tag only processed
  items carry — unless it is already in the filter, where it stays so it can be taken off.
- **Ordinary tags first; trigger tags apart beneath** a `templates` label, drawn in the trigger
  style — the name after `route/`, in bold small caps — with the template they fire, `→ research`,
  beside them. A trigger tag says where an item went rather than what it is, which is why it is not
  read among the others; on the queue the band is nearly always absent, a tag that filed an item
  having taken it off the queue. Taking one filters like any tag: on the feed, `research` read that
  way is everything that template filed.
- The panel reads the tags in use again as it opens, the counts having gone stale as items were
  processed; with the pool out of reach it draws the list last held, and says nothing of it.

**A filter is every tag it names, and lives on the address alone**: `tag=kind%2Fquote&tag=project%2Fa`,
reloaded and shared as it is, and **never remembered** — a queue that reopened filtered would say
three were waiting while forty were, which is the worst thing it could say. `queue` and `feed` in
the bar go to the whole surface. Changing it **pushes** onto the browser's history, so back takes a
tag off again; the order and the view still replace, being how a list is read rather than where a
reader went. The whole surface is kept while a filter is on it
([client.md](client.md#a-filtered-surface)) and so is where it was scrolled to, so taking the
filter off goes back to where the reader was; a filtered reading keeps its own place beside it,
and a new one opens at the top — the list shrinking under a filter scrolls the page, and that is
not somewhere the reader went. A changed filter keeps the order the list is read in, whatever the
address last said.

- **Rows drawn from the cache while a new filter's first page is read are offered no `load
  more`**: whether there is more is what that page answers, and a `load more` that goes as soon as
  it lands is a flash of a claim nobody can act on.

**Search is a line of its own in the list head** *(2026-11-01, [ADR 70](../adr/0070-a-filter-may-name-words.md))*, beside `filter ▾` on the
queue and the feed: a filter by words, which the shell says as search. Each term must be in an
item's words or its attachments' names, in any case and with or without accents, inside a word too;
the list keeps its own order. `/` puts the caret in it from either surface. It is on the address as
`words=`, as typed, read again a moment after the last key rather than at every letter; the first
change of a run of typing pushes an entry and the rest replace it, so back takes the words off as
it takes a tag. Never remembered, as no filter is, and not counted in `filter N ▾`: the line says
itself. `clear filters` takes the words off with the rest. An emptied list says
`Nothing matches “bike rack”.`, and beside other filters names the words first.

**A row draws what the search found bold** *(2026-11-12)*: wherever a term is in the row's
words as drawn, in any case and with or without accents, its letters are thickened in the ink
they already have, with nothing behind them, as written and never rewritten. Only the words in the
timeline are marked: not a tag, an attachment's name, or the index's line. A term found only
somewhere left unmarked — an attachment's name, a link's address — keeps the row on the list and
marks nothing, and so does one that Markdown splits across two runs of drawn text. A match below
a row's ten-line clamp is marked only once `+ N lines` has opened the row. A browser without the
CSS highlight registry draws the rows unmarked.

- **Nothing under the list head says what it is filtered by.** The control's count says a filter
  is on, and the panel marks each tag in it; a line of the tags under the head was drawn and taken
  out the same day, as noise above the rows.
- **A row marks the tags it carries that the list is filtered by**, underlined, so the reason it is
  on the list can be found among its other tags.
- **No key takes a tag off.** `esc` is pressed too often, and without thinking, to be what
  changes what a list holds; it deselects and does nothing more. Taking tags off is the panel's,
  or back's.
- **A row whose filter tag is taken off leaves the filtered list** on the terms a decision takes one
  off the queue: held where it stood while it is selected, and sliding out when the selection
  leaves it.
- **An emptied filter says so and never says the queue is drained**: `Nothing matches kind/quote.`
  with `clear filters` beside it, on the queue and the feed alike, ruled round since it stands in a
  sentence and would otherwise read as more of it *(amended 2026-10-08; it was `Nothing tagged
  kind/quote is waiting.` with a plain `whole queue`)*. Several tags are said as a sentence says
  them: `Nothing matches both a and b.`, `Nothing matches all of a, b and c.`
- Nothing on a row filters by its tag yet: pressing a tag still selects it for its `×`, and the
  `tags ▾` panel is the one way in.

#### A filter by state, destination and source

*Added 2026-10-20 ([plan](../plans/feed-reading-options.md)).* **On the feed, the filter takes what
became of an item and where it came from, as well as its tags.** The control is `filter ▾` on both
surfaces, `filter 3 ▾` while three things filter the list, counting each state, destination,
source and tag it holds, and `f` still opens it.

- **The feed's panel holds bands above the tags**: `state`, then `destination`, then `source`, each
  under its label, then the tags as before. The queue's holds `source` and the tags *(2026-10-21)*:
  what makes the queue is its state, and nothing on it was routed anywhere.
- **`state` offers `unprocessed`, `routed`, `discarded` and `revised`**, the shell's word for
  archived as everywhere else ([CONTEXT.md](../../CONTEXT.md)), on the address as `state=archived`.
  `routed` includes a mark by hand and a delivery still pending, as processed does.
- **`destination` offers every destination the pool knows, retired ones under them**, by name.
  **`source` offers the sources in use**, most recently captured first, each with how many items
  came through it. Neither band draws a line to find in; both are short.
- **Within a band, any one taken is enough; across bands, and with the tags, every band holds.**
  Taking `routed` and `discarded` reads what was either. The panel says it nowhere: a band's lines
  are marked `▸` as tags are, and the count says how much is on.
- **It lives on the address beside the tags**, `state=routed&destination=…&source=…`, pushed,
  never remembered, and taken off by `clear 3` or by back, all on the terms a tag filter is.
- **An emptied filter names what it holds** in the sentence a tag filter already says: the states
  by their word, a destination as `to` its name, a source as `from` its name, joined by `or` within
  a band, and the bands as the tags are joined: `Nothing matches routed or discarded, to
  obsidian and kind/quote.`
- **A row is not marked for the state, destination or source it matches.** The row already says
  its state and where it went, which is why it is on the list.
- With the pool out of reach the feed draws the filter from what it holds, and says so as any
  cache-drawn surface does ([client.md](client.md#a-filtered-surface)).

#### The quick route

*Added 2026-11-13 ([ADR 72](../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)).*
**Routing starts in a sheet**, titled `route`, a dialog in the middle when wide. It names the item
by its first words, then lists the templates whose destination is still offered, each a row with
an icon for what it files into (a note for one that appends, a folder, a cloud, a board), its name,
and where it files — `todo.md in Vault`. **A template that asks nothing routes on its Route.** One
that asks ([ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))
opens in place and asks it: the destination's answers as rows, which move on as they are tapped,
the last of them routing, and a line for a typed answer with Next, which says **Route** on the last
question. **More options** leads to the route page, `/items/{id}/process`. *(2026-11-24.)* With no
templates it says `No templates yet. More options picks a destination.`; with the pool out of reach
it says so, and its templates stay drawn and cannot be pressed.

**It is reached** from the item's Route, from a row's Route under the pointer when wide, by **a
swipe left on a row** on a phone — the row following the finger, and a swipe that starts within
24px of either edge left to the system's back gesture — and with `p` wherever an item is in hand.
**What the swipe uncovers is the route** *(2026-11-25)*: the route mark over the word `Route`
*(2026-11-30)*, as the shelf's buttons are drawn, on the grey `off` behind the row, turning ink once
the swipe has gone far enough to open it.

**A queue row swiped right stands open on Manual and Discard** *(2026-11-25)*, two buttons behind
it, Discard in red. A tap on either acts at once, with `undo` on the status line as from the item;
a tap on the row or on another, a scroll, a swipe of another row, holding the row to select it,
or leaving the queue puts it back and opens nothing; from an open row a drag left only puts it
back, never as far as the route. Buttons rather
than a second, longer swipe: two actions told apart by how far a finger went are taken by mistake.
The feed swipes left only, its rows not all still to be decided.
**An index line swipes as a row does, unselected** *(2026-12-06; only the row a selected line
opened into swiped before)*: left to the route, and on the queue right onto Manual and Discard. A
line is one row of words tall, so what it uncovers is said by icon alone, each 56px wide, the shelf
112px; the row's own keep their words.
**A touch is a swipe or a scroll, decided once** *(2026-11-30)*: nothing moves until the finger
has gone 10px, and a move further sideways than up or down is a swipe — the same split the
browser makes, which scrolls a row only up and down, so every touch moves the row or the list and
none moves nothing. Anything else is the list's scroll, and the row stays still until the finger
lifts, however it drifts after, so scrolling the queue never moves a row. **The row follows from where the swipe was told
apart**, not from where the finger came down, so it sets off from rest rather than jumping the
10px it waited. **Let go, it glides to rest**, setting out at the speed the finger left it at and
slowing into place, on `--ease-glide`; what it uncovered stays drawn under it until it is home. **A flick does what a full swipe would**: a
swipe of at least 30px, released at 0.6px/ms or more in the way it went, opens the route or the
shelf, or puts an open row back. A swipe slowed or pulled back before it is let go is no flick.
`process` is the quick route's command now; the route page is reached through it.

**A route made from it is in its window at once** ([below](#the-status-line)): drawn on the line,
and on its row.

**A route in its window keeps its row** *(2026-11-13)*, by hand or by trigger tag. The pool has
already taken the item off the queue, so the row is drawn from what the list last held of it, at
its place in the order, with a box-grey line: the spinner, `Routing by **Todo**, list Next`, the
seconds left, and **Cancel** (not offline). **Each route in its window has a line of its own**
*(2026-11-30)*: two trigger tags on one item are two lines, oldest first, each with its Cancel,
rather than the second waiting unseen behind the first. Cancelled, it is work again and stays. When the window
closes the row **slides out sideways and the rows below close up**; the line goes on saying the
delivery's next step, `Sending to Vault`, until it lands. *(Amended 2026-11-18, after the
review.)* **A reload does not lose a window**: on start the shell reads the log for windows still
open and counts those whose records are pending, so the row, the line and Cancel come back; the
row is read from the pool where the list never held it. A template's route is said on the line
by its answers alone, never by a file name it made. *(Amended 2026-12-10.)* **The row is the
item as the shell holds it now**, so a tag put on it in its window — a second trigger tag, most
often — is drawn on it and in its tag sheet; it was drawn from what the list last held, and a
tag put on after it left showed only after a reload. **And the row is kept while its route is
made**: from the moment a route by hand is asked for, or a trigger tag is put on it or sent with
it, however long the outbox takes to send it, until the shell has named the route — which it
does once the trigger tag itself has been answered, whatever else on the item is still to send
*(2026-12-12)*.
The pool takes the item off the queue first, and a row dropped meanwhile and drawn again shut
whatever was open on it, its tag sheet among them, and a capture sent with a trigger tag was gone
before its window began. A tag that fired nothing lets the row go. *(Amended 2026-12-11; held from
the gesture rather than from the send since the same day: a tag put on after the trigger tag, still
unsent as the trigger tag's answer took the row off, left the row unheld.)* **Only
the queue's own work comes back**: once a row has left, its window closed and the row let go, the
queue forgets it, so an item routed again later — from the feed, from its own page — is not drawn
on the queue in its new window. A row still selected when its window closes is not let go, and a
route made on it then keeps it as the first did.

#### The process surface

*Amended 2026-11-13 ([ADR 72](../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)): the
process surface is **the route page**, reached from the quick route's More options. **Below 900px
its steps come one at a time** — where (templates, then destinations), how where the destination
offers a choice of output, the place where a template does not fix it, then the check (the tags
and the preview, under the band **body**, since it can be edited *(2026-11-23)*) — each under a band, with a bar docked at the foot: **Back**, and **Next**, or
**Route** at the check, dashed with the reason above it until there is something to send. Picking
where moves on by itself. **At 900px and wider it is one surface**: the item, whole, on the left
with **Discard** and **Done** at its head, and every step at once on the right under its own
heading, a step that waits on an earlier one saying so in a line ("Pick a template or a destination
first."), and Route at the foot of the steps. What the steps do is unchanged below.

*Amended 2026-11-16.* **The header** says which step of how many on a phone (`where  1 of 4`), the
words of the item under it. A template's questions are steps of their own (`question  2 of 3`),
whose answers move on as they are tapped on a phone and are radio rows when wide; a typed answer
has **Next**, and Next is otherwise only on how and place. **A picked template or destination folds
to one row** with its icon, where it files, and **Change**. **How** holds the output (everything
or attachments only), the action where the kind offers a choice, and every short choice of shape
as a segmented row, the default drawn as picked. **Place** holds the line or the fields, and the
folder mode as radio rows only where the place is a new note in a folder. *(2026-11-18)* The line's
tree is ruled rows, a folder or a note icon beside each name, the one walked to filled, a note to
be made marked `+`, and the note appended to saying `append here`.

**The check** lists the decision's facts in the one vocabulary — destination, template, action,
the place, shape, if missing — each opening the step that set it, or scrolling to it when wide. A
place a template fixed says `set by Todo; change it for this route`, and changing it carries the
route on by hand. Under the facts, the item's own tags, said to be the item's, and **as it will be
written**: the preview, with **Edit** under it for the words this route alone carries.

**After routing** the steps give way to **the routed state**, titled `routed`: the facts, a state
row saying where the route stands (in its window with the seconds to cancel, sending, waiting for
the destination, delivered, or rejected in the destination's words), and **and then**: Route it
somewhere else too, Save this as a template (for a route made by hand), Open the item. The bar is
**Cancel** while the window is open, and **Next item**. The steps are not entries in history, so
back after routing leaves for where the route began. *(Amended 2026-11-18, after the review.)*
**× does the same**: it goes back to where the route began rather than pushing the queue, and
Next item replaces the routed page in history; opened at its address, × replaces it with the
queue. Nothing comes back selected. *(Amended 2026-11-24.)* `[` and `]` are entries of their own,
as Previous and Next on the item are, and × goes back past every one of them to where the route
began, not to the item stepped from.


*Redrawn 2026-09-14 ([ADR 46](../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md)).
What was here — the composer as a modal over the register, its chrome, its two columns and its
measure — is superseded; the rules that outlived the modal are folded in below.*

**Processing has two tiers.** The quick tier is on the row ([Actions](#actions)): `manual`,
`discard`, and a template by its tag, none of which needs a destination argument. The deep tier is
a **surface**, `/items/{id}/process`, reached from the row's `process`, from a swipe left on a
row, from the feed's `process`, and from the item's own surface. It is a page, not a modal: the
capture at a fixed head, the decision in a scrolling middle, `route` in a fixed foot.

**Three regions, in two columns from 64rem up and stacked below.** At a desk the head fills the
left column top to bottom with a rule to its right; the middle and the foot stack in the right
column. Below `wide` the head sits above the middle with a rule under it, capped at forty percent
of the height and scrolling within itself. Only the middle ever scrolls; the head and the foot are
always visible.

**The head is the capture, read-only until `edit`.** The stamp on one line with
`edit` at the right *(amended 2026-10-08; the tags stood beside the stamp, and said again what the
composer's `tags` section draws)*; **under them, where the item has gone already** *(2026-09-27)* — one line,
`→ **Obsidian vault** …/2026-09-13.md, **manual**`, the records as a row's routing line names them, cut
with `…` where the line runs out and whole in its `title`. It is a fact about the capture rather
than the decision, and it is drawn where the decision's scrolling cannot take it out of view, so a
second route is made knowing the first. It is read again after every route, and when a record on
it lands. **The route just made here offers `undo` beside the line** *(2026-11-01)* while its
window is open, and whatever the status line's route in flight offers after it — nothing while the
delivery is attempted, `cancel` once the pool is retrying it *(2026-11-03)* — until it lands; then
the line reads where it went. Under that, the words, at the prose measure, with the
capture's attachments above them as [Content](#content) draws them. Under the words, while not editing, a block per link they name *(2026-09-24;
[Content](#content))*. `edit`, `e`, or on a phone a double tap on the words opens editing: the words become a
ruled box with the caret in it, `restore` puts them back and a bold `done` closes the
box, `edit` being hidden meanwhile. **The edited words are this delivery's alone** — the record's
`content` exactly as the modal's rewrite was ([ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md)):
the item is never changed, words nobody changed carry nothing, and wanting the fix everywhere is
wanting the row's `edit`.

**The middle is ruled sections**, each a label column and a content column, the label in bold
capitals; below `wide` the label stacks over the content. In order: `destination`, `output`
where it is drawn, `place`, `tags`, `preview`. **`place` and `preview` are drawn collapsed** — the label alone, opened by a
press or when the flow reaches them — except where they already hold something: a preview that has
answered draws open. **`tags` is always open** *(amended 2026-09-27; it was collapsed on an item
with no tags, which hid the `+` behind the label)*: the chooser's `+` is what the section holds.

**`destination` is one field that narrows three bands** drawn under it as it is typed, each with
its own label and a rule between them: `templates` (name left, no pattern beside it — a decision
already made is not read as a pattern here *(amended 2026-09-15; the pattern used to sit to the
right)*), `destinations` (name left), and `otherwise` — `manual` with `processed by hand` beside it, and
`discard` in the alarm. **A disabled destination is not in the band** *(2026-09-27)*: disabling one
is saying it is not somewhere to route to, and it is not about the item, so leaving it out does not
make the list change shape by what happened to the item. The three narrow together by the one matching rule every line uses;
the one entry the line has narrowed to is drawn bold and `⏎` or `⇥` takes it, an ambiguous line
taking nothing. Typing is an accelerator: the bands are the way in for a pointer and for somebody
who does not know the names. **Taken, the destination leaves the line** and the section reads the
name in bold with what it has been routed to before beside it — **`14 routed`** `last today`, read off
the places the pool remembers for it — and `change` at the right, which gives the bands back. So
does backspacing past the head of an empty place line. A destination is described only once it is
taken. *(Amended 2026-12-09: the reason given was that describing is I/O that may hang. It is not:
`describe()` answers from a declared shape and never leaves the daemon, as `core.md` and ADR 30
have it.)*

**`manual` and `discard` in the `otherwise` band act at once**, as they do on the row: no note, no
second step, the status line saying `marked manual` or `discarded` with `undo`, and the surface moving
on. `manual` is drawn unavailable while the pool is out of reach or where the item is already
marked, `discard` where it is already discarded — each saying why and staying in its band, since a
list that changes shape according to what has happened to the item is one a person cannot learn.

**Routing templates are the first band.** A template is a decision somebody already made, and
offering it first puts the shortest route to a finished decision first. **Taking one draws what it
resolved to and leaves it editable**: the template's name where the destination's would be, and
the expanded place — `research/2026-09-07.md`, not `research/{{captured_at}}.md` — asked of the
pool, which owns the expander
([ADR 35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
**A taken template draws its place read-only** *(amended 2026-09-15)*: one line holding the
expanded place — as a record's row reads it, whatever the destination's kind — with `edit` at
its right, rather than the form itself; the capability choice, the line and the fields are
all behind it. A template is a decision already made, and opening the form is asking to
correct it. `edit` draws the same form a destination chosen directly gets, holding the resolved
values. The tags and preview sections are untouched by this: they are asked of every decision.
**A template is where a decision starts, not a form that refuses to be corrected**: what commits
is the decision it became — the template where nothing was touched, the destination and arguments
where something was. Which of the two went is read off whether anything changed. **A template
applied here carries its trigger tag onto the item**, after the route, so an item filed by a
template carries the same classification whichever way the template was reached; a decision the
person corrected is their own and takes no tag; cancelled, the tag comes back off. **An undo takes
the tag back first** *(2026-11-03)*: one the client has not sent leaves the outbox unsent, and one
already on its way is let land before the route is called off, since a tag reaching the pool after
the record is gone would find nothing to absorb it and file the item again. **A template
that cannot apply is drawn with its reason and not removed** — stranded, its destination disabled
(`its destination is disabled`), its capability no longer declared. A template is the person's own
decision, and hiding it because of a setting elsewhere is the worse surprise. Never a pattern: expansion is statically total.

**A taken template that asks for something draws those fields open** *(2026-10-19,
[ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*, under the
read-only place, each under its label with the control its field draws anywhere else here — the
note's headings to pick from, a fixed set to choose among, a line to type — and holding the default
it resolved with. The first takes the caret, being the one thing left to decide. `route` waits until
each holds a value, and commits as the template with them: changing what it asks is applying it,
and only correcting what it fixed makes the decision the person's own. The place line leaves the
asked fields out.

**The surface's own tags section offers no trigger tag** *(amended 2026-10-29; it used to file the
item when one was taken, and, when its template asked for something, to take the template in `place`
instead)*. A trigger tag is a way to route, and this surface already has one beside it: `where`
offers the templates. The section's offer leaves out every tag a template declares, whether or not
anything has carried it, and a trigger tag typed in **takes its template** in `where`, as choosing
it there would: nothing is tagged and nothing routes until the decision is committed. A tag under
`route/` that no template declares is ordinary and offered. Which tags a template declares is read
from the templates the shell holds, so one made elsewhere and not yet loaded is taken as ordinary
and fires. A trigger tag the item carries is drawn as it is everywhere, inert while its record
stands. The row's chooser and the capture box offer trigger tags still.

**`preview` is asked for as soon as the destination and its required arguments are settled**, and
again whenever they or the words change, once the typing has settled. It is a ruled block holding
the first five lines of what the destination would write, `more ▾` at its foot expanding to all of
it; while the next answer is in flight the last one stays up, and one that resolves after the
decision moved on is dropped. **The capture's picture stands above what would be written** *(2026-10-01)*, as a
delivered record's block draws it, and a preview whose words are blank draws the picture and the
destination's note alone — an are.na block that is the picture writes no words about it. A
destination that offers no preview draws the block with `no preview
for this destination`; one that cannot be reached, `out of reach` — neither in the alarm, neither
being a failure of the decision. The label is `preview`, and nothing says who writes.
**The block is five lines tall before it holds anything** *(2026-09-25)*: the section opens when the
preview is asked for, with the asking mark on the first of those lines, so the answer landing
moves nothing under it. While a later answer is awaited over one that is up, the mark stands at
the end of the head line instead. **A preview is awaited from the keystroke, not from the
request** *(2026-09-27)*: the settling wait is a wait on the preview too, and what is up meanwhile
answers a decision that no longer stands. So the mark starts when the decision changes, is drawn
after the mark's own 250ms like any other wait, and goes when the answer for the decision as it
stands lands.

**The block's own head names the destination and the full place, bold** *(amended 2026-09-15)* —
`Obsidian vault / research/2026-09-13.md`, above the content and ruled under it: the preview says
what would be written, and the head line says where, so the two facts a person wants out of this
block sit together rather than one of them living only in the `place` section above.

**The foot** holds `← previous` and `next →` on the left, which walk the queue in its current
order without deciding anything, and a bold inverted `route` on the right, enabled exactly when
there is a destination and a capability to send. **While a route is asked, `route` carries the
asking mark** in its label's place, still inverted, and nothing is drawn under the sections: the
line there is a failure's alone *(2026-09-25; it said `routing…`, which appeared and went and moved
the foot twice)*. **While the chosen destination describes itself**, and while a template resolves,
the `place` section holds the asking mark on its first line, naming the destination once it is
slow to answer — the description being the call that can hang.

**After manual, discard or a template tag the surface advances to the next unprocessed item** in
the queue's order, and returns to the queue when there is none. **The next item fades up** into
the surface *(2026-09-25)*, as it does on `← previous` and `next →`, which walk the surface in
place rather than navigating away from it; the one decided goes at once, so the advance costs no wait on top of
itself and two items are never on the surface together. That is what a queue worked from
one end is; single-capture mode is not a separate feature. The queue is read a page at a time, so
where the item was the last row held the next page is read before the queue is declared empty,
and an item that was never on the queue — reached from the feed — goes on from its top. **A route
does not advance** *(amended 2026-09-15; it did, and an item bound for two places lost its surface
under the first)*: the decision is cleared and the surface stays, so a second destination is one
more decision away, and `next →` is what moves on. The status line says what happened as it always did,
with the way to the capture it was about. **`esc` returns to the queue with the item still
selected** — `?selected=<id>` on the queue's address, read once on arrival and taken off again —
and a processed item comes back held on the queue until the selection leaves it
([the row](#the-row)), where the queue's order puts it. From a field, the first `esc` leaves the field.

**The keyboard on the surface**: `e` edit, `esc` back, `⌘/ctrl+⏎` route, `[` and `]` previous and
next. Only `⌘/ctrl+⏎` fires while a field has the caret, the decision being finished there and
reaching for the mouse to send it being the gesture this surface exists to spare. `esc` in a field
leaves the field, and the next one leaves the surface. **The place line is the exception** *(added
2026-10-29)*: `esc` there steps back one segment — the half-typed name if there is one, the last
folder taken otherwise, so `seeded/new` becomes `seeded/` and then empty — and only on an empty line
is it the field's own, as it is while a composition is under way. **Leaving the surface asks first
where something was entered** since it opened or last routed: a destination or template chosen, or
the words rewritten, and with them any argument, since a destination chosen is already a decision
begun. It asks *Leave without routing?* in the one dialog every question is asked in *(2026-11-23;
since 2026-11-24 in those words, since it may have begun from the feed or an item)*:
**Leave**, in the alarm, goes and drops what was entered; **Stay**, `esc` or a press outside
returns with everything as it was. Nothing entered leaves at once.
Tags are not part of it, being applied to the pool when taken.

**The surface opens with the pool out of reach.** A surface that refused to would be a queue that
cannot be drained offline, and discarding is precisely the gesture that survived, replaying from
the outbox. So every destination and `manual` are drawn unavailable with the reason, and `discard`
is live. Routing and marking processed still reach the pool or do not happen
([client.md](client.md#the-outbox)); what changed is where the shell says so.

#### The place is one line you type

**For a place field marked as a path, the place is one monospace line** (amended 2026-10-02 from
*a destination whose kind holds a filesystem*; added
2026-09-02, replacing the browser described here on 2026-08-31 — that control is what every other
kind still draws). Typing filters the entries at the deepest settled scope, `/` descends, `⇥`
completes the segment under the caret as far as the matches agree — and **does nothing where there
is nothing to complete** *(added 2026-09-04)*, rather than handing focus to whatever is next: the
line is what the surface is for, and leaving it is `⇧⇥` or the pointer — `⌫` at the end of a line
that ends in one pops the whole segment rather than one character of it *(and for the pointer, since
2026-11-23: the folders the line runs through are named above it, the destination first, each a
press back up to that level, and a × at the line's end empties it; **on a phone a tap on a folder,
a level or the × leaves the caret where it was** *(2026-11-25)*, so going down a tree by taps never
raises the keyboard over it, while the keys and a wide window keep the caret in the line)*, and `↑↓` move through
everything the tree drew — every row the pointer could take, in the order it is drawn, the first
press landing on the first or last row of the level the caret is in; where that level drew
nothing, on the empty folder just taken, or else on the nearest row above that is not on the line —
never on a folder the line runs through, which taking would drop what was typed past it, while a
sibling of one is a change of folder the walk shows plainly *(amended 2026-10-29; it landed at the
top of the whole tree, above the folder just taken)* — while `⏎` takes the row walked to and, left
alone, completes the way `⇥` does; `⇧⏎` is `⏎`. **`⏎` never routes from the line** *(amended
2026-10-16; left alone it routed, so a reflex `⏎` on `proj` made a file named `proj` at the root)*:
`⌘/ctrl+⏎` is the surface's route, and the line leaves that press to it. **The line is the value**: there is no second input beside it holding the same string, which
is what the browser-and-input pair did and neither half could see the other. **The tree takes the
room it needs** *(amended 2026-10-16; it kept a floor of several rows, so a shallow tree left a gap
above everything under it)*. **Going to a folder nobody has answered for yet drops what the tree
drew past it at once and holds the height it stood at** until the folder answers, then settles
into the answer *(2026-10-16; a sibling's contents were drawn as the new folder's while it was
asked)*. A folder answered for before is drawn from what it said then.

**The hierarchy is shown, not walked**: the levels along the typed path are drawn beneath the line,
each with its siblings, indented — so the context around a choice is there rather than replaced at
every step. **The trail the line names is bold all the way down** *(amended 2026-09-15)* — every
segment the typed path took, and the note or the folder still to be made at the end of it — **until
a keyboard walk starts**, when the row walked to is the only bold row and carries `aria-selected`
besides *(amended 2026-10-29; the two were drawn alike, so a walk that landed on the trail could
not be told from one that had not moved)*. **Taking one is going to it**, not adding its name to what is typed: an
entry carries its own path from the root, so a folder two levels up drills the line down to exactly
that folder and a note sets the line to the note. Anything else makes folders nobody meant. **Only the level
the caret is in is narrowed** by what is being typed — not the deepest that happened to answer,
which inside a folder that is not there yet is the folder above, and matching a half-typed note
against its contents empties the trail exactly while a folder is being made. `⇥` completes from
that same level and no other, so it can never finish a name into a folder that never offered it. One `candidates` call per level, debounced, every answer but the newest dropped. A
scope that answers nothing is a folder still being typed and not a failure of anything; only the
root's answer says whether the destination can be asked at all. A cut-short answer says so, since
a scope past the adapter's cap cannot be filtered into completeness client-side.

**What will happen is read off the line and drawn in the tree** *(amended 2026-10-16; it was said in
one word above the tree, `create` or `append`, with a button for a new note beside it, and neither
read as the action that would be taken)*. The folders that will be made are drawn in the accent as
`+ drafts/`, under the deepest one that is there, with the note itself under those. A note that is
there and will be added to keeps its own row as **the row the line names**, followed by
`[append]`. Where they will be, rather than named off to one side. Nothing is drawn where there is
nothing to read it off: a level that has not answered is no evidence either way, and nothing under
a folder that is not there can be looked up at all. **Nothing is drawn with a `+` where it is
already there** *(amended 2026-09-09; the note was drawn with one either way)*. A `+` says the
delivery will make this, so a row for the note under the note it is going into promises a second
file beside it, the opposite of what committing would do. It is **drawn and never stored**: what is
stored says *put this here*, and the adapter decides again at delivery, when the answer is true
([ADR 31](../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)). Because it is read
rather than chosen, **`do` is not a step here**: the capability is settled, and the line is what
changes it. **`⌘/ctrl+⇧⏎` writes a new name beside a taken one into the line** *(amended
2026-10-16; as `⇧⏎` it committed, storing `create`, the capability that refuses a taken name)* —
the name the adapter would give a second note there — and commits nothing, so the row reads `+`
and is routed as any line is. What is stored is then `create-or-append` under a name that was free
when it was drawn, so a note made under that name before the delivery is added to. A blank leaf is
not a gap: the name the note would get is shown before committing, derived by the same code the
adapter will run. A derived name is never appended to *(amended 2026-11-01,
[ADR 68](../adr/0068-a-derived-note-name-is-a-short-slug-and-is-never-appended-to.md))*: where it
is taken, the row reads `+` under the free name the adapter will give it.

**Places routed to before are consulted beside the line** *(amended 2026-09-04: they used to sit
under it)*, above what the destination merely offers, under their own label, with **how often each
was used and when, beneath the path rather than beside it** — the path is the thing being read and
it never truncates to leave room for a count. They come from the pool rather than from the browser, so
they are not per-browser, not invisible to the mirror, and not a second copy of what the routing
records already hold. The pool ranks them by **frecency** and the shell draws them as they come
*(2026-12-05; the shell ranked them, most used first)*. The first that continues the line is offered as a **greyed
continuation** after the caret, matched case-sensitively — the ghost is drawn as the text still to
come, so a match that only holds when case is ignored would draw a path over the one taking it
would write. The list beneath narrows by the one rule every line narrows by — a place is found by a
segment in the middle of it — since `↑↓` reaching a place there replaces the line outright. **`⇥` and `→` are different keys and stay different**: one completes a segment from what
the destination offered, the other takes the whole remembered continuation. A single key meaning either depending on invisible state is the failure mode being
avoided.

**A remembered place the listing does not hold is kept out of the ghost.** *Amended 2026-09-04*:
`gone` is no longer drawn anywhere — not beside the state word, and not where a date belongs in the
list, where it read as a fourth alarm for an ordinary condition. What the check is still for is the
half that was doing the work: the greyed continuation is the thing a person takes without reading,
so a place the vault no longer holds is never it, and stays in the list where `↑↓` reaches it
deliberately. Dropping the check as well would let the ghost offer a vanished folder, which is what
it was added to stop.

**A destination that cannot be asked refuses nothing.** No tree, no drawn word — there is nothing
to infer and nothing that needs inferring — but the line is still typed and `route` is still live,
the record being made and the delivery deferred, which is what **`unreachable`** `best effort` says. A
kind that offers no listing at all draws the same plain line with its own word. Both are muted
lines rather than alarms, and both are distinct from an unreachable **pool**, which is a different
condition and one in which the surface opens with its destinations drawn unavailable
([above](#the-process-surface)). Where a place has been routed to before it still
completes against either, because the pool holds those and is reachable whenever a place line is
drawn at all — a destination that cannot be taken has no line under it.

**The surface says a word, never a sentence.** A field's own `description` is a sentence written
for a schema and is not drawn here; what a field means is its label and its control. The line
draws the place under the `place` label, and what sits beside it is a labelled row rather than a
section. The caret is on the surface from the moment it opens: the destination line has it, the
place line takes it when a destination is taken, and the destination line takes it back when the
place is released. *Amended 2026-09-14*: the places used before are no longer a list beside the
line — the count and the last time are said beside the destination's name — and the line's `↑↓`
walk the tree alone; the greyed continuation still completes from the best remembered place.

**A field beside the line is drawn only where the surface does not know a new note is being
made** *(2026-09-04)*. The line is drawn for exactly one capability and the only field beside it is
the heading an append would use, which is nothing to a note that does not exist yet — so it goes
where the forecast says `create`, and stays where the forecast says `append` **or says nothing at
all**. An absent forecast is not knowing, and not knowing keeps the field. This needs no schema
hint: a second such capability, with a field that applies either way, is what would make one
necessary, and that is the moment to add it.

**Which control a field draws follows the field's path mark** *(amended 2026-10-02,
[ADR 55](../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md); until then a lookup
keyed by destination kind name)*. A field marked `x-notemap-path`, in any role, is `/`-separated
and draws the typed line; a field marked with none draws the schema-driven browser. The line has to
know before the first answer arrives, and the mark is the kind saying so in its own schema, so a
third filesystem-like kind gets the tree by marking its fields and with no shell edit. **The
template form follows the same mark** *(amended 2026-10-16; it drew the schema-driven browser for
every field, which could not take a folder and filtered a folder's contents by the line's own
text)*, with no forecast and no greyed continuation — a pattern names no one note to read either
off. The caret starts in the form's name, and neither control takes it. The line
settles `create-or-append` where that capability's place field is marked. A field with no hierarchy in it draws no tree, and
keeps the schema-driven browser — but **that browser is a line too** *(amended 2026-09-08)*: one
field with what the destination offers under it, **narrowed to what is typed**, `⇥` completing,
`↑↓` walking and `⏎` taking the one walked to or, where the walk has not moved, settling what was
typed into the field — never committing *(amended 2026-10-16; it committed, which sent a heading
half-typed into `under`)*. `⌘/ctrl+⏎` settles it and routes. The same
gestures the typed line has, without the segments: there is one value rather than a path, so the
whole field is the filter. What it keeps that the line has no use for is **descent** — `back` to
the scope before, `use <label>` to take the scope stood in, `clear` at the top — since an entry may
be somewhere to look rather than something to hold, and this is the only control that can go there.

**A field whose answer depends on another waits for it** *(2026-10-14,
[ADR 62](../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md))*. A field
marking `x-notemap-candidates-given` asks with those fields as the form holds them, and asks
nothing while one of them is empty. Until then the browser is a line to type into. `under` is the
first: once the line names a note, it lists that note's headings, labelled with their `#`s, and
taking one fills the field with the heading's own words. Changing the note asks again, and what
the browser keeps between asks is keyed on what it was given, so one note's headings are never
drawn for another's. A destination that cannot answer leaves the field typed, as any browse does.
Such a field never takes the caret when it is drawn: the field it depends on comes first and is
where the caret belongs. ~~Its list is drawn only while it has the caret~~ *(amended 2026-10-16,
reversed 2026-11-23: an empty line under the place read as nothing to choose from)* **Its list is
drawn as soon as there is an answer**, the note's headings in view without a press. The line is a
field drawn as the place's is, with a placeholder (`Under a heading (optional)`, or the schema's own),
a × that clears what was typed, and **Back** and **Use …** as boxes beneath it while a level is
browsed into. The template form does the same.

**A shape is chosen beside the place** *(2026-10-14,
[ADR 61](../adr/0061-a-conversion-is-a-named-argument-a-kind-publishes.md))*. The markdown kinds'
`as` (`block`, `list-item`, `task`) is an enum and is chosen like one. `frontmatter` is offered
only while `as` is `block`, and a hidden field comes out as nothing when a later condition is
judged, so `trigger tags` is not offered through a frontmatter setting nobody can see.

**Matching is one rule, wherever a line narrows a list** *(amended 2026-09-13, and 2026-12-06)*.
Case is ignored, and a name is found by its head first, by anything whole in it second, and by its
letters in the order typed third, gaps between them allowed: what is typed at the start of a name
lists ahead of what falls in the middle of one, so completing a name still finds it at the top, a
channel is found by a word in its title, and `prid` finds `project-ideas`. Within each band the
list keeps the order it came in. The tag chooser, the filter's tags, the place line's segments, the
destination line and its bands narrow by the same rule, and so does the command line's capture box:
the rule lives in `@notemap/text`, so there is one thing to learn and one place it changes. Before
2026-09-13 it was the head alone, everywhere; before 2026-12-06 a name had to hold the line whole.

**`⇥` completes from the head matches alone.** A name that holds the line anywhere else has a head
the person never typed, so it cannot continue what they wrote; several head matches complete as
far as they agree, and a lone match of any kind completes outright, as does a lone head match among
others *(2026-12-06: matching by letters made a lone head match among others common)*. Committing a line resolves
the whole of a title. **The head of a title resolves only on a field marked
`x-notemap-offered-only`** *(amended 2026-10-29; it resolved everywhere, so `Note` in `under` filed
under `## Notes` when a new heading was meant)*: there the head of one that no other begins with
is the one meant, and anywhere else a line that is not the whole of a title is a value of its own.
Never a title that merely holds the line, since what was typed may be a slug for a channel the page
did not list.

Matching is over **both the label and the value**, and `⇥` completes to the **value**.
The two need not be the same string — an are.na channel is browsed by its title and filed under
its slug — so completing to the label would leave the field holding something that cannot be
delivered, and matching the label alone would empty the list the moment `⇥` resolved one to the
other. A person types the title they know and the field ends up holding the slug it will be sent
with, which is also what shows them what they picked.

**Pressed again, `⇥` walks what still matches** *(added 2026-09-09)*. Completion stops where the
answers stop agreeing, which for a list of channels is usually after a word or two — and a name that
shares its first letters with four others is the ordinary case rather than the awkward one. So the
second press takes the first answer still matching, the third the next, and the last wraps to the
first. The walk is against **what was typed**, held aside for as long as it lasts: the field is
where the walk puts its answers, so matching against the field would be matching against its own
last answer and find one thing. Typing again ends the walk and the field is the filter once more.
`↑↓` still walk the list drawn beneath, and neither key learns the other's job.

**A title resolves to the value it names**, at the two moments the line is done being typed:
committing from it, and leaving it. The whole of a title, or enough of one that a single answer is
still matching — the same reach `⇥` has, and safe here for the reason it is not safe on a keystroke,
there being no half-written word left to take out of somebody's mouth. Never on an ambiguous
title. Anything it does not recognise is **left exactly as written and still routes**: an answer is
one page of what a destination holds, so not being in it is not being wrong. A group channel, a
numeric are.na channel ID and a vault folder that does not exist yet are the same case, and the
surface refuses none of them.

**Which of a candidate's two names is taken is the surface's own** *(2026-09-08)*. Where a
destination answers a `durable` form beside the value, the surface takes the value and the
**template form takes the durable one** — a decision made now wants a name that reads, and one
that fires for months wants a name that cannot rot. Matching and completion consider every name an
entry has, so a title, a slug and an ID all find the same channel and the row still marks as taken
whichever form the field ended up holding.

**Every surface that draws a decision draws the name** *(2026-09-09)*. A template's line is where
one is chosen; a template list, a routing record and a row's routing line are where one is read
back, and those three ask no destination anything — they draw pool state, and are read while a
destination is asleep as often as not. So what any of them learns about a value is **remembered in
the browser**, keyed by destination, capability, field and value, and every one of them reads it.

It is a cache and never a record. Nothing in the pool carries it, it may be months out of date, and
losing it costs an ask. That is the trade taken on purpose: where a decision is being *authored* the
name is asked for now, because a form is where a mistake gets saved; where one is being *read back*
a stale title still says which channel, and an id says nothing at all. What fills it is, in order:
what is remembered, then one browse — a page names most of an account in a single request — then an
ask per value for whatever is left.

**A name the page did not carry is asked for** *(2026-09-09)*. Reading a value back off the
browse's own answer works exactly as far as that answer reaches, and it is one page — are.na's is
one on purpose. So where nothing on the page answers for what the field holds, the destination is
asked what that value is called, through `/named`. Only then: a channel the browse already listed
costs no request at all. What comes back with no name is left exactly as it stands, which is what a
place typed by hand looks like and is the same thing the surface did before anyone asked.

**A slug settles to the lasting form, wherever the channel is** *(2026-09-09)*. Typing a title or a
slug for a channel the page carries has always landed on the form the surface keeps. For one it does
not carry, that used to leave only the numeric id working — which is the one name of the three that
is not written down anywhere a person can reach. Settling now asks, so a slug pasted out of a
channel's URL becomes the id that survives a rename. What nothing answers for still stands exactly
as typed.

**A field that holds only what was offered is typed in names** *(2026-09-09)*. Where the schema
says `x-notemap-offered-only`, the line reads the entry's label and the field keeps the value
underneath it — the one case the two come apart, and it is the case where the value is an id
nobody picked and nobody can read. What is typed narrows the list as it always did, and settles the
same two moments a title does; anything no entry answers for is kept exactly as written, a numeric
ID typed by hand included. Everywhere else the line **is** the value, which is what makes a path a
path.

**What narrows the list is what was typed, never what is read** *(2026-09-09)*. The two are one
string most of the time and the difference only shows where they come apart: `⇥` walking writes an
answer into the field while the typed stem goes on filtering, and a line reading a name has had
nothing typed into it at all. Narrowing by what is read would leave the list holding the one thing
already held — and the keyboard would walk a list the eye cannot see, which is the one thing the
drawn list and the walked list being one list exists to prevent.

**A long answer is drawn as a handful**, eight of it, with the rest a press away and typing the way
through it. An account of two hundred channels is a wall of names nobody reads; the field above it
is the control, and the list is a sample of what is there rather than the whole of it. What the
walk reaches is what is drawn — a row the eye cannot see is nowhere to go. The destination having
held back more than it answered is its own limit and said separately.

**What a destination last answered is drawn while it answers again.** Kept for the life of the
page and never instead of asking, so a list is stale only for as long as the round trip it fills —
which is what the second visit to the surface spends staring at the asking mark otherwise. A browse that
fails with something held says so and keeps drawing it, the field being typed either way.

**A capability nothing can be chosen among is not a step** *(2026-09-08)*. Where a destination
declares exactly one, it is settled the moment the description lands and `do` is not drawn: a step
whose every path is the same step is one press spent saying yes. Two or more and it is asked, its
capabilities being its own and nothing here able to pick among them. This is the same reasoning the
typed line already settled `create-or-append` by, arrived at from the other side.

Both settle **only where nothing else has**. A template carries a capability and applies it in the
step the description lands in, so a template saved as `create` on a vault keeps `create` and draws
that capability's form rather than the line. Overwriting it made the commit read as a decision of
the person's own: the record did not name the template, and an `establish` template never learnt
its folder was there.

**Attachments only** *(2026-10-08,
[ADR 57](../adr/0057-a-capture-can-be-routed-as-its-attachments-alone.md))*. Where the chosen
destination settles a capability and also declares one that carries a capture's assets alone, and
the item has attachments, an **`output` section** is drawn between `destination` and `place`,
always open, holding two options: `everything`, taken by default, and `attachments only`. It comes
before the place because it decides what the place is. Two options rather than one: a lone option
that is not taken reads as plain text. Taking `attachments only` takes that capability, found by
its annotation and never by its name, and opens the place: the line gives way to the folder the
files go in, drawn as any field marked `folders` is and holding the folder the line had typed.
Taking `everything` gives back what was held before, the capability and its place, in the folder as
it now stands — a template's own capability, not the settled one — or the settled capability where
nothing was. The folder mode goes across both ways. **While it is taken, `edit` in the head is not
drawn** and `e` says why: the delivery carries no words for a rewrite to replace. A rewrite made
before, however `attachments only` was reached, is neither drawn nor sent, and comes back with
`everything`. The preview is drawn as it is for any destination,
the attachments around what would be written, which here is the paths the files would land at —
`library/paper-1.pdf` where `paper.pdf` already holds something else — with a note naming those
already there. A record of one reads the folder, `→ **Vault** library/`, and its block says
`placed`. A template carries the capability as it carries any, and taken, draws `attachments only`
taken. A kind that settles nothing offers the capability among the others under `do`, with no
`output` — and **not at all where the item has no attachments** *(added 2026-10-10)*, which is the
condition the section itself is drawn under: a capability that carries the attachments alone has
nothing to carry there, and delivery would reject it. Reached by the arena kind declaring one
([ADR 59](../adr/0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md)), which is
also what makes `do` a question on a board at all — one capability was never asked about. One
already taken stays offered, a template having taken it. **The template form draws the same
`output` row after `destination`** wherever the
destination declares such a capability, whatever item it will meet, and leaves that capability out
of `action`; while `attachments only` is taken, `action` is not drawn, there being nothing else it
could be, and `everything` gives back the action held before.

**The words a delivery carries sit above `would write`** *(added 2026-09-10,
[ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md))*. A `words` row in the right column,
directly above the preview, so what is being sent reads above what it becomes and rewriting and
previewing are one loop. It draws the capture, and `rewrite` opens those words for typing. A
`Labelled` rather than a `Group`: the right column is terse rows beside the decision, and the
decision is the line in the left one.

**`rewrite` is not `edit`, and the two words are the whole defence.** The row's `edit` rewrites the
capture in place, permanently, for the feed and every later route
([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)). `rewrite` is this delivery
and nothing else: the item still says what it said, and the routing record holds the words that
went. Two controls an aisle apart both called `edit` is how somebody permanently rewrites a capture
meaning to fix one delivery.

It is drawn only where a **real destination** is taken. `manual` and `discard` deliver nothing, so
there is nothing to rewrite.

**`restore` is the way back, and words nobody changed carry nothing.** Opening the field
is not a decision — a person who opens it, reads what is there and types nothing has rewritten
nothing, so a request whose words still say what the capture says carries no `content` at all. The
presence of content on a record is the claim that somebody rewrote it, and it is a claim this
surface only makes where it is true.

**The words survive a change of destination, where the arguments are cleared.** A place in one
vault means nothing in another; words are not about the destination at all, and clearing them would
make somebody re-type a typo fix for picking a different board. **Each route starts from the
capture**, though: a rewrite belongs to one delivery and is never sticky, and wanting the fix
everywhere is wanting `edit`. An empty rewrite is whatever the payload's own schema allows — a
capture carrying assets and no text is already legitimate, so no rule is invented here.

**A preview is asked for, never volunteered** (added 2026-09-04). `preview` sits beside `route` and
runs once the arguments are settled, because the conversion may reach the destination or a model —
the same reasoning that describes only the destination a person chose. What comes back says what it
is: **what this destination would write now**, not a promise about what will be written. The
delivery converts again when it runs
([ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)), and
where the two differ that is a fact about the destination rather than a fault.

*Superseded 2026-09-27 by [the process surface](#the-process-surface): the last preview stays up
while the next is awaited, with the asking mark beside its head, rather than being dropped. The
paragraph below is kept for its reasoning.* Changing any part of the decision **drops what was shown** rather than leaving it under the line: a
preview belongs to the arguments it was asked with, and a stale one reads as a promise about the new
ones. **The words are part of the decision** for this, so a keystroke in them clears the preview too
— a preview of words that have since changed is indistinguishable from a good one, which is the
exact failure ADR 33 names. A kind that offers no preview, and a destination that could not be
reached to give one, are muted lines saying so — the same idiom the typed line uses for a vault it
cannot list, and neither ever blocks `route`. A delivery the destination says it would refuse is
drawn as that, and where a kind can say so it is the case a preview is worth most in — the refusal
arriving before the decision rather than after it. **Not every kind can.** A refusal a delivery only
discovers by attempting the write is one its preview cannot forecast without a request the delivery
itself never makes; the webdav kind's conditional `PUT` is exactly that, so it shows the note and
the delivery that follows is what refuses. A preview is indicative about refusals as it is about
bytes.

The surface is still shaped for one thing it does not have: a slot above `destination` for a
decision that arrived **pre-filled with an attribution**, which is the one shape a routing rule, a
capture template and an enrichment suggestion all produce. It does not exist yet; the surface
leaves it somewhere to land.

### An item has an address

*Redrawn 2026-11-13 ([ADR 72](../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)).*
**Below 900px the item is full screen**: a tap on the selected row opens `/items/{id}`. **At 900px and wider
it takes the window beside the menu** *(amended 2026-11-18; it sat beside the list it is read in)*,
its bar at its foot. Coming back to the list, the row last opened is drawn in the hover grey
*(2026-11-26; an ink edge at its rail from 2026-11-25, which sat oddly in the register, and the box
grey before that, which read as a selection)*, so the reader finds their place; it is not selected
and draws no strip. Selecting or marking a row lets the mark go, the selection being the place
from then on.

*Amended 2026-11-18, after the review.* **The item is drawn as a view of its own**, not as a
selected row: no time column; a route in its window in its box; **where it went as a box of rows**,
each the destination, the end of its place and a chevron, opening the record's page; the words
whole and a step larger (`text-read`); then its tags, each with its ×, and + tag. Opened at its
address, it reads its list for Previous and Next. **Manual and Discard move on** to the next item
in its list (back to the list after the last), and that item's bar says `Manual: …` or
`Discarded: …` with Undo. Where to is settled before the decision is sent, since a discard takes
the item off its list at once. The bar says only what moved it there: a notice about any other
item is left to the status line and the bell. A routed or discarded item offers **Route** (again) alone; one state
box says Discarded with Undiscard, or Manual: processed by hand with Undo.

*Amended 2026-11-19, by the developer.* **The item reads as a row reads**: its words, then where
it went, then its tags, the top of it being only what was captured. **A route in its window is said
on its record's line** — a spinner in place of the route icon, the seconds left and **Cancel** —
which becomes the plain line once it lands; the window's box stands in only until the record has
been read.

**Its header** is back on a phone (close when wide, and `esc`), the day and the time, where it
stands in its list (`2/13`), and Previous and Next in the morph shape, also `[` and `]`. **The ⋯
menu** holds Edit, Copy (only where there is a clipboard and something to copy) and History; it
takes the focus as it opens, `↑` `↓` walk it, and `esc` or a press outside closes it rather than
the item. Back returns where the item was opened from; reached by a link, it goes to the item's
list. **Each step of Previous and Next is an entry in history** *(2026-11-24; a step replaced the
entry, so the system's back gesture left for the list)*, so the system's back walks back through
the items stepped through, and back or close goes back past all of them at once to where the walk
began. A decision moving on replaces its entry, as a step taken by the decision rather than by
the person.

**Its bar** is Discard, Manual and Route, docked at the foot of its pane at every width *(amended
2026-11-19; it was a toolbar at the head when wide)*. A routed item, sealed, offers **Route again**. What a press just did is said on
the ruled line over the bar, with Undo. **Discarded** is a grey state box with **Undiscard**, and
**Manual: processed by hand** a box of its own; the Undo of a manual mark is in its record.

**Editing** is Edit in the ⋯ menu, `e`, or on a phone a double tap on the words, or on the row
that opened the item ([The row](#the-row)) *(2026-12-06)*. **A phone never edits in the
row**: Edit on a row there opens the item editing. The field has a ruled edge and no handle to
drag *(2026-12-06; it was a box 88px tall, or a third of a phone's screen, that a drag on its corner
made taller, and nobody would)*: **when wide it is as tall as its words**, growing as they are
typed, so none of them hide behind a scroll of the field's own, and the page stays scrolled where
it was as it grows; **on a phone the page frames itself around it**, the head and the bar held
still and the field taking the room between, the tags under it and where the item went set aside
until the edit closes. The bar is the frame's foot rather than docked over it, so it gives back
the room it stops taking as it shortens over the keyboard; what is under the field scrolls
within the frame once it runs past it. The bar becomes **Attach,
Cancel and Save**. **Leaving with changes asks** `lose your
changes?` — Keep editing, Lose changes, Save — and that includes the system's back gesture, which
reaches the same guard through history. *(Save stays in the question: it was there before, and
dropping it would lose a way out; DECISIONS.md names only the first two.)*


**`/items/{id}` draws one item, `/items/{id}/process` is where it is processed, and
`/items/{id}/records/{recordId}` draws one of its routing records.** All three are surfaces
*(amended 2026-09-14: the decision was a modal until then)*: the first and last are things being
read, the middle one a decision being made, and each has an address a person can come back to.

**Triage is still the row, and nothing left it.** What an address adds is somewhere to read
deliberately. The register goes on drawing one line per record, because that is a summary and a
summary is what a row is for; what the line gains is the way into the record it summarises.

**On a row, a record reads as its destination and the place it landed** *(2026-09-04)* — the
pointer the destination handed back, or failing that the place the decision named. **A pointer is
the place only where it is a path** *(2026-10-01)*: the capability marks its path field
`x-notemap-path`, and where none is marked the pointer is a handle the destination minted — an
are.na block's id — so the place its decision named, read as the name it stands for, says more.
**A place is composed from the path's parts** *(2026-10-02,
[ADR 55](../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md))*: a folders field and
the leaf completing it join with `/`, so a pending `create` reads `…/a-rather-long-filename.md`;
with no leaf the folders end in `/` and are cut to their last folder, `…/2026/`, until the pointer
says what the file was called. A whole path is one field, and every field that is no part of the
path follows after `, `, as `append`'s heading does.
**Until the capability has been described the line names the destination alone**, and the place
joins it once the description is in, so the line never says a handle or a setting and takes it
back; the same holds for a record's place and a template's. A destination that could not be
described — a deleted one — has its pointer win, as before. **A setting is never part of
the place**: an argument the schema marks `x-notemap-inherits` is a destination setting taken for
one delivery, how a note is written rather than where, and `research.md, none` read as two places.
The description is asked once a session per destination and reaches nothing past the daemon. The capability
went with it, `create` being the adapter's vocabulary rather than a person's, and so did
`delivered`, which is what a record not saying otherwise already means. Those are the two words the
place needed. **A state is said only where it is not that**, after the place, since a record the pool has
recorded and not carried out claims no landing — as the turning mark *(2026-10-01; the word
`pending` before it)*. A decision made by hand reads
as `manual` with what the person wrote about it beside it, and carries the `undo` that cancels it.

**The way in is `open`** — last in the opened queue row's actions, and on every feed row, the feed
being read rather than worked. It is a link and not a button, so a new tab and a copied address
come with it. Making the row's body navigate was the rejected half: on the queue that click is
triage, and an address must not cost it.

**An item surface is not a register.** It offers no fold, remembers no order and holds no position
of its own — it is one entity rather than a list with an end to start from. The queue and the feed
remember theirs while they are drawn and stop while they are not, so leaving one to read an item
and coming back reads the same order at the same place.

**The actions are the row's**: process, manual, discard, copy, edit, and tagging, which is on
every row in this shell. A surface that could only be read would be the one place a tag cannot be
added. The overlap with the opened row is real and is being watched rather than resolved; nothing
that fits on a row has moved off it. One thing is the item's alone: **`history`**, where the row
has `open` — the log narrowed to this item, since a person who has opened an item and wants to
know what became of it has the register of records in front of them and the log's account one
press away. A discarded item offers `undiscard` *(2026-09-14; the word was `unarchive`, the only
place the archive said its own name)*.

**It says what it was drawn from, and it is the only surface that does.** Every other one says
nothing (above), because the chrome and the row already say it twice and a third sentence over
three cached rows reads as a queue nearly drained. Neither holds for one item: there is no count
to mislead, and nothing else on the surface is saying it. An item view is exactly where a person
looks to find out what happened, so it is the worst place to imply the pool has answered. The mark
is `from cache`, in the rail, in `pending`'s muted idiom rather than the inverted one — what this
client holds is not what became of the item.

**An item the pool does not have is said plainly, and is not a failure.** A link outlives the item
it names.

**Records are the pool's or they are nothing.** Nothing caches one, so a surface drawing records
says out of reach as out of reach, muted and offering nothing, while the item beside it goes on
drawing from whatever the client holds — one surface, two answers about freshness, which is what
the three conditions are for.

**The item is a register of what became of it** *(2026-09-14, after
[shell-redesign](../plans/shell-redesign.md) phase 5; until then the records were lines in the
rail and a record was a page of facts)*. The capture is the first row, **drawn as the queue's
selected row is** *(amended 2026-09-29; the actions sat in the body, unboxed)*: the box, its
actions as the foot, the tags where the reader's rows put them, and by day under a heading of its
own ([Rows by day](#rows-by-day)) — the same row, offering the item's own actions, `history` where
the row has `open`. It says no routing line, its records being the rows beneath it. **The box's
foot is the edge between the capture and its records** *(amended 2026-10-02; a rule of its own was
drawn across both columns under the foot, and the two read as one doubled line)*, and under it
**one row per routing record**: the record's own stamp and its
state in the rail, and the record itself in the body, folded to one line until it is opened
*(amended 2026-10-22; it was the whole block)*. The state is said on every
record row, `delivered` included: the rule that a state is said only where it is not that was a
rule for a summary line, and a row of its own is not a summary. The record's stamp is the way into
its own address, `/items/{id}/records/{recordId}`, which is the same register narrowed to that one
record; on it the stamp goes nowhere, the address bar already saying which. A record the item
does not have is said plainly there, and is not a failure. Records out of reach, or refused, are
said in the first record row's place, under the box; nothing about the records is said at all
where the item was never routed. **Above the box is the room a day heading would hold**
*(2026-10-02)*, in the rail as by day, so its top edge is not drawn against the bar's rule.

**A record is one line until it is opened** *(2026-10-22,
[collapsed-routing-records](../plans/collapsed-routing-records.md); until then every record was
drawn whole, and an item routed three times was three outputs deep)*. Folded, it is the block's
head without its frame: the destination's name, bold, then `/` and the place, cut where it runs
out of room, and at the right what was done. The place is text and never a link. `via <template>`,
a manual record's note, the attachments, what was sent and every press but one wait for the record
to be opened. The one is **`cancel` on a pending record**, which is the only urgent thing about a
record: a fired template is waiting out its window. Pressing the destination's name, or anywhere
else on the line, opens it into the block, and the name in the block's head folds it again; the record's height grows from the one into the other, and into what was sent as it lands, rather
than jumping. **Every record on the item
is drawn folded** and none is opened for the reader *(provisional: whether the newest, or a lone
one, should be is left until the folded register has been lived with)*. A record's own address
draws it open, and there it does not fold, being where a record is read, and stands still.

**A record reads as the file it became.** The block is a ruled frame whose head is the
destination's name, bold, then `/`, then the place inside it — the pointer the destination handed
back, or failing that the place the decision named, with a handle read as the name it stands for
where anything has learned one. **One rule runs between whichever sections the block draws**
*(amended 2026-09-15)*: the head's own and the foot's used to be drawn separately, and with nothing
between them — a manual record with no note — they touched and read as one thick rule; the block
draws one `divide-y` between its sections instead. The place is a link where the record carries a URL and text
everywhere else: the shell never guesses whether a string is one, and follows only `http` and
`https`. At the head's right, **what was done** in plain words — `created`, `appended`, `created or
appended` for the one that is both until the adapter reaches the vault
([ADR 31](../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)), `marked processed` —
and `via <template>` where a template applied it, by its name and never its id; a template since
deleted reads `via a template`. A capability this shell has never heard of is said by its name,
which is worse than a sentence and better than silence. Nothing says `routing record`, `where it
landed`, `what was sent`, `its tags did not go` or `the decision`, and no id is drawn anywhere.

**Under the head, what was written, exactly as it was sent.** The output is a fetch rather than
something the record carries, and opening the record is the asking *(amended 2026-10-22; looking
at it was, the read running on arrival)*: the read runs when the block is first drawn open,
once, and a read that fails says why and offers `read it`, never retrying on its own. What comes
back is drawn as it is — front matter, asterisks, image paths and all — in the one face,
pre-wrapped. *Not rendered (2026-09-14, after a first version that was)*: the file is the
destination's, and a path in it — `![](research/assets/whiteboard.jpg)` — resolves in the vault
and nowhere here, so rendering it drew a broken picture beside the real one. True to the output is
the honest reading; the capture itself is rendered where it is a capture, on the queue, the feed
and the item's own row. **The item's attachments are drawn above the words** as the preview of
what went with them; where the assets landed is not on the record and is not drawn. The destination's **note** about what it could not carry is on the record and is drawn beneath.
**At the bottom, what the delivery was given and how much it wrote** *(amended 2026-10-23; the
arguments were behind a press in the foot, and the size read `4.2 KB written` under the words)*,
one fact a line, the name in small capitals at the left: the arguments, named against the
capability's own schema where the destination has been described — `Directory` rather than
`directory` — and by their own keys until it has, with anything the record carries that the schema
does not name drawn all the same; then `size`, measured off the copy this read, since the record
keeps no size. A delivery whose words are its own and whose copy was never kept says nothing about
size, there being nothing written anywhere this can speak for. Where there is neither, nothing is
drawn. A
delivery that kept no copy says `nothing kept`, in two words, since that is ordinary; a delivery
that carried words of its own in place of the capture's
([ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md)) and kept nothing draws those words,
so what went is still on the page. A pending record's body is one line, `not yet delivered`.

**The foot holds the presses.** `open ↗` follows the record's URL where it carries one.
**`save as template`** *(2026-11-01, [features from the mobile
rethink](../plans/features-from-the-mobile-rethink.md))* sits beside it on a record made by hand to a
destination the shell still holds, and not withdrawn. It opens Templates with the form prefilled
from the record (below). On the right, on a pending record, what its route in flight offers, as the
row's line does *(amended 2026-11-03)*: `undo` inside the window, `cancel` in alarm once the pool is
retrying it, nothing between — a reservation whose delivery has not landed is the person's to take
back — and `undo` on a decision made by hand, which is the same call; both say so in the status line and the surface reads
its records again. A foot with nothing in it is not drawn. *Retired 2026-10-22*: `item` in the
foot, in the log alone — the log's line leads with the capture's words, which are already the way
to it.

**A delivered record offers `withdraw`** *(2026-10-26,
[withdraw-a-routing-record](../plans/withdraw-a-routing-record.md),
[ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md))*, in the open block's foot, on the
item, at the record's own address and in the log. It is for a delivery the person has removed from
the destination, and it asks first. Pressing it asks the destination whether what the record points
at is still there and says what came back, **never more than whether**: `The file a-thought.md is
still there. Withdraw anyway?`, `3 of 5 blocks are still there. Withdraw anyway?`, `The bookmark is still there. Withdraw anyway?`,
`The file a-thought.md is not there any more. Withdraw?`, and a plain `Withdraw?` wherever the destination
could not say. A file still there may have been emptied or rewritten since, so the question never
says the note is. Beside it, `withdraw` in alarm and `keep`; the confirming `withdraw` may be pressed
before the answer comes, which holds its line meanwhile.

**A withdrawn record is drawn struck through where it is drawn at all.** The destination's name is
drawn `line-through`, the head says `withdrawn` beside what was done, the folded line says
`withdrawn` where it said what was done, and the rail's state word is `withdrawn`. Nothing else
about it changes: what was sent is still read on opening. The item reads as unrouted everywhere a
row is drawn, and is back in the queue, editable in place.

**The item view leaves out a record read withdrawn.** One withdrawn while the view is open stays,
struck through, until the person leaves or reloads; read again later it is not drawn, so an item
whose every record was withdrawn reads its records no more than one never routed. The log and the
record's own address still draw it, being where the history is looked for.

**`reinstate` is offered only where the withdrawal was made**, in that block's foot, until the person
leaves the view or starts an edit of the item. Core allows a reinstate at any time until the item is
edited; the shell offers it as an undo for a press it just made, not as a second decision. A record
read withdrawn — in the log, at its own address, or withdrawn on another device while the item is
open — offers neither `withdraw` nor `reinstate`.
A withdrawal or reinstate made on another device is said in the status line, `routing withdrawn`
with the trigger tag it took back, or `routing reinstated`.

**Marking processed is routing whose destination is the person**, and reads as one: the head says
`by hand` and `marked processed`, the note the person wrote is the body, and nothing at all is
drawn where there is none.

### Actions

*Amended 2026-11-16, and 2026-11-26.* **A click or a tap on a row selects it**, and **one on
the selected row opens its item**; ctrl or cmd and shift select, and the row's time selects it in
place. When wide the selection is where the keys reach; on a phone it is where the row's `+` is, so
a tag goes on without opening the item and coming back. *(From 2026-11-16 a click opened the item
as a tap does, and `m` on a row meant opening it first; on a phone a tap opened the item at once
until later on 2026-11-26.)* The
selected row's foot is beige boxes with icons in the shell's words — **Route**, **Done**,
**Discard** (or **Undiscard**) on the left; **Edit**, **Copy**, **Open** or **History** on the
right — each naming its key in its title. The rest of this section holds under those words.
**A sealed item is edited as a revision** on its own page and in the feed, never on the queue: the
bar's line says `Sealed: saving makes a revision, and what was routed stays as it was.`, and the
pool makes the revision a capture of its own. A discarded item is undiscarded first.

*Redrawn 2026-09-14.* A selected row's actions are the foot of the box it is drawn as, in two
groups, and are not six of a kind.

**The quick tier is on the left**: every decision that needs no destination. `process`, bold, is
the door to the one that does. `manual` calls the pool at once, with no note — the note is
offered on the process surface, not here — and the status line says `marked manual` with `undo`, which
cancels the record the mark made. `discard` calls the pool at once too, and the status line says
`discarded` with `undo`, which unarchives. **Neither notice is an alarm, and neither stands**
*(amended 2026-09-24)*: both linger as a confirmation that offers something does
([below](#the-status-line)), held while somebody is at them, since the way back is
also on the row and on the item surface. Standing made a corner nobody could empty without
clicking. Both leave the row held in place as routing does, so the
decision can be looked at after it is made. `manual` is disabled while the pool is out of reach or
where the item is already marked, `discard` where the item is already discarded, each saying why
in its title and drawn in the one grey the shell admits for an inert control. `unarchive` sits in
this group on a discarded row: not processing — it puts the item back rather than sending it away.

**Working with the item is on the right**: `edit`, `copy`, `open`. None of them is a way out of the
queue, and putting them behind `process` would make the word mean *do something with this*, which
is not a decision anybody makes. `edit` is offered on an unprocessed item only, editing a processed
one being a revision, which the queue is not where to make. `open` goes to the item's own surface,
and is last, so the gesture that selects a row in place is never the one that leaves it.

**`copy` is the one action that has to say so.** It takes the capture's text, and everything else
here either changes the row or takes you somewhere — this puts nothing on the screen at all. So it
speaks in the status line, naming what it took rather than saying *copied* into the air. It uses
`navigator.clipboard` and nothing else, which needs a secure context: HTTPS, or `localhost`.
**Where that is missing the action is not drawn**: reached over plain HTTP at a LAN address — a
plausible way to reach a self-hosted daemon from a phone — the browser hands over no clipboard at
all, and a control that can only fail is worse than an absent one. **Nor is it drawn where there is
nothing to take**: a note captured with a picture and no prose says nothing, and copying it would
put an empty string on the clipboard and then claim in the status line to have taken something.

#### A command is what a key and a button both reach

*Added 2026-09-15.* Every deed above is a **command**: an id, the word a person reads, the deed
itself, and why it cannot be taken where it cannot. `Actions` draws the list; a **binding** names
one command's key; and both read the same definition, so a button and a key can never learn two
different answers about what a person may do.

**A surface publishes what it offers, and only while it is on screen.** A command closes over the
row that is selected, so there is no table of them anywhere — the queue and the feed publish a
register's four and the selected row's, the item's own surface publishes one item's, and the
process surface publishes its own five. A chord reaches the most deeply nested surface that
published one, so the same key means the nearest thing: `esc` deselects a row on the queue and
leaves the surface on process, and neither has to know about the other. Between two surfaces
neither of which is inside the other, the one drawn most recently has it — which is what a page
arriving over the one it replaces wants.

**A key is spelled the way it is pressed.** A printable character *is* the binding — `D`, `+`, `[`
— and shift is never named beside it; only a named key takes a prefix, as `mod+enter`, where `mod`
is ⌘ or ctrl depending on the keyboard. **A command with a refusal has no key**, the same refusal
that greys its button.

**An editable shape publishes its own way out.** A capture being edited publishes `close` on `esc`
and `save` on `mod+⏎` for as long as it is drawn — so the shape is what `esc` leaves, wherever it
was opened, and asking first where it holds changes. `save` fires from inside the field too
*(added 2026-09-18)*, the capture box's own chord, and `⏎` and `⇧⏎` stay new lines. While it is
drawn the item's own commands are its tags alone, its foot drawing no decision. Being drawn inside
that surface is what puts it first. Once it is left the next press is the surface's own:
deselecting on a register, and nothing at all on the item's own surface, where the page is the item
and there is nothing behind the shape to leave.

**A press while a dialog is open is the dialog's** *(2026-09-27)*: no chord reaches past it,
wherever the focus is, so its `esc` stays its own.

**Whatever has the press keeps it.** No chord fires while a field has the caret unless its command
says otherwise, and `esc` in a field leaves the field rather than reaching anything (the place line
steps back a segment first, [the place is one line you type](#the-place-is-one-line-you-type)) —
which is what makes the queue's keyboard reachable at all, the capture box taking the caret on
arrival, so `esc` is the way from writing to working. The same rule covers a control reached by tab:
a field that kept the press, or a button the browser is about to click, has answered for the press,
and a command taking it too would act twice on one of them.

**What a command could not do is said in the status line**, never under the row. A deed a key took may
have no row on screen to draw a failure beneath — which is already why discarding and marking
manual speak there, and is now why a failed `copy` and a failed `undiscard` do too.

**The bindings are not configurable yet, and they are not printed anywhere.** A page for changing
them, and a palette that lists every command a surface published, are both the same seam read a
second way — neither exists.

#### One way out of the queue

**`process` is the door to the deep tier, and the quick tier sits beside it.** It was three —
`route`, `done`, `archive` — presented as siblings a person chose between, when what a person has
is one question with several answers: *this item is finished with, and here is what became of it*.
The answers that need no destination — `manual`, `discard` — are taken on the row at once; the one
that does, routing, is the process surface's ([above](#the-process-surface)), which is where `process`
goes. *Amended 2026-09-14*: it opened a modal composer before that.

**`edit copy open` do not fold in.** None of them is a way out of the queue, and putting them
behind `process` would make the word mean *do something with this*, which is not a decision anybody
makes.

**`unarchive` stays a bare action beside the decisions**, on the discarded rows only the feed has.
Processing is what sends an item away; unarchiving brings it back, and a door that means both means
neither.

**An item may still be processed more than once.** An item both carried onward by hand and then
discarded is two visits — which is what it is, two decisions. The pool refuses neither
([http-v1.md](http-v1.md#marking-an-item-processed)).

### Marking rows for a batch

*Amended 2026-11-13 ([ADR 72](../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)).*
The shell says **selected** for marked ([CONTEXT.md](../../CONTEXT.md)). **On a phone, holding a row
selects it** and starts selecting, said once the first time — `Hold a row to select several.`, over
the skeleton too while the first page is read, so the rows do not land under it — and a tap then selects more; a tap that ends a hold is not a second press. **When wide**, a round
circle shows under a row's time on hover, and ctrl/cmd-click, shift-click, `space` and `J`/`K`
select as before. While selecting, every row shows a round check in its time column, ticked when
selected. *(Amended 2026-11-18.)* A selected row is tinted in the box grey; there is no gutter bar,
the keys' place while selecting being a ruled edge round the row. **Every row is at least
`--spacing-row` tall**, its time and its circle, so the circle showing on hover moves nothing.
Letting go of the last selected row ends selecting with nothing selected. **Every row keeps its
tag line's height when wide**, tags or none, so the + tag a hovered row offers moves nothing. **On
a phone a row with no tags draws no tag line** *(2026-11-24)*: nothing hovers there, and a tag is
added on the item's own page or in a batch's sheet, so the line would only ever be empty. **The view,
rows or index, is one choice** for the queue and the feed. *(Amended 2026-11-18, after the
review.)* **Holding a row selects at any width** for a finger or a pen, a tablet held
wide having no ctrl and no hover. A row's tints: under the pointer the lightest, opened or
selected for the keys the box grey, selected for a batch the strongest, with its tick and nothing
more *(2026-11-19: the ink edge went)*; the keys' place while selecting is an outline round the
whole row, drawn only while the keys are what is being used. **No strip** opens under
a selected row: its actions are the keys and the hovered Route. **A queue row under the pointer,
selected or not, offers Manual and Discard beside its Route** *(2026-11-25)*, the two as icons
named on hover, acting at once with `undo` as from the item; the column beside the words is held
wide enough for all of them, so a hover moves nothing. **A row under the pointer, on the queue
and on the feed, offers Copy** *(2026-11-30)*, an icon first among them, taking the item's words as
`c` does, where the browser has a clipboard and the item has words; the feed holds a column of
one box's width for it on every row, words or none, and offers it
only while the row is not being edited. **While rows are selected the
header is the selection's** — × and `n selected` with All, and when wide Discard, Tag and Route
beside them; on a phone those dock at the foot and the + stands aside. When wide, a row under
the pointer offers **+ tag**, so a tag is added without leaving the list. **The batch's bar** says `n selected` on its line, with All and Clear, and holds
**Discard** (or **Undiscard** where something selected is discarded), **Tag** and **Route**: docked
at the foot on a phone, in the list's head when wide. **Tag** opens a sheet with **a field at its head**, `# Add a tag`, drawn as the place field is,
the caret in it, under it the tags the rows carry, and the offer always beneath those *(2026-11-23,
replacing a sheet of toggles sent on Apply, 2026-11-16; the tags above the offer 2026-12-09)*. The
tags keep the order the sheet opened with, the most carried first, and a tag put on since goes at
the end; on a phone, with the keyboard up, they are one row that scrolls sideways, as the phone's
tag sheet has them. A press on a tag keeps the caret in the field, so the tags stay where they were
pressed; leaving the field moves nothing, but on a phone the keyboard going down lets the row wrap.
`esc` empties the field, and on an empty one closes the sheet. The offer keeps the order it opened in, and a tag taken off stays in it
to be put back: a tag typed or picked goes on every row at once, and its ×
takes it off every one, as a row's own tags do. A tag on only some of the rows is drawn dashed with
how many (`2/5`), and a press puts it on the rest. Trigger tags are left to **Route**. **Done**
closes the sheet. **Route** offers
only templates with a trigger tag: one that asks asks once, for every note; the batch is then
confirmed (`Route 3 notes?`, then `With Todo, list Next.` with the template's name in bold, and
what will not go as asked, with **Back** and **Route**, in the dialog every other question is asked
in *(2026-11-21)*), and counts down on one line with one Cancel,
which is one `POST /v1/routing/cancel` for the batch.


*Added 2026-10-30* ([plan](../plans/batch-processing.md)). On the queue and the feed, many rows
can be tagged, untagged, discarded or undiscarded at once. A template is applied the way it always
is, by its trigger tag.

**Marking is a mode, on for as long as anything is marked.**

- A click with `mod` held marks a row, or unmarks it.
- A click with `shift` held marks every row from the selected one, or from the cursor, to the row
  clicked, and selects no text on the way.
- **At most 500 rows are marked**, the most one batch takes. Past that nothing more is marked, and
  the head says so.
- `space` marks or unmarks the cursor's row. `J` and `K` walk the list as `j` and `k` do, and mark
  both the row they leave and the row they reach.
- Entering the mode with a row already selected marks that row as well. The person was already
  pointing at it.
- While the mode is on, a plain click, or `⏎`, marks or unmarks a row without letting go of the
  others.
- The mode ends when the last row is unmarked, on `esc`, and on `clear` in the list's head.
- `⌘space` is not bound: macOS keeps it for itself.

**In the mode there is no selected row, only a cursor.** `j`, `k` and the arrows move it, and it
is not part of the batch unless it is marked itself. What one row is given — `process`, `edit`,
`copy`, `open`, `manual`, the box and its foot — is neither drawn nor reached by a key, and a
double click opens nothing. When the mode ends, the cursor's row is the selected row.

**The gutter says what is marked.** Left of a marked row, or of a marked line on the index, is a
solid bar. Left of the cursor's row is an outlined one, and on a marked cursor row the solid bar is
outlined. A marked row's stamp is bold, and every other row's is not, even where the day's heading
makes every time bold out of the mode.

**A marked row's tags are every marked row's.** A tag added on one goes on every marked row that
lacks it. One taken off comes off every marked row that has it, and leaves the rest as they are. A
trigger tag asks what its template asks, once, and every row gets the same values. That is how a
batch is filed into one note, or under one heading. A marked row offers its `+` where the pointer
is over it, or where it is the cursor's, and `t` opens it there. While the mode is on, an unmarked
row's tags are drawn but are not controls.

**While the mode is on, the list's head holds the batch**, in place of the view, the filter and the
order:

- how many are marked;
- `discard`, where something marked is not discarded, and `undiscard`, where something is;
- `all`, which marks every row the surface holds, up to 500. That is what it has read, not what
  the pool holds;
- `clear`.

A row that leaves the surface, because a filter took it off or the queue let it go, is unmarked.

**Only what processes is asked first**: a discard, and a trigger tag. The dialog's focus starts on
`back`. It names the template and where its values put the notes: `route 4 notes with Todo,
heading Next?`, `discard 2 notes?`. Under the question it says what will not go as asked, counted
from the rows this shell holds:

- how many the template already filed, or that are already discarded, which are left as they are;
- how many are already processed, which a template files again.

`back` sends nothing and keeps the marks. Sending leaves the mode. An ordinary tag, an untag and an
undiscard are sent at once, since each is undone the way it was done.

**A batch is one operation**, so it waits in the outbox like any other while the pool is out of
reach ([client.md](client.md#the-outbox)), drawn on the rows as each row's own operation would
be.

**The status line says a batch once.** Its reservations count down as one line, `routing 4 notes
with Todo`, with one `cancel` that calls them all off in one request. The panel still lists each
item, with its own cancel. Once every item has settled, one notice counts the notes it changed,
and under that what came of the rest: `3 notes routed, Todo` with `1 refused`, or `1 note
untagged, abc` with `2 not tagged`. The notice is in the accent where anything failed or was
refused. Nothing is said item by item. **The notice opens the log read by that batch** *(added
2026-11-12, [plan](../plans/batch-in-the-log.md))*, where what it counts is named
([the log](#the-log)).

### Tagging

*Amended 2026-11-18, after the review.* **The chooser is drawn in the blocks register**: where a
tag can be changed each carries its × — no press to select it first — and elsewhere tags are
words. The offer is a ruled box of 44px rows; a trigger tag is the route icon and its name, with
its template's name muted at the right, and a typed name no offer holds says `new`. **When wide the offer
opens downward from the line. On a phone `+ tag` opens a sheet instead** *(2026-11-25)*: titled
`tags`, held to what the keyboard leaves of the view, it is the set as a field — the line on top
taking the caret, what is carried beneath it with each ×, the offer beneath that, as the sheet that
tags selected rows has it — and Done at its foot. **While the keyboard is up, what is carried is one
row that scrolls sideways**, a tag's height even with none, so the offer stands at the same height
however many tags there are. A tag taken is scrolled into view as it lands, along the row and
nothing else; a press on a tag keeps the caret in the line, so the keyboard stays up. With the
keyboard down the row wraps, and it is scrolled back to where it stood when the keyboard comes up.
*(2026-12-09. The carried tags stood under the offer before, where the keyboard covered them and
taking a tag showed nothing.)* A tag taken lands at once and the line empties for the next; Done,
×, `esc` or the veil put the sheet away. A press in the sheet is the sheet's,
never the row it was opened from. *(It opened downward at every width before, the line first
scrolled to the top of the view, which on a device took the line out of view under the keyboard;
anchored to the line's roomier side it opened over the words. Before 2026-11-24 it opened upward
always, over the words the tag was for. A sheet covers the words too, but says it does.)* **A trigger tag's question is the quick route's shape**: a
sheet across a phone's foot, a dialog when wide, its answers rows with a chevron. *(2026-11-24.)*
**The question has a field of its own** under what it asks, which takes the caret, since the tag
line it was typed into is behind the veil; `↑↓` walk the answers from it and `⏎` takes one. The
sheet slides back down to the foot as it closes, its veil fading, whether it was answered, closed,
or the veil pressed. **A sheet stands on the keyboard**: held to the part of the page that can be
seen, it rises with the keyboard and stays put while the browser pans the page under it.
*(2026-11-23; it was an underline across the row.)* **The line `+ tag` opens is a box of a tag's
size**, ruled in ink, where the `+ tag` stood.

Tagging is a **chooser over known names with free entry**, not a bare text field. It sits on the
row, because it replays from the outbox and is therefore the one processing gesture that survives
an unreachable pool. *Amended 2026-09-14*: the tags a row carries are on every row and taken off
from any of them, but the `+` that opens the chooser is **the selected row's alone** — one press
away, and not a mark on every line of a list meant to read as a timeline. Where this section says
*the collapsed row's chooser*, read *the selected row's*; where it says *the composer*, read *the
process surface*, whose `tags` section is the same chooser.

**A carried tag is marked `#`** *(added 2026-09-29)*: in one face at one size, beside prose, a
bare word did not read as a tag. The mark is drawn, not part of the name — a tag is still named,
filtered and read without it. A trigger tag keeps its small caps after the mark. A trigger tag is
already bold, so selecting one shows only its `×`.

The known names are the **tags in use**, read from `GET /v1/tags` whenever the pool comes into
reach with the door open — on start, on signing in, on coming back — and again whenever
classification drains ([client.md](client.md#the-outbox)), and filtered locally as the
person types. They are an offer and never a limit: a name that is on no list is written by typing
it, and the chooser stays useful once the pool goes out of reach, which is the whole reason tagging
sits on the collapsed row.

**The chooser is one control, wherever it is drawn** *(added 2026-09-11)*. What the item carries
is a row of pressed words, a trigger tag marked with the template it applies, each pressed to
select it — **bold**, holding its width so nothing beside it moves *(amended 2026-09-29; it was
ruled round from 2026-09-25, and drawn inverted, ink behind it, before that; before 2026-09-18 a
selected tag looked like every other)* — and taken off on the `×` that then appears beside it *(amended 2026-09-15; a single
press used to remove it outright)*. **The `×` takes no room of its own** *(2026-10-01; it used to
slide in after the word and push every tag after it along)*: every carried tag holds a little room
on both sides, selected or not, and selected, the word steps left into its own and the `×` fades
in across the two on its right. The tags read a little further apart for it. `esc`, opening the line, pressing another tag, or the row
losing its selection clears the selection without taking anything off. `+` opens a line **where
the `+` stood, one line tall, taking what is left of that line** *(2026-09-25; it was a fixed width
and a little taller, and wrapped under the tags)*. **The `+` holds the line's place**
*(2026-10-01)*: at least the room the line opens at, so where that room is not left on the row the
`+` is drawn on a row of its own before anything is opened, and opening the line moves nothing —
the line is drawn out across room already held, rather than widening into it and wrapping when it
is done. Beneath it is an **absolute panel** —
*amended 2026-09-15: it used to sit in the flow, which shifted whatever was below the row; an
absolute panel still extends the process surface's scrolling middle, so it stays reachable there
too* — holding the pool's offer: the first eight in the pool's order while the line is empty, the
whole list the line narrows to once it is typed into, minus what the item carries either way. The
order is **frecency**, the pool's and not the shell's *(2026-12-05; it was most used first)*.
**While the line is empty, the trigger tags are apart** *(2026-10-01; they were mixed in among the
rest by use)*: every one beneath the eight, ruled off from them, since a tag that files the item is
not read among the ones that say what it is. They come in the pool's order too, and a declared
trigger tag nothing carries yet comes last *(2026-12-05; it came first)*. Typed into, the rule
goes and each match takes its place by how it matched. The rule is not a row: the walk passes it as though it were not there. **Opened near the
end of a line, the panel is drawn back to end where the line does** *(added 2026-09-29; below
`wide` by day, the tags follow the capture across the body, and a panel hung from a `+` near its
end ran off the side of the screen)*. *Amended 2026-10-01*: the browser holds it there. It is
**anchored to the line**, so it follows the line as tags taken beside it push the line along or
onto a row of its own, rather than being measured once and left where the line used to be; and
where it would run off the side it ends where the line does. **Going away it stays put**, pinned
where it stood as it slides shut, whatever the line does meanwhile — and hung from the line's
place rather than the line itself, which is gone the moment it closes *(2026-10-01; pinned against
a line already gone, it jumped to the corner of the tags while it closed)*. Where a browser cannot anchor,
it hangs from the start of the tags' own row, which never moves under it.

**An open offer keeps the order it opened with** *(2026-12-05)*. The pool's tags are read again as
classification drains, and a list reordered under the pointer takes the row that moved there
rather than the row that was aimed at. While the line, the sheet or the filter panel is open, what
it offered stays where it was, a tag that arrives is added at the end, and one that has gone is
dropped. Closed and opened again, it takes the order as it stands. The Quick route, the batch route
and the route page's choice of template or destination keep theirs on the same terms, for as long
as the sheet or the item is open. **Settings lists templates and destinations by name**, since a
list a person manages stays where they left it.

**The first match is marked as soon as the line is typed into, and stays marked as it narrows**
*(amended 2026-09-15; the match `⏎` was about to take used to be unmarked, so `⏎` on a half-typed
name that matched one created a second, unrelated tag instead of taking the match — `qu` then `⏎`
made `qu` over `quote`)*. Nothing is marked while the line is empty: a reflex `⏎` after `+` puts
the line away rather than classifying the item with whatever is offered first. `⇥` completes what was
typed as far as the offer agrees, and once there is nothing left to complete walks the offer,
moving the mark; `↑↓` and the pointer walk it too, without moving the caret out of the line, and
the walk goes on from wherever the mark is — there is no dead press. `⏎` takes the marked row. A name no offer holds has a
row of its own, `+ <name>` — how a fresh tag is made — **after what begins with or holds the line
and ahead of what only holds its letters in order** *(amended 2026-12-06; it was the last row, and
once letters in order matched, `cat` then `⏎` took `chart`)*, so it is the first row, and the one
marked, exactly where nothing begins with or holds what was typed. An asked field's typed value is
placed the same way. `esc` or leaving the line puts it away and takes
nothing: a name half-typed is not a decision, and a panel row is taken without the line ever losing
focus. The composer's row reads the client's held copy of the item, which is where a tag taken
through the outbox lands first, so it draws taken at once and drops the account of taken-and-dropped
it used to keep beside the item it opened on.

**Tagging is offered in three places, and they are not redundant** (added 2026-09-02; the third,
the capture box, on 2026-09-18 — classifying while writing, which goes on the capture itself). The composer
offers the same chooser beside the place being routed to, because classifying and filing are one
thought and making the person close one surface to finish the other splits it. *Amended
2026-09-05*: the reason it cost nothing used to be that the composer only opened when the pool was
reachable, so its chooser existed exactly when routing did. The composer opens offline now
([above](#the-process-surface)), so the composer's chooser is an outbox gesture like the
row's, and drawn whatever the pool is doing — a person discarding an item offline may say what it
was on the way. The **collapsed row's chooser stays where it is** for the reason it was put there:
tagging is worth doing while scanning, without opening anything.

**A trigger tag that filed an item cannot be taken off** while what it filed still stands
([core.md](core.md#classification)) *(added 2026-09-07)*. **The chooser now draws it as
unremovable** *(amended 2026-09-15; the paragraph here used to say the opposite, for the reason
given below, which the pool closed)*: `RoutingSummary.templates` names, per item, the distinct
templates whose records still stand, so a carried tag whose template is among them is drawn a
`<span>` rather than a button — the trigger style, and a `title` saying the routing has to be
cancelled to take it off. It is read from what the item's own summary says, so it costs no ask per
tag. Pressing it does nothing; the way back is still cancelling the routing, which gives the tag
with it, and the refusal that used to explain this reaches the status line only where something is asked
of the pool anyway — cancelling a routing it has already refused, say.

The two drain apart. A tag taken in the composer is the same outbox operation the row makes, and
it lands whatever becomes of the route beside it — a route that fails leaves the tags applied,
which is the honest outcome: the person said what the item was, and that was true independently of
where it was going.

**A trigger tag is marked as one, everywhere a tag is offered** *(added 2026-09-07)*. Tagging is no
longer free of consequence: a tag a routing template declared **files the item** when it is applied
([core.md](core.md#classification)), and a chooser that drew it like any other name is how somebody
sends a note to a vault by pressing the wrong row. The mark **names the template** — `route/research
→ research` — rather than only saying there is one, because `route/` is a namespace and a namespace
is not a decision: a tag under it that no template claims does nothing, and marking it would be a
warning about nothing. It is drawn on the tags the composer's chooser carries, on the collapsed row's chooser, on the tags an
item already carries, and in the completion offered while typing. The mark is quiet, in muted ink
and never the accent: this is a fact about the tag, not something wrong.

**A declared trigger tag is offered before it has ever filed anything** *(added 2026-09-07)*. The
chooser completes from the tags **in use**, which is what the pool has seen on an item — and a
template set up this morning has never been applied, so its tag would be missing from the one list
that exists to save somebody typing it, on exactly the day nobody has typed it yet. So the tags a
template declares are offered beside those in use, marked as what they are. *Amended 2026-10-29*:
not in the composer's chooser, which offers none, though one typed in there is marked all the same.

**The mark is what the pool says, and it goes when the pool says so.** It is read from the templates
the client holds, so a chooser opened offline marks what it last knew — and a trigger tag declared
on another device since is drawn unmarked until the templates are read again. Drawing a tag as inert
that turns out to file something is the wrong direction to be wrong in, and the honest fix is
reading the list rather than guessing; nothing here pretends to know more than it read.

**A trigger tag whose template asks for something asks before it lands** *(2026-10-19,
[ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*. Taking it
does not put it on the item: the chooser's own line asks for each asked field in turn, named by its
label, with the default as the line's placeholder, and its panel is headed by the tag, the
template and the label, above the list rather than in it, the line described by it. What the panel
offers is the field's own: the values a fixed field allows, and nothing else; for a field the
destination can list, what it lists — a note's headings, asked with the note an earlier step gave,
else the template's own — and, typed into, the typed words as a `+` row of their own, so a heading
that is not there yet is taken knowingly; for any other field, nothing, the line being typed. Words
typed as a listed row reads or as its value are that row, not a `+` one. An entry that is only
somewhere to look further, a folder, is not offered, and **a place is typed**, since a list one
level deep is no way to walk it. Where the field the list depends on holds a pattern there is no
one note to ask about, and the line is typed. `⏎` takes the walked row, else what was typed, else the default on an empty
line; with no default an empty line stays and asks again. `esc` steps back a field, then back to
the tags; leaving the line takes nothing. **The tag lands with its values once the last is
given**, as one operation, which is the same whether it drains now or tomorrow. The destination is
asked to describe itself for at most two seconds first, and one that does not answer leaves every
field typed. **The question opens as the tag is taken**, naming the template and saying it is
asking until the description is in, its field already taking the caret: what is typed meanwhile is
the first answer, and `⏎`, `⇥` and `↑↓` do nothing until it asks. Put away meanwhile, it stays away. Opening the tag line asks
every destination a trigger tag would ask about to describe itself, so by the time one is taken the
answer is usually there. *(2026-12-09. Until then nothing showed for those two seconds, and the
tag read as dropped.)* **Below `wide` the panel is a sheet across the foot of the screen** while it asks.

**A trigger tag carried with values says them after it** — `route/todo` then `list Next`, label
then value, a value left out reading as the default it will take — wherever the tag has not yet
gone: in the capture box, and on a row whose edit holds it until the save. A tag already on an item
says nothing more: where it filed is on the routing line.

Describing a destination is I/O that can hang on an unmounted drive, so **only the chosen one is
ever described** — which is why a destination is settled before anything is asked of it, rather
than a flattened destination×capability list being offered up front. *(Amended 2026-12-09:
describing never leaves the daemon — it answers from a declared shape, and whether a destination is
really there is `probe`'s to ask (`core.md`, ADR 30) — so nothing hangs on it. The composer still
settles a destination first, and the tag line describes every destination a trigger tag would ask
about ahead of time.)*

### Reachable, pending, refused

Three conditions, and each of them is drawn as itself. *(Amended 2026-08-26: it used to paint two
of them the same colour.)*

- **Unreachable** is stated **once**, in the status line, as the word `offline` *(moved there from
  the bar 2026-09-30, a word since 2026-10-01)*. It is not repeated
  on every row, and no surface repeats it either: a read that never reached the pool draws no
  failure, and the only other place it is said at all is the foot of a surface with more to read,
  which is where a page would have been offered (below). Actions that need the daemon
  are visibly unavailable and read as unavailable, not as broken. Capture, tagging, editing and
  archiving stay live, because they replay from the outbox.
- **Pending** is quiet, and it is two marks answering two questions *(amended 2026-08-26)*. The
  status line's `N pending` *(2026-09-30; the bar's `N waiting` before it, and the glyph's `◐`
  between)* answers whether anything at all is outstanding, including for rows nobody is looking
  at, lists it in the panel, and says nothing while there is nothing. A row's own `pending` mark answers whether
  *this* row is, and sits in the metadata rail. **It is a mark, not a word** *(2026-10-01)*: a
  small ruled square with a filled quarter that steps round it at the asking mark's beat, labelled `pending` for a reader that cannot see it and still under
  `prefers-reduced-motion`. Movement says something is happening where a word sat still; it is
  one square and not three, so it is never mistaken for asking. A record the pool has not carried
  out draws the same mark on its routing line. It is muted, and deliberately not in the inverted idiom
  `routed`, `archived` and `revised` use: those say what became of the item in the pool, this says
  what this client has not sent, and an archived row that has not drained carries both without
  either shouting over the other. Pending is the ordinary state of a mutation and it heals itself,
  so neither mark is drawn in the shape a refusal is. **A row's mark waits as long as the asking
  mark does** *(2026-09-25)*: work that drains within 250ms — a capture made while the pool
  answers — is never marked, since the line it takes would come and go and move the row twice.
  The wait is the work's, not the row's: work that has already waited that long is marked at once
  whenever its row is drawn again, rather than growing the row a line on every visit.
- **Refused** is loud, because it is the only one of the three that waiting will not resolve. It is
  said once on the status line, in the accent, and kept in the panel; the client then lets go of
  it, nothing being left to retry — except a capture, which is held until somebody edits or deletes
  it, being the only copy of what was written ([below](#the-status-line)). It is not drawn in the same shape as
  pending work.

**Not known yet is said as nothing** *(added 2026-11-27)*. Until the pool has answered or failed
to, and the browser has not said it is offline, the shell says neither `online` nor `offline`. It
acts as though the pool answers, which is what finds out. The client
asks at start with a timeout of its own, so a network that swallows requests rather than refusing
them reads `offline` within seconds rather than at the request timeout.

**Asking is a fourth, and the quietest** *(added 2026-09-25)*. A request the shell has put to the
pool and holds no answer to — a read, a description, a preview, a route, a save — is drawn as
**three small squares stepping**, one filled at a time, in ink, with no fade; under
`prefers-reduced-motion` they stand hollow and still. It is never pending's mark, being about
nothing the outbox holds, and it is never a word: `loading` tells a reader nothing the squares do
not. **Nothing is drawn for the first 250ms**, since the cache answers first and most waits are
over before then, and the mark goes the moment the answer lands, never held to finish its step.
**It takes the place the answer will, from the start**: hidden until it is due, so appearing
moves nothing. On an action it stands in the label's place at the label's width, and the action
cannot be taken again until it is answered. A word joins it only when it says what the screen
does not: a wait on a **destination** that passes three seconds adds `vault is slow to answer`,
naming it, because the pool is fine and nothing else on screen says which of the things behind it
is keeping the reader waiting. Settings' `asking`, `asking now` and `checking`, sign-in's `signing
in`, and the pool settings' `reading…` all became the mark.

Where a region is waiting rather than an action, the mark stands on the first line its answer will
take: an item's routing records, under the capture's box, where the first
record will be; a link's block, inside its fixed frame, below the host; a browse or the typed
line's tree, where its first row will be. A browse or a tree already drawn is
not marked while it is asked again, being what the last answer said and exactly as useful.

**Where there is nothing at all to draw, a skeleton is drawn instead** *(2026-11-23, superseding
[No skeletons](#prior-decisions), 2026-09-25)*: grey bars in the shape of what will come, after the
mark's own 250ms, fading in and breathing while they wait, still under `prefers-reduced-motion`.
**A list read cold** — the queue, the feed or the log with no page held — draws a day band and six
rows in the register, or eight lines in the index, where `load more` would have been, and no `load
more`, there being nothing yet to have more of. **An item read cold** draws three lines of words
and two tags in the body column. **A record's line drawn before its place is known** — from the
summary while the records are read, or before the destination has said how its arguments read —
holds the place with a bar of its own width, so the place landing moves nothing. Where the cache
holds anything, it is drawn, and no skeleton is.

**A surface says nothing about what it is drawn from** *(amended 2026-08-26)*. It used to: while the
pool had not answered for the queue or the feed, the surface named itself in the register and said
that this was what the client holds. That entry is gone. Between the status line's `offline` and a
row's `pending` mark the condition is already stated twice, and a third sentence above the rows was
the loudest of the three about the quietest thing. What replaces it is the **foot**: a surface with
more to read says, where `load more` would be, that the pool is out of reach and that nothing more
can be fetched — muted, in the foot's own place, with no action offered. It is drawn from
reachability rather than from what the surface holds, because a surface drawn from the cache while
the pool answers is one whose read is about to land and it has nothing to say. A surface read to
the end says nothing either: there is no next page to be denied.

*Amended 2026-09-03*: one surface does say it — an item at its own address, which draws one thing
and has no count to mislead ([above](#an-item-has-an-address)).

A read the pool **refused** keeps the register entry, in the accent, being the one read failure that
will not resolve without a person; it does not go to the status line, whose refusals belong to the outbox — an
operation, with an id, that a person dismisses — and a failed read has neither. A read the pool
never answered still draws no failure at all.

### The status line

*Amended 2026-11-18, after the review.* **Offline says when the pool last answered**, on the line
(`Offline, last answered 12:17`) and at the menu's foot, which keeps one line the status line's
height; a destination's state read before says `as of` that time. **The notices** say only a time
and the words, with no empty column for work in flight; their Cancel and Undo are underlined
words, Open and Save as template capitalised as the line's are.

*(Rewritten 2026-11-13, [ADR 74](../adr/0074-the-status-line-is-at-the-foot-of-the-lists-while-something-is-true.md).
It was one ruled line fixed under every surface from 2026-09-30,
[ADR 54](../adr/0054-the-shell-speaks-from-a-status-line.md), which replaced the corner and the
bar's glyph.)* The shell says anything in its own voice from **one ruled line at the foot of the
queue, the feed and the log**, the surfaces with no docked bar, and **only while it has something to
say**. It fades in when something becomes true and out when nothing is. A page with a bar docked at
its foot — the item, capture, a route, settings — has no line, and says what happens there on the
page. When wide it runs under the list only, not under the menu. It is drawn at `text-small`,
ruled along its top, `paper` under it, and it clears the phone's home indicator. **One place, with
gradations** — a second place would be a reader learning where to look to learn nothing more. A
**notice** is work that has already happened, reported to somebody who did not ask: an item routed
and where it went, a delivery that failed, a delivery given up on. Beside the notices the line says
what is true of the shell rather than of any item: what is in flight, how much is waiting, and
whether the pool answers.

**The left is the newest thing happening or just said**, one of:

- **A route in its window**: the spinner, `Routing by **Todo**`, what it was given for what it
  asks, label then value (`, list Next`), the seconds left, and **Cancel**.
- **A route being attempted**, once its window has closed: `Sending to **Vault**`, with nothing to
  offer, since the pool refuses to call off a delivery it is attempting.
- **A route the pool will retry**: `Waiting for **Vault**`, with **Cancel**.
- **Otherwise the newest notice still live**, cut to fit rather than wrapped, and beside it whatever
  it offers: `Undo` for a discard or a manual mark just made, and on the landing of a route made by
  hand `save as template` *(2026-11-01)*.

**Cancel and Undo are underlined words, not buttons.** Cancel is for a route still in its window, or
one the pool is retrying; Undo is for a decision just made that makes no delivery
([CONTEXT.md](../../CONTEXT.md)). **Offline, nothing offers Cancel** — not the line, not the row,
not the notices — since cancelling needs the pool.

**The right is what is true, counted in words, in a fixed order**, each only while it is true:

- **`2 waiting`**, with the dot: the outbox operations this device has not sent, never a refusal.
  It counts work **only once it has waited a second** *(2026-10-01; as long as the asking mark
  does until 2026-12-11, which a send online could outlast)*: a tag drains within a moment, and a
  count that came and went would say nothing but move the line. Work restored from an earlier
  session has waited already. The drawer and the menu column count the same way.
- **`Offline`**, last, in ink with a cloud struck out, while the pool does not answer. Offline is
  not a failure.

**The queue's size left the line** *(2026-11-13; `14 in queue` was its third count)*: it is in the
drawer and the menu, beside `queue`. So did **`notices (n) ▴`**: the notices open from the
header's bell, which carries the red count, and from the line itself.

**A press on the line opens the notices**, and a press on them again — on the veil or the × —
closes them, as do `esc` and `n`. **The bell in the header** opens the same notices from the queue,
the feed and the log, and carries **a red count of what went wrong since they were last opened**,
and of the refused captures still held; opening them is the whole of acknowledging it, and what
goes wrong while they are open is seen as it arrives.

**Every notice goes on its own, and none is dismissed** *(2026-10-01)*. A success is a glance and
leaves after four seconds; one that offers something, and anything that went wrong, after ten.
Nothing has to be cleared, because nothing is lost by going: the notices read back every notice of
the session. **Nothing leaves while the pointer is over the line or focus is inside it**, so nothing
vanishes under somebody's hand; let go, everything lingers again from the start. A notice rises into
the line as it arrives.

**The notices** are a sheet on a phone and a panel at the right when wide
([the pieces](#visual-direction)), titled `notices`, read top down under bands:

- **on its way**: each route in flight, the spinner and its phrase, its seconds, what it was given,
  the capture, `open`, and Cancel as a box where it is offered.
- **waiting to send**: each operation this device has not sent, with its time and the dot.
- **refused**: the captures the pool refused and this device still holds (below).
- **this session**: this session's notices, newest first, each with its time and its words, the
  capture it was about, why, and `open`; `Clear` lets go of what has gone. A notice still live
  keeps its offer; one that has gone does not.

Opened before anything has been said, it says `No notices.` It holds the last hundred notices and is
the session's: a reload empties it, and the log is the durable account.

**The one popup** *(2026-11-13)*. A delivery turned down after its window has closed — a delivery
the destination rejected, or one given up on after its retries — gets **a red strip under the
header**, said once, with `Show` where it has somewhere to go, and gone after eight seconds or on
its ×. The row says it too, and the notices keep it. Nothing else interrupts: a retry is not over
and says nothing there.

**A notice is never wider than the screen allows**: the line cuts its message to fit, and the notices
wraps a path or an address with no break in it anywhere rather than pushing past its edge.

**A gesture speaks when its subject leaves the screen.** Routing, marking done and archiving take
the row away and therefore say where it went; tagging and editing leave it in front of you and say
nothing, because the row is its own evidence and a notice per tag is noise. A failure at a control
that is still on screen is said **at the control** — the composer keeps its modal open on a refusal,
a row keeps its own line — and the status line is for what has nowhere else to be said.

The rule is about the subject rather than the gesture, so **the same gesture is silent on the item
surface** *(2026-09-04)*: `/items/{id}` keeps what it is about, and the decision is drawn there in
the routing summary a moment later. What such a gesture does instead is **remember the record**, so
that the log — read on its own tempo, and holding the pool's own account of the same decision —
does not report it back minutes later as news.

**A routing says only what the record says.** A decision the pool recorded and delivered names
where it landed; one it recorded and has not carried out is a route in flight, and claims no
landing. The shell saying `routed` there would be inventing the one fact only the delivery can
establish. What it landed as is said later, when the pool writes it. *(Amended 2026-11-03: a
pending record read as `retrying`, when every one had been attempted and not gone; since
2026-11-01 most are waiting out their window, and `retrying` is said only when the log says the
pool will try again.)*

**A notice names the capture, not only the place** *(2026-09-03)*: what happened and where, the
path a copy went to, and the stamp the row was read by with the capture's own first words, a colon
between them *(2026-10-08)*. The line
has room for the first two; the panel says all three. A place and a path say where something went;
only the excerpt says *what* went, and by the time a notice is read the row it names has left the
register. Where the notice came from the log rather than from a gesture, the item is read for it,
because the log names an id and nobody recognises a note by its id.

**What happened is a word, and what it happened to is bold after it** *(2026-10-01; one string
joined with `·` before)*: `routed **Vault**`, `tag **kind/quote**`. The two are held apart on the
notice rather than joined into one sentence, so nothing reads one back apart to find the deed.
Where the destination gave its own reason, the reason takes the line and the subject goes to the
panel, as a failure's place always did.

**One run of attempts at one record is one notice** *(2026-09-30)*. A delivery that failed, and the
giving up that follows it, take one another's place, and the last word keeps the reason — it would
otherwise be gone with the notice it replaced. A failure that takes the place of a failure is the
same thing gone wrong said twice by the pool, so the panel reads it back once and `notices` counts it
once *(2026-10-01)*; a `retrying` that turns into `routing failed` is two things, and both stay.

**A failure says whether it is over** *(2026-10-01)*. One the pool will try again — the destination
could not be reached — reads **`retrying: the vault is not mounted`**, without the accent, because
it is not over and may heal. Any other ends the route and takes the reservation with it, so it reads
**`routing failed: taken.md is already there`** in the accent, and the panel adds where it was going,
the code, and that the item is back in the queue. Where the destination gave no words, the line
names the place instead, in bold: `routing failed **Vault**`. The pool's own names for this — `work abandoned`,
`delivery failed` — are the log's, not the line's.

**An `undo` is only offered while it would work** *(2026-10-01)*. Taking it from the line says what
it did at once — `manual mark undone`, `undiscarded` — under the name the log's own entry will
arrive with, so the log adds nothing a poll later. Taken back any other way — on the row, on the
item, on another device, read from the log — the notice that offered it keeps its words and loses
the `undo`, which would now refuse.

**A refusal is said once and let go** *(2026-10-01)*. An operation the pool refused is said as a
notice in the accent — `discard refused: item-not-found`, the operation in the panel — and the
client is then told to let go of it: it is in the panel for the rest of the session, and holding it
in the outbox would be asking somebody to clear it.

**A refused capture is held** *(2026-10-01, the same day)*. Letting go of an operation deletes it,
and a capture's operation is the only copy of what was written, so a capture the pool refused is
said as a notice and then **kept**: in the outbox, across a reload, and in the panel under
`refused` with its words whole, until somebody decides. It is counted on `notices` for as long as
it is held, opening the panel not being a decision. **`edit`** puts it back in the capture box —
its words after whatever the box holds, its tags beside the box's, and its attachments after the
box's *(amended 2026-10-07; the box held one picture until then, and refused a second)* — and lets
it go; sending it from there is a new capture. It is not let go where it could not be put back: a
store that refused the words, or bytes that could not be read back.
**`delete`** asks, and then lets it go. **`copy`** takes its words where the browser offers a
clipboard. It is never resent as it was, since what refused it would refuse it again.

**A route made by hand is in flight too** *(2026-11-01, [ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md))*: every decision that makes a
delivery waits the undo window, so a route from the composer, a template taken there included, is
drawn on the line as a fired one is — `Routing by` **`Vault`**, `4s`, Cancel — named for
the destination, or for the template where one was taken. It is drawn
the moment the route answers, from the record and `until` the answer carries, and the log's
`delivery-held` entry, carrying `until`, opens the same one on another device. **Inside the window the offer
is Cancel; once it has closed, nothing, and Cancel again once the pool is retrying the delivery**
*(amended 2026-11-13: the window's offer was `undo` from 2026-11-01; amended 2026-11-03: `cancel`
was offered as soon as the window closed, while the delivery was being attempted and a cancel was
refused)*. It never offers Cancel of a record that has landed, which is withdrawn in its block. The route is no longer
a notice when it is made; the landing is, `routed **Vault** inbox/a-thought.md`, as a fired
template's is. A destination that refuses it after the window is said as a fired template's
failure is: `routing failed: …`, in the accent, `back in the queue`, leading to the item. The
decision typed into the composer is gone by then.

**A route a trigger tag made is in flight, not a notice** *(2026-09-30, amending 2026-09-07)*.
Putting a trigger tag on an item reserves a delivery and waits a configured window before
attempting it, precisely so there is something to call off
([ADR 37](../adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md)).
Nothing has happened yet, so the line draws it in place of a notice: `Routing by`
**`Research`**, the seconds left in the window, and **Cancel** *(2026-11-13; `undo` from
2026-11-01, `cancel` before)*. Where the template asked for
something, what it was given follows the name, label then value — `Routing by **Todo**, list Next`
*(2026-10-19)* — read from the record the tag made, or from `template-fired`'s `arguments`. It names the **template**, not the
destination, because the template's name is what the person pressed. **The countdown is measured**:
the log's `template-fired` carries `until`, the instant the window closes, which the pool gave the
delivery's job, so the shell is counting down to a fact rather than inventing a progress. When the
window closes the count gives way to `Sending to` and the destination — the delivery is being attempted — and the
offer goes with it, since the pool refuses to call off a delivery it is attempting *(amended
2026-11-03; `cancel` stayed)*. It comes back once the pool says it will try again. **The shell asks how it
went just after the window closes** *(2026-10-01)* — half a second, two and five seconds after,
once each, timed by this device's clock as the countdown is, and only those still ahead for a
firing first heard of from the log — rather than waiting on the watcher's ten-second tempo, since most deliveries land
within a second of being attempted. It is never drawn in the accent: nothing has gone wrong. **More than one is counted** — `Routing 2 4s`, the soonest window
— and each is read and cancelled in the notices; a batch's routes are said and cancelled as one.

**Everything that ends it takes it away**: the landing, a delivery that failed for good, one given
up on, and a cancellation. A delivery the pool will try again has not ended *(2026-10-01)*: the
record is still pending, so the route stays in flight beside the `retrying` notice, and offers
`cancel` again *(2026-11-03)*, since between attempts the pool can call it off. A cancel the pool refuses says why, in the accent: `could not cancel: that delivery has already
started; it cannot be called back` *(2026-11-03)*. After a catch-up too long to read out, the routes still in flight are asked about, since how
they ended may be on a page nobody read. What it ended as is then a notice like any other — `routed **research**` naming the
template, a failure naming its reason — and one decision reads as one thing from beginning to end
rather than a route still on its way beside the news that it failed.

**The log says it, and the shell says it first** *(amended 2026-09-07)*. Both are read from the log
([ADR 32](../adr/0032-a-shell-learns-what-happened-by-reading-the-log.md)), which is how a firing on
another device, or one drained from an outbox on a daemon nobody is watching, still reaches the
line. But the log is polled on the reachability probe's own tempo, which is **longer than the window
a fired template waits out** — so a line that only ever waited for it would offer the cancel with
most of the window already spent. So the shell that did the tagging draws the route as soon as it
can name the record, which it asks the pool for once what carried the tag has reached it — a tag
or capture waiting in the outbox is not the pool's yet *(amended 2026-12-10)*. **What carried a tag
put on by itself is that tag's own operation** *(2026-12-12)*, waited for by its id from the gesture
on, so a second tag put on the item after it and still unsent does not hold back the route; a tag
carried by a capture or an edit waits for the item to have nothing left to send. Out of reach, the
wait lasts until the outbox drains, and the row is held all that while, which is where the queue
draws it anyway with its tag still to send; the shell never closes its client, so nothing it waits
on is left unanswered. A tag that
cancelled out against an untag still to send, or lost to a newer one, sent nothing, and no route is
looked for. It reads the item's log once for when its window closes; the log's own entry then opens the same route and adds nothing, and one that has already
ended stays ended. This is the shell drawing what it just did; it is not the shell deciding what
happened, and nothing here writes.

**A tag that fired nothing says nothing**, and a tag whose template could not route is a **refusal**
rather than a notice: nothing happened, the tag is not on the item, and a refusal is what the line
says in the accent. It reads as what it is — that tag files somewhere, and its
template cannot — which is a thing to go and fix in settings.

**Signing out leaves nothing behind.** Notices and routes in flight are emptied with the rest of
what the door shuts on: a failure about a delivery nobody can now look up would outlive the session
that raised it. The line stays, saying only what this device holds and whether the pool answers,
because unsent work is the person's and its loss would otherwise be silent.

#### The row a gesture leaves

**The row is held rather than vanishing** *(rewritten 2026-09-08)*. Processing leaves the row
**open**, back at its own rank in the register, wearing the word for what became of it and keeping
everything an open row has — the routing line naming where it went, and the actions, `process`
among them. **A held row is a row.** It is the same component the feed draws a processed item with,
reading the client's own copy, so a second routing or a decision taken back reaches it without a
read of its own.

**It is held for as long as it is the open one**, and released by closing it, opening another row,
or `esc`. So there is at most one on the register and a drain session evicts each as the next is
reached for — which is the same rule as *one row open at a time* and not a second one. There is no
timer: a beat was long enough to see a departure and never long enough to act in.

**What it is for is the second destination.** An item may be processed more than once, and the row
that has just been processed is where the person is already looking, so routing the same capture
somewhere else is reaching for `process` again rather than finding the item in the feed.

**The word is what the record reads as and not what its state says**, which is the rule the
departing word already carried and now belongs to every row: `routed` where a destination has it,
`retrying` where the pool recorded a decision it has not carried out, `manual` where the person
carried it onward, `discarded` where it was noise. A mark by hand is born delivered, having nothing
to reach, so a word chosen off the state alone would name a carrier there never was. **The feed says
the same four** *(2026-09-08)*, having said `routed` for all three of them and `archived` for the
fourth — `discard` being the word this shell spends on hiding a capture
([CONTEXT.md](../../CONTEXT.md)).

### What happened while nobody was asking

*(2026-09-03.)* A delivery is deferred and carried out later, so the interesting half of a routing
happens when nobody is looking at it. The shell **reads the action log on its own tempo**
([client.md](client.md#the-action-log)) and says what it finds, so a failure minutes after the
decision reaches the person who made it without anybody opening `/log`.

**Five kinds are said out loud and no others** *(`delivery-held`, a decision held for its window,
opens a route in flight instead, as `template-fired` does; 2026-11-01)*: `routed`, `delivery-cancelled`, `delivery-failed`,
`work-failed`, `work-abandoned` — the three the log already spends the accent on, the landing, and
a decision called off, which is said briefly so one taken back on another device is not news
nobody hears *(the count read four from 2026-09-07, when the cancellation was added, until
2026-10-01)*. Everything else the log holds stays in the log, which is what it is for. The three
failures and the log's accent set are the same set, deliberately, and are stated together so they
cannot drift. *Amended 2026-09-30*: `template-fired` is read too, but opens a route in flight on the
status line rather than saying anything, and the kinds that end a route close it
([above](#the-status-line)).

**What arrived from elsewhere is said too** *(added 2026-10-09)*, and it is not a kind: it is the
captures and revisions the client reports as `arrived` ([client.md](client.md#the-action-log)),
which leaves out this shell's own and any a read had already drawn. **One read says it once**,
however many it holds — a relay draining forty captures is one thing that happened. One reads
`captured`, or `revised`, and leads to the item, the panel naming it once the client's read of it
has come — it waits five seconds for that, and goes without the words after; several read
`<n> captured` and lead to the feed. It is a
success, gone after four seconds, and the newest takes the place of the last still live. A read
that did not reach back to its mark says nothing of arrivals, the count it raises standing for
them. An item that returned is not said here: the entry that returned it already is, or was a
person's own undo.

**Nothing is said twice.** A notice is keyed by the **routing record** rather than by the log entry:
a delivery retried four times is one thing that went wrong, and a landing this shell already
reported when the decision was made is the same fact arriving a second time.

**A delivery given up on says the item is back in the queue**, because it is — giving up removes the
reservation, and the row returns on its own. That is the one condition nothing else in the shell
could ever explain, and it is why this exists. *Amended 2026-09-30*: it also says **why** and
**where**, and it takes the place of the failure notice it ends, so one run of attempts at one
record reads as one notice. It used to say only `back in the queue`, and for a route a tag fired it
replaced the one notice that carried the reason, leaving nothing on screen to say what went wrong.
*Amended 2026-10-01*: it reads `routing failed: <the reason>` on the line, the rest in the panel
([above](#the-status-line)).

**A notice leads to where the whole of it can be read**: the item it happened to, or the log plain
where the work was about no item. The item surface is the better address for the question a notice
raises — what happened to this capture — because it draws the record itself rather than the log's
line about it *(amended 2026-09-04, once there was an item to lead to)*. **However it was raised**
*(amended 2026-09-08)*: a decision the shell reports from the gesture that made it leads to the item
just as one read out of the log does. It is a statement and stays one — it says where to go and
never puts a row back on a surface, a held row being the shell's own answer to looking away too
soon.

**A catch-up is bounded, and a long one is not read out at all.** A shell that has been away a
moment is told each thing that happened. One that has been away long enough for the read not to
reach back to its mark is told only how many, in the accent, with a way through to the log — a page
of failures is not a report of a day. There is one such mark at a time: a second
long absence replaces the first rather than stacking on it.

### Draining

The queue's job is to reach zero and the API gives no count — `ItemSlice` carries values and an
optional `next` link, nothing more. So the shell claims no number. `load more` is the honest
statement that more exists — and while the pool is out of reach the foot says that instead of
offering a page it cannot fetch.

**The next page is read before it is asked for** *(added 2026-09-24)*. The feed, the queue and the
log read it once the foot comes within a screen of the view, and go on reading while it stays
there. `j` past the last row held reads the next page and steps into it — waiting for a page
already being read rather than giving up on the step — unless the reader has moved or let go in
the meantime. `load more` stays: it is how the keyboard asks without walking, and how a read that
failed is asked for again, since scrolling never retries one. While a page is read the foot draws
the asking mark in the width `load more` already took, centred in the foot with `n shown` under it
*(2026-11-30)*. **The drained queue is one line where the rows were** —
`Queue is empty.` — at the queue's left, with no room above it beyond the list's own *(amended
2026-10-08; it was `Nothing left to process.`, set in the body column's position)*. The empty
list stays under it *(2026-10-01)*, so the last row out slides out and the first capture into it
slides in, as any other. Reaching the end is what the queue is for, so it is said once and quietly:
no paragraph, no `zero`, and not as a notice.

**A page arrives still** *(2026-09-25)*. Rows a read brought — the next page, the list read again,
an order turned, the pool's first answer over what the cache drew, the cache filling an empty list
as a page reloads — appear and go without moving,
because a scroll that slid fifty rows in at its foot would be motion about nothing. A row that
arrives or leaves between reads slides: a capture landing — the first one into a queue the pool
had answered empty included — an item heard about, a row let go, a row processed on another
device. The same holds on the feed, the queue's index and the log. **A row arriving above a
reader scrolled into the list does not move what they are reading** *(2026-10-09)*: the status line
is what says something came, and a reader at the head sees it slide in. **The shell holds the
place itself** rather than leaving it to the browser, Safari not anchoring scrolling: the first row
in view is measured before a change between reads and put back where it stood after, before the
frame is painted, and a browser that has already anchored finds nothing to put back. A row
arriving above the reader **arrives still**, since nobody sees it and its slide would move the page
a frame at a time. A read places the reader on purpose and is left alone. **A row
that changes height in place grows or shrinks into it** *(2026-09-25)* — its routing records read
as it is selected, a tag wrapping onto a line of its own, what a record sent arriving in the log —
rather than jumping, over the short duration, and a change that lands while it is still moving is
turned toward from wherever it stands; a change of width is the window's and moves nothing. On the
log only a heard row grows, and a record opened by a press *(2026-10-22)*: what a read brought,
and what it goes on to fill in unasked, stands still.

The reader's **order control** sits in the head of each list — the queue's, the feed's, the log's
— beside the view chooser, and acts on the list it heads; settings and an item have no end to
start from and draw none. **It is the shell's own chooser** — a word, a mark, and a panel of
marked options — and not the browser's `select`, which draws in the system's face and colours and
cannot be brought into this one. Leaving the control shuts it, whichever way a person leaves; `esc`
shuts it too, choosing nothing — and **pointing at the panel moves no caret into it**: leaving is
what shuts this, so a pointer that took the focus on its way in would shut it out from under the
click that was choosing. What it draws is **a named group of marked buttons and not a `listbox`**,
which would promise options nothing here renders. Which end a reader starts from is the reader's,
for the queue as for the feed ([CONTEXT.md](../../CONTEXT.md)). Turning a surface around reads it
again from that end ([client.md](client.md#the-queue)) — a position belongs to the order that made
it — so the control is a choice of order, not a re-sort of what is on screen.

**The choice is the reader's to keep.** The order is named on the URL, so a read reloads as the one
that was being read and travels as the one that was shared; and it is remembered, so a fresh visit
opens where the last one left off. **Per surface**: the queue starts at the oldest, which is why it
is a queue, and the feed at the newest, so one preference over both would have to overrule one of
them. The URL wins over what was remembered — being the more specific statement about the read in
front of you — and an order named there that is not one falls through to what was remembered rather
than failing. Turning a surface **replaces** the URL rather than pushing it: which end you read
from is not a place to go back to. The view is kept the same way, and the plain address is the
timeline.

**The feed's chooser offers the key as well as the end** *(added 2026-10-21,
[ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md))*. Its panel holds two bands: `captured`, offering `newest` and `oldest`,
and `processed`, offering `latest` and `earliest`. The control reads `newest` or `oldest` as
before, and `latest processed` or `earliest processed` while the feed is read by when each item
was **processed**. The queue's and the log's choosers offer the end alone. The key is named on the
URL as `by=processed`, absent for capture time, remembered per surface with the order, and
replaced rather than pushed, as the order is.

- **A row processed while the feed is read by it moves with it.** Routed, marked or discarded, it
  goes to the head of a list read latest first, and an edit moves it nowhere, and slides there the
  way an arriving row does. **A selected row is held where it stood** until the selection leaves it,
  as a row leaving a filtered list is held ([Tags, and a filter](#tags-and-a-filter)), so a decision
  does not snatch the row out from under the person making it.
- **An undo waits for the pool.** Undiscarding or cancelling a delivery moves the row back only
  once the pool says where to, and the row stays put until then.
- **Read by day, the headings head the day each row was processed**, which is the order the list is
  in, and **a row's stamp stays its capture time** *(2026-10-21)*. So a row under today's heading
  may say `07:02` and mean a week ago; its stamp names the whole capture instant to assistive
  technology, as it always has. A day heading goes before the first row processed
  that day.

### Settings

*(2026-11-19)* The open section is marked square, its tint running to the column's edges. **Storage
draws its stats and its paths always**, under quiet labels and in the small size, apart from the
sizes above them.

*Amended 2026-11-23.* **A settings page's head says where it is.** When wide, the levels above
it lead its title as links, each followed by a chevron: `settings › destinations › Vault`, and a
form's `settings › destinations › Vault › edit destination`. On a phone the head stays a back
arrow and the title alone, since a whole trail does not fit.

*Amended 2026-11-18, after the review, and again the same day by the developer.* **Settings read
as a phone's settings do**: one list, each group under a quiet label (Routing, The pool, This
device) rather than a band, each section a row with its icon, what is worth knowing and a
chevron. On a phone the list is the page and a section is pushed over it; **when wide, at every
width, the list is a column of its own** beside the section, the open one marked. *(Nesting the
sections in the app's menu at full width, tried first, drew settings two ways at two widths.)* **A form's
Cancel and Save dock at the foot of the section's pane** at every width *(amended 2026-11-24, to
say what was built on 2026-11-19: they were at its head when wide)*. A field is labelled in the route's words — place, shape, if missing — or in lowercase
words (`base URL`), never by its schema name. **A template's asked field** says what it is asked
as and its default, each a field of its own, and what a place can be named from is offered in
words (date, month, week, the item's words, source) that put their pattern in. A place drawn in a
list leaves out anything still to be filled from the item.

*Amended 2026-11-13 ([ADR 75](../adr/0075-a-setting-left-unset-is-drawn-as-its-default.md)).*
**The menu of sections** is a list of rows, each leading to its section with a chevron on a phone,
the current one on the band; **when wide** it is a column beside the section, which keeps a readable
column. **A choice left unset is drawn with the kind's default as picked**; there is no `default
(x)` option. The field stays unset — nothing is sent for it — until another value is picked; picking
the default again after that pins it. **Save is "Save"**, and until there is something to save the
line over it says what is missing: `Name it to save.`, `Pick a kind to save.`, `Fill in root to
save.`, `Pick a destination to save.`, `Give it a secret to save.` **A pool with no password** says so in Access, and how to set one where the daemon
runs: nothing sets a password over HTTP. **Sign in** is a page of its own under the header `sign
in`: a name and a password in ruled boxes, and **Sign in** as the main action, dashed until a
password is typed; a password that is not accepted is said in red above it.

*Amended 2026-11-16.* **The menu is in bands**, routing (Destinations, Templates, Accounts), the
pool (Pool settings, Access, Server, Storage) and this device (Appearance), each row saying the one
thing worth knowing before it is opened. **A section is a page** with its name in the header and,
on a phone, back to the menu. **A destination and a template each have a page of their own**, at
`?open={id}` on their section: where it stands in a box (`Available. Checked 2 min ago.` in green,
`Unavailable:` or `Unusable:` with the destination's reason in red, `Stranded.` for a template
whose destination was deleted), its facts in ruled rows in the one vocabulary, and **Disable**
and **Delete…** in a band of their own, Delete asking in a dialog. Its bar is **Check again** and
**Edit**. Lists are rows with an icon by kind, a line saying where or what, the state at the right
(`available`, `unavailable`, `unusable`, `disabled`) and a chevron; a template's row carries its
trigger tag, and says in red what its report found wrong. **A form is a page too** (`?new`, or
`?open={id}&edit`), headed `new destination` or `edit template` with a close: bands for its parts,
plain labels for single fields, a short choice a segmented row and a long one radio rows, a field's
description under it. Leaving it with changes, by its Cancel or the system's back, asks **lose
your changes?** — Keep editing or Lose changes. **Access** draws the session's line, `Signed in.
This browser holds a session.`, with **Sign out** in it, and each token with **Revoke** inline in
red. A page's bar is docked at the foot of the section's pane at every width *(amended
2026-11-19)*. **When wide the section runs to the window's edge**, its rules full width as the
log's are, and what is in each row kept to a readable measure, the bar's actions with it: Save
ends where the fields do *(2026-11-24; it stood at the window's edge)*. **The menu of sections has
a foot when wide**, empty, ruled and the foot's height, so the app menu's foot, it and the
section's bar are one line across the window *(2026-11-24)*. **Settings head their groups with
quiet labels** — small, grey, under a rule — rather than the grey band, which is the lists' day
heading. The app's menu marks the current surface in the `picked` tint, so the grey band means only
a heading. *(Amended 2026-11-18.)* **A section's add is a row at the end of its list** — Add a
destination, Add a template, Add an account, Add a token — with the plus icon, held with its reason
where it cannot be taken. *(A page's toolbar at its head when wide, drawn without the bar's beige,
went with the head on 2026-11-19.)*
**Server shows its sources** without being asked. What follows is the register this replaced, kept
where it still holds.

Settings is the register's own grid *(redrawn 2026-09-16, [shell-redesign](../plans/shell-redesign.md)
phase 6)*: the menu sits on the rail, ruled at its right, and one section sits beside it at
`--spacing-read`. **Each section is a route**, `/settings/{destinations | accounts | templates |
access | server | storage | appearance | pool}`; `/settings` itself redirects to `destinations` from
`--breakpoint-wide` up.
Below it there is no rail beside a section to draw, so the menu becomes the phone's own landing page
at `/settings` — each item 44px tall, ruled between — and a section carries `← settings` above its
head instead. One component draws both; there is no second design for the phone. It has no lede and
no tally in any head *(2026-08-24, widened 2026-09-16)*: the sections and their rows say what is on
the page. A section's heading is bold capitals over a rule; a sub-head, for each kind under
accounts, **access tokens** under access and **sources** under server, is the same, lower down.

**A row's facts are the process surface's grid** — `9rem` uppercase labels beside their values,
stacked below `--breakpoint-wide` — so a destination, a template and a field read the same way
this shell already reads a decision being made. **No mark is drawn except `+` on an add and `↗` on a
link that leaves the app.** `●/○` for offered and retired, `✓/⚠` for reached and refused, `↻` for
asking, `✎` and `×` for edit and delete are all words now, at the row's right; only what a person has
to act on is in alarm.

**The shell's words are not the pool's** *(2026-09-16)*. `retired` reads **`disabled`**, and `retire`
/ `unretire` read `disable` / `enable` — the wire and [CONTEXT.md](../../CONTEXT.md)'s term are
untouched, this shell alone says it differently, on the same terms `archive` is presented as
`discard`. `reached` reads **`available`**, `unreachable` reads **`unavailable`**, and `unusable`
stays, being the bigger fact and already in alarm. A template's `fits` reads **`ok`**; `stranded`
reads `destination deleted`; `destination-retired` reads `destination disabled`. `mint` reads `+ add
a token` and then `create`. The pool setting `unfurl` reads **`show link previews`** *(2026-09-24)*;
a pool setting this shell has no words for is shown by its name. An open edit's changes read
**`unsaved changes`** *(2026-09-27)*: nothing is kept of them, so they are not a draft, the
glossary's word for what the capture box keeps.

**Destinations** lists what the pool holds, one line per destination: its name, its kind, and what
it last answered — `available`, a refusal, or, where the kind cannot be probed, nothing at all, as
before. **A disabled destination is hidden** from the ordinary list; under it, `+ add a destination`
at the left and, where any are disabled, `show N disabled` at the right, `hide N disabled` once
shown.
Opening a row adds its facts — `ACTIONS`, `STATUS` with when it was last checked, then one fact per
setting its kind asked for, **no id among them** — and the actions line: `check again`, `edit` and
`disable`, with `delete` at the right, `enable` on a disabled one. **The opened row is a box** *(2026-09-16, the
drawing had it plain)*, drawn as the queue draws its selected row, so that among rows ruled only
between them the one that is open is the one with edges; whatever the row holds — facts, actions,
the ask, the form — is inside it. A row with its form or its ask open **does not close on a click
inside it**: it closes through `cancel`, `save` or `keep`, or when another row is opened, and
never by a click on a label or a gap that throws away what was typed.

Asking what a destination can do and whether it is really there **as the page draws**, per row and
without being told to, is unchanged from 2026-09-02: a settled answer — `ready`, `rejected`, or a
kind that cannot be asked — is not asked again, and only one that could not be reached is asked
again once the pool comes back into reach. So is choosing a settings field the kind published values
for over typing it, blank leading the list where nothing is held (2026-09-02, widened 2026-09-08),
now drawn as a row of options with the chosen one bold rather than a `<select>`. **The blank option
is named as what it comes out as** *(2026-09-16)*: `default (none)`, read off the schema's own
`default`, since an unset setting is the kind's default and `—` said nothing about which. A field's
`description` is not drawn *(2026-09-16)*, on the same terms as the process surface's — a word,
never a sentence; what a field means is its label and its control. **A typed field shows an example
while it is empty** *(2026-11-12)*: the schema's `x-notemap-placeholder`, drawn as the box's
placeholder. The placeholder itself is never sent; what a blank field sends is unchanged.

**Deleting is the one thing here that cannot be undone, so it is the one thing that asks — in the
actions line itself, in alarm, with no sentence**: `Delete Obsidian vault?`, `delete`, `keep`.
Where the pool refuses because a record names it, the refusal *is* the line, with `disable instead`
beside it — only the pool knows whether a record has ever named a destination, so its refusal is the
answer, and it lands where the alternative it leaves is already on screen. There is no modal; a
destination being deleted is a state of its own row rather than a veil over the page.

**Editing draws the form in place**, under the row's line, in the facts' own column — `NAME`, then
the kind's fields, an enum as a row of options and a boolean as two *(2026-09-21)* — with `cancel`
left and an inverted `save` right on a
rule; the row's own actions wait until it closes, unchanged from 2026-09-07. Adding draws the same
form under the list, in place of the add line. The unfamiliar-root warning is a line under the field
and the button reads `use it anyway`, both unchanged from when they were drawn as sentences instead
of a grid.

**Templates** sits under Destinations, unchanged in what it draws and how it asks: one line per
template — name, destination, its trigger tag as the queue draws one (the route icon and the name
after `route/` since 2026-11-13; bold small-caps of it before), the place it files to — kept to one line by cutting its folders, never its name or the destination's *(2026-11-30)* — and what it last answered — and, opened, the facts `TAG`,
`DESTINATION`, `ACTION` and `PLACE` — `OUTPUT attachments only` in place of `ACTION` for a template that
places the attachments alone *(2026-10-08)* — then **one fact per setting the template takes for its deliveries**
— `FRONTMATTER none` on its own line rather than after the place *(2026-10-01)* — then `IF MISSING` and
`USED` *(the folder mode, retitled from `FOLDER` 2026-10-08, which read the same as a folder
field)*, `used` naming the count and when it last fired. The place leaves those settings out, on the
line and opened alike. A
stranded template — one whose destination was deleted — still leads with that and is repointed by an
ordinary edit of its destination field; the actions are `check again` and `edit`, with `delete` at the right.

**The form says what it is missing** *(2026-11-03)*. While the name is blank, `save` is disabled and
the line under the field says `a template needs a name`. The trigger tag may be left blank, which
is a template with no tag, applied by hand.

**A template may be saved from a routing record** *(2026-11-01, [features from the mobile
rethink](../plans/features-from-the-mobile-rethink.md))*. `/settings/templates?item=<id>&record=<id>`
reads the item and its records and opens the form at the top of the section, holding the record's
destination, capability and arguments, and its folder mode as `if missing`. Nothing is asked and no
trigger tag is set; the caret is in the name, and saving creates. A note's name that is the one the
item was given, or a free one beside it, is left off, so the place names a folder and each item gets
its own note; a name somebody typed stays. A record that went with words of its own says under the
fields that the rewrite stays with its item, since a template files each item's own words. A record
that cannot be found, or is not one to save, is said in one line, and the section draws as usual.
Saved or cancelled, the address lets go of the record.

**A template may ask for a field each time it is applied** *(2026-10-19,
[ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*. In the form,
every field that holds text ends in an `ask` option; taken, the field's label turns into a line to
rename it by, blank meaning the field's own title, held where the label was as whatever the field
lists opens below, and whatever the field holds becomes the default, which may be left empty. An
asked field with none says `no default` under its value; a destination's own setting is not one.
The line names an asked field nowhere in the place and ends `asks each time` instead; opened, each asked field is a fact of its own under its label, reading `asked each time` and the
default or `no default`.

**Accounts** sits under Destinations *(2026-09-23)*: the logins the daemon holds on other systems,
under a sub-head per kind. Each is one row: its name, then its fields in bold, then `secret set` or `no secret`
and where it came from — `stored <date>` or `config` — plain *(2026-10-01; `·` between each
before)*. `edit` sits at the row's right, and `remove`
too for a stored one. A config account a stored one replaces is drawn faded, reading `config —
ignored, a stored one replaces it`, with no actions. `+ add an account` opens a form built from the
kind's `accountSchema`, as the destination form is built from `settingsSchema` and with its
placeholders, with a `secret`
field that is a password input and is never filled from the daemon. On an edit of a stored account,
leaving it blank keeps the secret held. Editing a config account seeds the form from its fields and
requires a secret; once saved, its row says the config entry is ignored.

**Access** *(was Account, renamed 2026-09-23 so the word keeps its one meaning)* is one row — `SIGNED IN this browser holds a session`, with `sign out` at the row's
right — or, on a daemon nobody has set a password on, `OPEN no password is set…`, naming the
command that closes the door. Under it, **access tokens**, drawn only for a session, as before: one
row per token with when it was made and last used and `revoke` at its right, the once-shown minted
string boxed in alarm with `copy` and `done`, and `+ add a token` opening a name field and `create`
in its place. The action sits at the right *(2026-09-16)* so it reads as a control and not as the
end of the sentence beside it.

**Server** replaces Daemon, its facts drawn rather than a first row about *now* beside two links:
`ADDRESS`, **`VERSION`** — the daemon's own, from `/v1/health`, which the client now carries beside
`at` and `ms` on every mark — `STATUS **available** checked <when>[, in <ms> ms]` with `check again`
out of the probe's own turn, and `API reference ↗`. Nothing is pressed to find out whether the
daemon answers, unchanged from 2026-09-02: the client probes on its own and every answered request
settles the same mark. `daemon` is not said anywhere; `log` is not offered here either — the bar
already carries it. **Sources**, folded under its sub-head with `show`/`hide` until 2026-11-18 and
always shown since, is otherwise unchanged: one row per source, how many it captured and how long ago, read fresh each time the pool
comes back into reach and held nowhere.

**Storage** sits under Server *(added 2026-10-12,
[what-notemap-takes-on-disk](../plans/what-notemap-takes-on-disk.md))*: what notemap has taken on
the machine, in the same voice as Server's own rows. **One figure per row, and the sizes
share a column** *(redesigned 2026-10-13)*. A row per root — `POOL`, `ASSETS`, `MIRROR`, `AUTH` —
its size bold, right-aligned and in tabular figures under a single `SIZE` head, since that column is
the one thing here that is read downwards. **What a size is made of takes a line of its own**
beneath it: `142 assets in 140 files`, `1,204 records in 2,408 files`. The pool and the daemon's
database say nothing there, holding bytes and nothing else, and no filler is invented to square
them.

**A figure beside its row rather than under it was tried first and does not survive a narrow
window.** A third column for it is squeezed to nothing well before the shell's own `wide` breaks,
because settings draws into a column the menu has already taken from — so these are two facts in
sequence, not two columns to compare down. **Nothing separates two figures on a line**, because no
line carries two: `in` joins them where both belong to one row, and the `·` the first attempt
reached for is gone with the column that needed it.

**`TOTAL` and `FREE` sit together under a space**, not under a rule: what notemap has taken and what
is left where it took it are the two figures a person reads as a pair, and a rule would have ruled
them off from the rows they are a sum of. The total counts the daemon's own database, because what
notemap has taken on this machine is what the section's name asks.

**The paths folded away behind `PATHS show`** until 2026-11-19, when they came to be always shown,
on `sources`' own terms — they are reference material a
person wants once, not a figure anyone scans, and four absolute paths at full width were most of
what the section looked like. **`FREE` is said once per figure, not once per root**: the three roots
default to siblings under one volume, and repeating `52 GB` three times says nothing three times. A
single row is every root there is and says no more than its figure; a second row appears only where
config has put one on a mount of its own, and then each says which roots it covers — `where the pool
and the assets live`. A root the daemon could not answer for is left out rather than guessed at.

**`ASSETS` rather than `BLOBS`, and `files` for what it holds** *(2026-10-13)*. A blob is
"named for a machine" by [CONTEXT.md](../../CONTEXT.md)'s own entry for it, and a person reading a
settings screen has never met one; `attachment` is the gesture rather than the thing, which that
glossary is equally clear about. So the row takes the name of the root it is — the assets — and what
lies in it is counted in **files**, the one honest unit for all three rows that have one.

`DEPLOYMENT` is drawn **only where the daemon says**. Where the daemon also says it is contained, the
line adds that the paths above are inside a container rather than on the machine a person is reading
from — **and only then** *(2026-10-12)*: the deployment's name is whatever an image declared, so
drawing that sentence beside any name would tell an operator who labelled a bare-metal daemon
something untrue about their own paths.

**The database's free pages are not drawn** *(2026-10-12)*. `GET /v1/storage` answers them, and they
do explain why a pool that lost items did not shrink — but nothing a person can press returns them
to the disk, and a figure nobody can act on sitting beside one they can is read as a second thing to
reclaim. *Slack*, *unused* and *free* were each tried as its word; the figure was the problem rather
than the word. The blobs row says how many assets the pool holds beside the blobs they are stored
as, and `SAVED` says what holding identical bytes once saved, where that is anything — **the
registry's own figure** *(2026-10-12)*, so it is drawn with the cheap read rather than waiting out
the walk, and never the difference between the two totals: the store also holds what deliveries
wrote. The mirror row says `1,204 records / 2,408 files` — the pair per item, so any other ratio is
a rendering that never landed.

**`RECLAIMABLE` carries what a reclaim would take now** — its bytes in the size column, `2 files
left behind` under them and `reclaim now` on the line below. The action is drawn
either way and **inert where there is nothing to take**, so a person meets it before the day the
figure is large rather than only on it. At zero the figure says it alone and no sentence is written
beside it. **`reclaimable` is the shell's word, and is the word on the button** *(2026-10-13)*: it
reverses `unused`, which read as a second kind of `FREE` two rows above it and said nothing about
bytes being held for no reason. A label that names the action it sits beside cannot be read as
anything else, and *nothing names it* is the pool's own reading of the rule and says nothing to a
person. It says what it took when it has run, arriving with the figures
that reclaim produced rather than ahead of them, and **a later look drops the line** *(2026-10-12)*,
by which point it would be about blobs nobody is being shown; the blob figures are stale until the
section asks again, which it does immediately.

**The expensive half is asked for as the section opens, and nowhere else.** The daemon walks the
blob store and the mirror on request and remembers what it found, so the section reads the live
facts and asks for a measurement in the same moment, drawing the remembered figures under the asking
mark until the fresh ones land — never a layout shift, and never a figure where nothing is held. The
asking mark takes the size cell of each row the walk answers for, and the line under `TOTAL` where a
second walk is running over figures already drawn. **`TOTAL` waits for the walk** rather than
totalling the cheap half *(2026-10-13)*: the blobs and the mirror are the two largest figures in it,
and a sum missing them would be the largest number on the screen and wrong.
Unavailable rather than guessing while the pool is out of reach, on Pool settings' own terms: a cold
client has no measurement to draw and says so.

**Appearance** is `THEME` with `auto`, `light` and `dark` on the facts grid — the same three-way choice, moved
under a section of its own rather than a row of buttons alone. *Added 2026-09-29*: `ROWS` with `auto`, `by
day` and `rail` under it, the same control ([Rows by day](#rows-by-day)). *Added 2026-11-25*: `HAND`
with `right` and `left`, kept on this device: the side the + stands on, on a phone. Nothing else
follows it — swipes, bars and sheets stay where they are.

**Pool settings** is the last section *(added 2026-09-24,
[a-pool-holds-settings](../plans/a-pool-holds-settings.md))*, one row per setting on the facts
grid — its label in the shell's words, and a boolean as two options, `yes` and `no`, the chosen one bold, on the same
control every boolean in this shell draws with. It is not a sub-head of Appearance, which is the
reader's and lives on the device, and not of Server, which is what the daemon is rather than what
the pool holds: the heading is what makes the two-word term carry itself, so a person meets **pool
setting** exactly where they meet the control. Unavailable rather than guessing while the pool is
out of reach, on Destinations' own terms: read but not changed while offline, drawn as unavailable
where a cold client has nothing cached to show. A cold client draws a setting as unread rather than
as on, never guessing from its own default. The shell reads pool settings, beside destinations,
templates and the tags in use, whenever the pool comes into reach with the door open, and the section reads them again whenever it opens or the pool comes
back into reach, so what it draws is the pool's current answer rather than whatever this device
last heard. Choosing the option already chosen sends nothing.

### The log

*Amended 2026-11-18, after the review.* **A log row is in the queue's register**: the time alone
in the rail; the kind in small capitals with its one fact at the right; the item's words, plain;
and for a route, a line like the feed's — the destination and the end of its place — which opens
the record's page. No outcome column. Each day's band counts its rows, and no gap opens under it.

*Amended 2026-11-18.* **The log's order and views are in its filter**, as the queue's and the
feed's are: the header's filter opens a sheet on a phone and a panel at the right when wide, the
order a segmented row and each view a box that can be on, with **Everything** where any is. Its
entries are ruled as rows are. **An opened record is drawn in the new register** — the head on the
box grey, what was written, the facts in the shell's words (shape, if missing), and its ways as
beige boxes. **A record whose place is no path** — a channel, a board — is read when its entry is
drawn, the entry carrying no arguments, so its line names the place rather than an id.

*Amended 2026-11-13: the log is read in the new register — a band per day, the time in a narrow
column, every row ruled under — and its status line is at its foot only while something is true.
Read by one item it is headed **this item**, by one batch **this batch**, each band with the
capture or the batch said beside it and **All of the log** as a box. A batch is still one row that
opens in place.*

**A record's own page** *(2026-11-13, amended 2026-11-16; 2026-11-19: when wide its rows run to
the window's edge, as settings' do, what is in them kept to the reading measure)* is headed `record`, with back and the
item's words under it. A box says where it stands: **Delivered to Vault.** in green, a pending one
grey with a spinner and its window's words, **Withdrawn at 16:31.** grey. Its facts are in the one
vocabulary — destination, the place, template, action, shape, if missing, decided — and under the
band **as written** is what the delivery wrote, exactly. **Withdraw** has a band of its own,
saying what it does and that nothing at the destination is touched, and asks in a dialog that says
what the destination answered. The bar holds **Item**, **Save as template** for a route made by
hand, **Cancel** for a pending one, **Undo** for a manual mark, and as the main action **Open in
Vault** where the record has an address, **Copy path** otherwise, or **Reinstate** just after a
withdrawal made here. A delivery that was cancelled or given up on left no record: its page is the
log's account, titled `tried`, saying `Cancelled. Nothing reached Vault.` or why it was not
delivered.

`/log` is the register *(redrawn 2026-09-14, [shell-redesign](../plans/shell-redesign.md) phase
5b)*: the rail carries the stamp and, under it, **the kind**; the body carries what the action was
about and the one fact the kind is worth; and for a routing kind, the record itself, folded to
the line the item draws *(amended 2026-10-22; the whole block stood under the row)*. One vertical rule between the two, as on the queue and the feed, and no rule
between rows. It is a surface of this shell like any other *(2026-09-02; it was the daemon's
markup, drawn in this language, until then)*, so there is no leaving the app and coming back, and
no second copy of anything to hold in step.

**The kind is in the rail, in capitals, as words.** The pool's name is drawn with its hyphen as a
space — `DELIVERY FAILED` — and the archive is called what the UI calls it everywhere else:
`archived` reads `discarded`, `unarchived` reads `undiscarded`; the pool's own kinds are untouched.
*(Until 2026-09-14 the kind was inverted, ground on ink, as the body's heading.)* **The alarm is
spent on `delivery-failed`, `work-failed` and `work-abandoned`**, which are the same three the
status line says out loud — the kind is in alarm there, and so is the refusal's code beside the words —
not on `purged`, `destination-deleted` or `actions-cleared`, which are facts rather than warnings.
A log where half the rows are red says nothing.

**One fact per row.** Each kind names the one thing it is worth beside the words it is about: a
tag, drawn as the trigger it is where it is one; a template's name; a reason; the refusal's code.
An id is never a fact — where the detail carries one, the name it stands for is said, and a
template or destination since deleted is `a template` or `a destination`. `firedByTag`, `attempt`,
`record` and the rest are not drawn at all. *Retired 2026-09-14: "`detail` is flattened
generically, never per kind."* The table of facts is small and in one place, and a kind it has no
entry for still reads — its detail flattened as before, dotted keys and strings unquoted — so a
kind nobody has written yet is not lost, only plainer.

**A subject leads to the capture it is about** *(amended 2026-09-09; it led to the log narrowed to
that subject)*. An entry naming an id is an entry a person cannot connect to anything they wrote,
so the **capture's own first words** are drawn, and **never the id** *(amended 2026-10-23; the
words were drawn only where the cache already held the item, and a shortened id everywhere else,
which was most routed rows)*. The subjects a read or the watcher brings that the cache does not
hold are read, every one a page names in one request, and their line holds the asking mark until
they land. **First words are read, not typed** *(2026-10-23)*, here, on the index and in the
status line alike: the first line that says anything, with what Markdown opens it with — a heading,
a quote, a list item, a task box — and its emphasis, code marks and link targets taken off, so
`## Inbox` reads `Inbox` and a rule is passed over. A capture with no words is named by what it is — `image` — and one the pool no longer
holds says `purged`; where the pool cannot be reached it is `a capture`. The words are
a link to the item, at the body's left; the fact is at its right, and stacks under the words below
`wide`. *`only this` is gone (2026-09-14)*: the way into one item's history is `history` on the
item, and a row of the log offers nothing about narrowing.

**A routing kind is the record's line** *(amended 2026-10-22; the row drew the whole block under
the capture's words)*. The body is the capture's words, `→`, then the folded record — the
destination bold and the place — with what was done at the right where the kind has no fact of its
own; `delivery-failed` and `delivery-cancelled` keep theirs there. The words give way before the
destination does, since where it went is what the line is for, and below `wide` they take a line
of their own, the record's under them. **Opened, the line stays** as the
row's heading and the block is drawn under it: **the record itself**, read with the item's records
on opening *(amended 2026-10-23; the block was built from the action alone and drew no arguments,
no link and no note)*, so a record reads the same in the log as on its item. Where the record is
gone — a delivery called off, one given up on — the block is built from what the action says,
destination, capability, place and template. What was sent is read by the record's id on
opening, and a refusal saying the pool kept no copy read as `nothing kept` rather than as a
failure. **What was sent is read once a page** *(2026-09-25)*: it never changes, so a record read
before — or read and found to have kept nothing — is drawn at once and asked for again by no one,
and a decision made by hand, which sends nothing, is not asked about at all. Where a record is known
to hold what it sent, its line is held with the asking mark until it lands. `delivery-failed` draws the head and
the failure's own words as the body, in alarm; `delivery-cancelled` the head and `called off`.
**`delivery-held` and `template-fired` draw no row at all** *(2026-11-03; amended 2026-11-04,
`template-fired` drew a row of its own with no block, the template's name its fact)*: a route is
one row, its landing or its cancellation, whether a hand or a trigger tag made it, since the
decision is in flight on the status line while it lasts and the landing names the template. No view
reads either. The block is the item's, drawn once and the same wherever a record is read.

**Only what the watcher brings moves** *(2026-09-25)*. A record heard since the log was read
slides in at its head, as a capture does on the queue, and grows into what it goes on to hold.
Everything a read brings — a view chosen, the order turned, a page, a re-read — stands still, and
so does all it fills in afterwards: a view switched while every row settled its height at once
read as motion about nothing. **A record opened by a press grows** into its block, and into what
was sent as it lands, the press being what asked for it *(amended 2026-10-22; what was sent was
read with the row and stood still)*. **A turned reading fades** — another
view, the order, the subject, a reading the person chose; the watcher's re-read and a retry stand
still, and entering the log draws nothing held from a reading nobody was looking at: what was drawn fades out over `short` and is held while it does, and
the answer fades in, so a quick answer is never a frame of empty log. One slower than the fade
finds the log emptied and asking, as any read does.

**`history` is the log narrowed to one item**, reached from the item's actions, and says so above
the head: `HISTORY`, the item's first words as a link to it, and `all of the log`, which widens
while keeping the view. The order and the filter both live on the URL, so a reload and a shared
link come back to the same reading.

**A batch is one row** *(added 2026-11-12, [plan](../plans/batch-in-the-log.md))*. Unless the log
is narrowed to one item or one batch, the entries a batch wrote are drawn as a single row, placed
where the first of them falls in reading order. Read newest-first, that is its latest news, so a
delivery that failed hours after the batch brings the batch back to the head. The rail says
`BATCH` under the stamp. The body counts what came of the batch in its notice's words, `3 notes
routed` and the template bold, with the rest at the right: `1 failed, 1 pending`. It is in the
accent where anything failed or was refused. **The counts are set apart by a comma, as the
notice's are, and never by a dot.** A tag names the template it fires, as the notice does, so an
item that template had already filed is counted `already filed` from the log alone. Where nothing
the batch wrote says what it did, the row counts its entries by kind: `2 routed, 1 delivery
failed`. Where the batch could not be read whole, the row counts what the walk holds and says `not
all of it read`, and it is read again when the pool comes back or the row is opened. A press opens
the row, and its entries are drawn inside it, under the count in the body's column and set in from
it, so the rail's `BATCH` stands beside all of them. Each is one line: the time, dated only where its
day is not the batch's, the kind, the item it was about, and the fact the kind carries. A routing
record's block is not drawn there; the item is where to read it. The row is whole wherever its entries fell: drawing it reads every entry of the batch from
the pool, and an entry further down the walk is not drawn again. A view narrows what the opened
row draws, not what it counts. Like any row, it offers no narrowing: the batch alone is reached
from its notice. A batch made before 2026-11-12 holds its tags and discards only. Its deliveries
carry no batch, and are drawn as rows of their own.

**`/log?batch=` is the log narrowed to one batch**, drawn flat, and says so above the head:
`BATCH`, the batch's count, and `all of the log`. The pool writes nothing for an item a batch
refused or left as it was. So while this shell still holds the batch's answer, because it made the
batch and has not been reloaded since, those items are drawn first, with no stamp: `REFUSED` with
the refusal's code, in alarm, and `SKIPPED` with what the item already was. Elsewhere the count is
what the log holds. The head counts as the row does, with the same fallbacks, and asks no longer
than the batch is being read: a batch the pool has no entry for leaves the head at `BATCH` and
`all of the log`.

**The log is narrowed to views** *(added 2026-09-13; a dropdown since 2026-10-01, tabs on the
head's rule before it)*: `routing`, `captures`, `classification`, `pool`, taken and let go from
**one `views ▾` panel** in the list head, beside the order, as the tag filter's are — `▸` before
each taken, the count of them on the control, `everything` at the panel's foot while any is taken,
and none taken being everything. Several may be taken, and the reading is the union of their
kinds. A view is a fixed set of the pool's own kinds and the URL carries the kinds rather than the
name — `?kind=routed,delivery-failed` — so a link somebody writes by hand reads the same way as one
of these; a view is drawn taken where the kinds hold it whole, and a kind a hand-written link named
outside every view it holds is let go with the first change. The pool does the narrowing: a page holds what it shows, where
a shell sifting the page after the read would page over rows it then threw away. What arrives at
the head is held to the same kinds. A view composes with a subject.

**What has happened since goes to the head of the page** *(added 2026-09-09)*. The shell already
reads the action log on its own tempo for the status line to speak from, and the log was the one surface
that did not listen to it: a page read on arriving stayed the photograph it was taken as, and
seeing anything new meant reloading. It listens now, and what arrives is put above what is drawn.
**Newest-first only** — read oldest-first the walk starts at the oldest entry and what just happened
belongs past the end of a walk nobody has finished, where the walk itself will bring it. More
happening between two asks than a page holds is not a head to add: the whole reading is stale, and
it is read again from the top — **on the same rule, and so newest-first only too**. Oldest-first
nothing went stale, the walk growing towards the news rather than away from it, and ten walked
pages are not the shell's to throw away for a burst at the far end.

**A gap opens where more than half a day passed** between a row and the one before it in reading
order — the index's gap, one fixed size whether a day or a month passed — so time passing is seen
without being read.

**No count.** *(2026-09-14; `N shown` sat in the head until then.)* A refusal is drawn in the head,
in alarm, since it is what the read has to report; a pool that never answered is not one: the
reachability mark already says *offline* once, for the whole shell, and no surface repeats it.

`/docs` is the daemon's own page, a vendored Swagger UI, and is left alone: restyling somebody
else's application is not this design's job. Settings marks the two apart — one of this shell's
routes, and one the browser leaves for.

### Content

A **note** renders as CommonMark, collapsed and opened — that is what
[standards.md](../standards.md#payload-types) says a note is. Its attachments are drawn around it
in slot order, each by its own media type *(amended 2026-10-07; all were drawn above it until
then)*: **the first two pictures are drawn above the words**, bounded so a tall one cannot swallow what holds it, **keeping their room before they arrive** where the pool has measured them, at their own proportions within the bound, and fading in over it *(2026-10-08, [ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md))* — one the pool could not measure, and one this device holds the bytes of before the capture drains, still opens as it loads, and one that cannot be had gives its room back rather than holding an empty box — and **every other attachment is a
line under the words**, before any link's block — its filename in bold, which downloads the bytes,
then its size, and nothing between them but space. The media type is not said: the filename's own
extension says it, in the words a person knows a file by. **A name too long for the line is cut in
the middle** *(2026-10-07)*, its last dozen characters kept whole so the extension stays and the
size stays on the line beside it, and the whole name is the link's title, which the browser says on
hover. Where a file is being put in — the capture box and an edit — the name is whole instead,
wrapping, with the size following its last fragment rather than taking a line of its own. A third picture is a line too, so a
capture of twenty photographs does not become twenty screens. **Where a capture carries more than
one attachment, a last line totals them** *(2026-10-12)* — `3 attachments, 4.2 MB` — over
everything it carries rather than only the lines, since one line says its own size already and a
picture above says none; with one attachment there is nothing to total, and the line is left out
**unless every attachment can say its size** *(2026-10-12)* — a figure over the ones that can,
counted as though it covered them all, would be a total that is quietly short. **A short rule sets the lines off
from the words above them**, a few characters wide at the left, the way a footnote is set off —
not the full width, since a rule across the column is what a selected row's box draws and nothing
else does. With no words above, there is no rule. The record's block and the process surface read
a capture the same way. Nothing is previewed in
place but a picture: a PDF downloads, the pool serving it as an attachment rather than rendering it
([http-v1.md](http-v1.md#inline-or-attachment)). A row with no words is named in the index by its
first attachment's filename. Until 2026-10-07 the shell drew pictures and nothing else, so a note
carrying only a PDF drew as a hatched `note`. **One renderer draws every note** *(2026-09-14; the shell
showed its asterisks until then)* — and no output, which is drawn as sent (`An item has an
address`): `micromark`, which is CommonMark and
nothing more. Every element is at the one size; a heading is bold; a list keeps its marks; a code
span is in the one face. Raw HTML in the source is escaped, never rendered — the words came from a
capture, a destination or a template and are never the shell's own — and a link is kept only where
its address is `http` or `https`, on the rule the record's pointer already follows: a
`javascript:` address in an `href` is script on this origin, and the renderer's own list of safe
protocols is longer than this shell's. **An image in the source is never drawn** *(2026-12-12)*:
a picture fetched from wherever it points is a third party told that somebody opened the row, so
it is a link to its address instead, on the same rule — its alt text as the words, or the address
where there is none, and no `href` where the address is not `http` or `https`. An image inside a
link is its words alone — its own address where that leaves none, and no link where it has no
address either — and one with neither is left out. An image's address is not previewed with the
links, so a link preview never fetches it. **A line break typed is a line break drawn** *(added 2026-09-15)*:
CommonMark folds a soft break into the paragraph, so three short lines came out as one, which
nobody who pressed `enter` three times meant. The break is kept, without a paragraph's space —
`white-space: pre-line` on the paragraph — and a blank line still makes a paragraph.
**A bare URL typed in prose is a link** *(2026-09-24)*: `https://…` and `www.…` are linked by the
GFM autolink-literal extension over the CommonMark core, a `www.` address given `http://`, and held
to the same `http`/`https` rule as every other link — so an email address, which the extension
links as `mailto:`, stays text. The renderer is still CommonMark plus this one extension, not GFM:
no tables, strikethrough or task lists. A followable link in rendered prose is underlined, since
the shell's links otherwise read as text until pointed at.

**A link draws what it points at** *(2026-09-24,
[ADR 51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md))*: under a note, one ruled
block per distinct followable link, in the order written — the page's picture at the left where it
has one, then its site name (or the host), its title in bold and two lines of its description. The
whole block is the link. It is an **unfurl**, read by the daemon, never by the browser; only the
picture is fetched by the browser, from wherever `og:image` points, on the rule a capture's own
image already follows, and with no referrer. It is **automatic, everywhere a note's links appear** —
the rows on the queue and the feed, the item surface, and the process surface. **The picture's
room is kept in every state** *(2026-09-25)*, a square at the block's left whether or not a picture
comes, and a picture fades in over it once it has arrived, so the words beside it never move.
**The square holds a link mark until a picture covers it** *(2026-11-30)*: where the page offers
none, and where the one it offers fails to load, the mark stays, so the room reads as no picture
rather than as empty space. **The block keeps the body's size wherever it is drawn**
*(2026-11-30)*: on the item, whose words are larger, its four lines are still the body's four, so
its last line is never cut. A block still asking draws the host alone. **A link already answered
is drawn answered** *(2026-11-30)*: a row drawn again starts from the answer in hand, never asking
for a frame first. **A link with nothing to show folds away**
*(2026-10-01; each said so in a block of its own before it — `says nothing about itself`, `out of
reach`, `not read`)*: one whose page said nothing, one that could not be reached — by the daemon,
or the daemon by this device, which is asked again the next time it is drawn — and one the daemon
would not read, an address inside a network. The link is still in the words above it, and four
lines saying nothing about it were four lines of nothing. **A block is the same height asking as
answered**, so an answer that has something to show moves nothing. A link is asked about once per
page, however many rows name it and however often they are drawn — a link the daemon would not read
included.

**The shell's own words say `link preview`**, where the code and the docs say **unfurl**: a reader
has no reason to know the word, and the settings label is theirs *(2026-09-24)*.

**It is governed by a pool setting, not a reading preference.** The pool setting `unfurl` —
**`show link previews`** in [Pool settings](#settings) — decides it for every device at once, and
while it is off **no request is made** and no block is drawn: no placeholder says an unfurl was
withheld. A client that has not yet read the setting draws none and asks nothing. One whose copy is
stale — the daemon answers that the setting is off — reads the pool settings again, and every block
goes. **Offline, no block is drawn and nothing is asked** *(2026-11-27)*: every one would ask, wait
and fold away, moving its row each time it is drawn. They come back once the pool answers.

A payload type this shell cannot draw **says so by name** and stays taggable, archivable and
routable, since none of those need to understand the content. An item never becomes an invisible
row, and adding a renderer later is additive.

### Installed on a phone

*(2026-11-25, [plan](../plans/installable-shell.md))*

**The shell can be installed** from a browser that installs web apps. It runs standalone, with its
own icon, name and window. It is the same shell, served by the same daemon from the same origin:
installing changes where it opens from, not what it is or how it reaches the pool. The daemon has to
be reached over HTTPS for a browser to offer it. **Its splash is the icon's grey** *(2026-11-30)*: the
manifest's `background_color` is the icon's own `#e9e6df`, in either theme, there being no dark
variant of it. On Android the browser draws the splash and sets the name under the icon in the
system's face, not the display face, and nothing the shell says changes that.

**It opens without the daemon.** A service worker keeps the shell's own files: the build, the faces,
the icons and the manifest. **Every page is drawn from those, at once** *(amended 2026-11-26)*:
opening waits on nothing over the network, so a capture can be typed the moment the shell is up,
however slowly the daemon answers or whether it answers at all. Before anything is kept, on the very
first visit, a page is the daemon's. Where the daemon does not answer, what the shell shows is the client's store, with the status line saying `offline`, as it would for a
daemon that went away while the shell was open. **Who is signed in is the last answer the pool gave
this device** *(amended 2026-11-25, and 2026-11-26)*: kept on the device, it is what every start
draws from until the pool answers — the queue the store holds, the capture page, and captures held
to send. A daemon that hangs rather than refuses is not waited on. **With nothing kept, nothing is
waited on either** *(amended 2026-11-27; the shell waited before)*: the shell draws what the store
holds and takes a capture, and the drawer names nobody until the pool says. Sign-in is drawn only
on an answer that nobody is signed in, the pool's own or the one kept. The pool's own answer
replaces it whenever it comes.

**Signed out, the installed shell still captures** *(2026-11-27,
[plan](../plans/offline-first-start.md))*. Its capture page is open behind the sign-in, and says
over its bar that what it takes is held until someone signs in, and stays drawn after each
capture, ready for the next, rather than going on to a queue that would be the sign-in. A capture
made there waits in the
outbox as one made offline does, and is sent once a session opens, **whichever account opens it**:
nothing on the device says whose it was, and a note sent to the one account a pool usually has is
better than a note lost. Every other page still draws sign-in and nothing behind it. A shell in a
browser tab captures only signed in, as before. **A build being replaced keeps its files** until
the one after: a page still drawn from it asks for what it has not loaded yet, and offline nothing
else could answer. The worker keeps nothing the pool says. `/v1` and
`/docs` go to the network, or fail, as they would without it. So an image not captured on this
device does not show offline.

**The installed shell offers a Capture shortcut** *(2026-11-26)*, straight to the capture page,
where the launcher shows a web app's shortcuts: on Android, a long press on the icon, from where it
can be put on the home screen as an icon of its own; on a desktop, the taskbar's or dock's menu.

**It is offered in the system's share sheet**, where the platform allows. On Android that is Chrome,
once the shell is installed. Text, a link or files shared from another app open the capture page,
with what was shared **added to the end of the draft**, as a capture put back is: words after a
blank line, files after the files already held. Nothing is overwritten and nothing is captured. The
person sees what arrived and captures it, or not, and the line over its bar says `Added what was shared,
at the end.` **A shared file is kept on the device until the capture carrying it is sent**, removed
from the draft, or the draft is cleared *(2026-11-25)*: the draft's own attachments are memory and go
with the page, and a share is a page load — the next share, or Android closing the app behind
another, would otherwise lose the last one's files. A share that cannot be held still opens the
capture page, which says `Could not take what was shared.` over its bar. **Only a page shares**: a post to the
share target from a frame inside another site is refused, as it could only be one nobody saw. The capture's source is the shell's own; the share
sheet delivered the words and did not write them. A share that repeats itself, a link given both as
the text and as the url, or a title that is the text, adds each part once.

**A new version is offered, not forced.** The shell looks for a newer build of itself when it comes
back into view, and the worker fetches and keeps one it finds, in the background *(2026-11-26)*.
Once it is kept, the status line says `new version` and offers **Reload**: a reload draws from what
is kept, so a build not yet kept is not one to offer. Without a worker, as in development, a newer
build is offered as soon as the daemon serves it. The
shell does not reload on its own while anything is unsaved: the next move to another page that has
nothing to lose loads the new version instead of moving within the old one; back or forward loads it
where it went, without a step added to history. **Reload waits for attachments held** and says so —
`the reload waits for the attachments held: capture or remove them` — and asks first about an edit
with changes.

**Back closes what is open before it leaves.** On Android, back and the back gesture close the
innermost sheet, dialog or drawer, and the page stays where it was. **On the route, back takes a
step back** *(2026-11-26)*, as the bar's Back does, and leaves the route only from its first step;
the steps are not entries in history, so routing has none to unwind. Both go through the browser's
close requests, which Firefox for Android does not send; there back leaves the page. With nothing
open, back walks history as it always has.

### Tokens and themes

Every colour, face, size and spacing step is named by **role** in one `@theme` block in
`styles/tokens.css`. Components name roles; no component names a value, and the gate in
`tokens.test.ts` fails the build on one — a hex, a colour function, a `dark:` variant, a font
family, a Tailwind palette colour, or any of the roles the shell used to have and no longer does.

**The roles, as of 2026-11-13** ([ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)):

- **Surfaces.** `paper`, white, for what is read; `ink` on it. `off`, beige, for what can be
  pressed, with `off-line` for its edge and `off-down` for it pressed. `band`, grey, for a heading
  over a group of rows. `rule` for the rule between regions, which is grey and not ink.
  *Amended 2026-11-18*: `edge` for a field's edge, and `off-line` darkened, both to 3:1 against
  the page as a control's boundary must be. A row has its own tints, `hover`, `picked` (opened,
  or selected for the keys) and `chosen` (selected for a batch); a row never takes `band`. Dark's `off` is warmer and lighter than its
  `band`, so what can be pressed and what heads a group differ there too.
- **The box grey.** `tag`, `tag-line` and `tag-ink`, for what is under way and for a state's box:
  "Routing by Todo", "On its way", a tag.
- **Meaning.** `signal`, green, for delivered or available and nothing else. `danger`, red, for
  failed, rejected or destructive. `muted` for a secondary line and for what cannot be taken.
  `veil` behind a sheet or a dialog. `chip`, the one chip grey left, for the + button.
- **Faces.** `font-display`, Syne, for headings, bands and titles. `font-text`, Arimo, for
  everything else.
- **Sizes, five, by role.** `text-title`, `text-weekday`, `text-body`, `text-time` and
  `text-small`, each with its line height; `text-read` *(2026-11-18)*, a step larger, for an item
  read on its own. `tracking-caps` stays for a label the old views still
  draw.
- **Spacing.** `gutter`; `time`, the time column; `words`, where a row's words start; `bar`, a
  header or a docked bar; `stuck`, where a held day heading sits, its rule on the header's; `target`, the
  least a target is on a phone; `icon`, `fab` and `thumb`; `menu` and `menu-rail`, the menu as a
  column and as a rail of icons; `panel`, a side panel; `measure`, `read` and `prose`. `radius-control`
  and `radius-tag`.
- **Breakpoints, two.** `wide` at 900px, below which every piece is drawn in its phone's form,
  and `full` at 1200px, from which the menu is a column rather than a rail. They are in pixels,
  since they are the window's width and not the type's. `lib/breakpoint.ts` holds the same two for
  the pieces that are a different component at each width, and reads them reactively. The old
  `narrow` (44rem) is folded into `wide`.

The old register's widths (`rail`, `rail-narrow`, `rail-time`, `day-head`, `gap-time`, `status`,
`tag`, `tag-line`) are kept only until the views that use them are redrawn.

**Durations are the one scale named by magnitude** *(2026-09-25)*: `duration-short` for what
opens in place, `duration-long` for what enters, leaves or moves across, `ease-motion` for what
travels and `ease-fade` for what changes in place — a fade, a colour, a weight — even at both
ends, since a fade on `ease-motion` is most of the way there in its first frames and reads as a
snap on the way in. `duration-turn` is one turn of the spinner *(2026-11-13; `duration-step`, a
beat of the asking mark's stepping squares, went with them)*. What uses which is decided by how far
a thing moves rather than by what it is, which is why these alone are not roles. The durations are
zero under `prefers-reduced-motion`, and the spinner stands still, so a reader who asked for
stillness gets it from the one file; the gate fails a duration, delay or easing named anywhere
else.

**Dark is rough** *(2026-11-13)*. Every colour role is a `light-dark()` pair, and dark is each
role inverted: ink and paper swap, beige, the band and the box grey go dark, the red and the green
are lifted to read on black. It is there so every view works in it, and it is not designed beyond
that; the developer gives feedback on it once it is built. *(2026-11-24, after that feedback.)*
Dark's beige is lifted and warmed and its band lightened, so what can be pressed and a heading do
not read as one grey.

**Which palette is on is the reader's**, chosen in settings under *Appearance*: `auto`, `light`
or `dark`. `auto` is the browser's own answer and the default, because it is the only one that can
be right before a person has said anything. The choice is remembered and applied **before first
paint**, or the page shows one palette and corrects itself in front of the reader.

### Visual direction

*Settled 2026-11-13 in [ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)
and, for a wide window, [ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md),
against the design in [`docs/design/mobile/`](../design/mobile/) and what was settled with it in
its [DECISIONS.md](../design/mobile/DECISIONS.md). Where this section and the design disagree,
DECISIONS.md wins, then the drawings.*

**Drawn for a phone first.** Capture and triage happen on a phone, with one hand and the thumb at
the foot. Below 900px every width draws the phone's views. At 900px and wider the views are the
same, and a handful of pieces take a wide form; a piece that differs by width is one component
with two forms, chosen by width.

**Three surfaces.** Beige is what can be pressed: every button, toggle and choice. A grey band
heads a group of rows. White with a rule is what is read: rows, records, the words of an item.
The box grey is kept for what is under way and for a state's box. A plain label is enough for a
single field; a band is for a group of rows.

**Blocks.** The pieces are in `components/primitives/`, each with its phone form and its wide form
where it has one:

- **An action bar** (`blocks/ActionBar`, `blocks/BarAction`) is beige and docked at a page's foot
  under a rule. The main action is a wide filled block in ink; the others are an icon over a word,
  with no box. When wide it stays at the foot of the pane it acts on *(amended 2026-11-19; it was
  a toolbar at the head)*, each action an icon beside its word and the main one at the right, and a
  button with a key says it in its tooltip ("Manual (m)"). The route page's item has its Discard and
  Manual at its foot, level with Route at the foot of the steps.
- **A main action that cannot be taken yet** stays in its place, dashed, and the ruled line over
  the bar says why ("Pick a destination to save."). Pressing it does nothing. **Any other action
  that cannot be taken** is greyed as a disabled one is, and says why in its title — Manual on the
  item's bar and on the route page while the pool is out of reach, "pool out of reach"
  *(2026-12-05; on the route page it was only a shade lighter than a live one, and on the item's
  bar greyed with nothing saying why)*.
- **One choice of a few** is a segmented row (`blocks/Segmented`), the chosen part filled. It is
  a radio group: one part in the tab order, the arrows moving the choice *(2026-11-24)*. Every
  box, toggle and dialog way is 44px tall on a phone and 36px when wide.
  **Choices that can all be on** are boxes of their own (`blocks/Toggle`), filled and ticked when
  on. **A long choice** is radio rows (`blocks/RadioRows`), each with a line saying what it does
  where it needs one.
- **An action standing alone in a page**, and every other button, is a beige box (`blocks/Box`),
  red words in it where it is destructive.
- **A band** (`blocks/Band`) heads a group of rows: grey, ruled edge to edge, the display face,
  lower case.
- **A sheet** (`sheets/Sheet`) rises from the foot over a veil on a phone. When wide it is a panel
  at the right, or a dialog in the middle for a quick choice. It closes by its ×, by `esc` and by
  a press on the veil.
- **A dialog** (`sheets/Dialog`) is for what needs an answer before anything else: losing changes,
  a delete that loses something. Its first way keeps things as they are and has the focus.
- **Under way** is the spinner (`marks/Spinner`); **waiting to send** is the dot (`marks/Dot`).
  The stepping squares and the turning quarter went on 2026-11-13.

**Type.** Syne, upright, at one weight, for headings, bands and titles; Arimo, which has Arial's
metrics, for everything else. Five sizes, by role. Both faces are self-hosted from
`static/fonts/`, with their licences (SIL OFL 1.1), and served beside the app, so they are exactly
as offline as the app. **Faces are asked for in the page's head and never swapped in**
*(2026-09-25)*: a fallback laid out first and replaced would move every line on the page once.
**The root no longer grows with the screen** *(2026-11-13; it grew from 350px to 1200px since
2026-10-02)*: the five sizes are the scale, and a wide window spends its width on a second pane,
not on bigger type.

**Colour.** Ink on white is the ground. Green means delivered or available and nothing else. Red
means failed, rejected or destructive. Anything under way is grey, with a spinner. Offline is not
a failure, and is said in ink.

**Icons with words.** Every state and every action has words; an icon only supports them, and is
hidden from a reader where a word is beside it. An icon that is a button alone carries its own
label. The set is Carbon, with Tabler's route icon and a few drawn glyphs (a circle and a ticked
circle, refresh, a lock, a cloud struck out), kept as one sprite, `primitives/icon/notemap.svg`, drawn once into the page so an icon first
drawn while the pool is out of reach is there all the same, and named by role in
`primitives/icon/Icon`.

**No dots as separators.** Words or space do the job: "Rejected by Vault in projects/", "todo.md
in Vault".

**Focus is visible**: a 2px ink outline, offset, on whatever has the keyboard's focus.

**The page's width does not depend on its length** *(2026-09-25)*. The scrollbar's gutter is kept
whether or not the page scrolls.

**Motion.** Movement says what changed, and never delays a press or the next read; everything is
still under `prefers-reduced-motion`. The transitions the pieces share are in `lib/motion.ts`:
`fromFoot`, a sheet rising its whole height; `fromSide`, a panel or the drawer coming in from its
side; `fade`, the veil behind a sheet or a dialog, the line over a bar; `rise`, a dialog; and
`leave`, a row going out sideways while the rows below close up behind it, half the time each.
**A control fades into its state** *(2026-11-23)*: every button, link and option — chosen, taken,
pressed, hovered, the page being read — changes colour over the short duration rather than
snapping, a selected row's tint and a filter's box with it; and **a segmented choice's fill slides**
from the part it stood under to the one chosen, arriving where it is first drawn rather than
sliding there. **What a read brought never moves** *(2026-09-25)*: a page, a re-read, a turned order, the pool's
first answer over the cache. Only a change moves — a decision let go, a capture, an item heard
about, a row processed elsewhere — so the reader's eye goes to the one thing that changed.

*What was here before* — one face at one size, ink on white with no grey, a rail of metadata beside
every row, rules and columns doing all the work ([ADR 46](../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md),
2026-09-14) — was drawn for a desk and narrowed for a phone, and is superseded. The views not yet
redrawn keep their structure in the new tokens until their phase of
[the phone-first plan](../plans/phone-first-shell.md) lands.

## Constraints

- SvelteKit, Svelte 5 and Tailwind v4, static build, served by the daemon from its own origin. No
  new framework, no CSS-in-JS, no component library.
- **The service worker never answers for the pool.** It keeps the shell's files and holds a share
  until the page takes it. Anything under `/v1` or `/docs`, and anything from another origin, passes
  through untouched. The client's store is where the pool's state lives offline, and there is one.
- **The shell holds no domain logic.** Anything this design implies that the client does not expose
  is a change to `@notemap/client`, made deliberately, not a rule smuggled into a component.
- Tokens live in `apps/ui/src/styles/tokens.css` as `@theme`. The global stylesheets sit together
  under `apps/ui/src/styles/` — the roles, the shared `@utility` patterns, and the base layer — and
  `routes/layout.css` is the import list that pulls them in. `tokens.css` is the one file allowed to
  name a value, and the gate exempts it by that path.
- The queue is one scrollable, paginated list. Nothing navigates away to process an item.
- The composer describes only the chosen destination; the tag line describes, as it opens, every
  destination a trigger tag would ask about *(2026-12-09; `describe()` was thought to hang, and
  never leaves the daemon)*.
- There is no count of the queue and none is invented.
- Tests live beside components and assert what the shell draws, enables and disables — the existing
  suite in `apps/ui` is the floor, not the ceiling.

---

## Prior decisions

- **A dialog asks before an edit with changes is left.** *2026-09-27.* The shell has no modal
  workspace — processing left one for a surface of its own
  ([ADR 46](../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md))
  — and this is not one: a question with two answers, asked where the person is. Weighed first,
  in one session: **a hold**, the edit refusing to be left, which nobody could tell the reason for;
  **a draft kept per item**, marked on the row and surviving a reload, which needed a word for the
  row that read neither as a tag nor as something saved, and a row drawing one text while
  sending another; and **the question in the row's own foot**, which arrives on a row the person
  may have scrolled far from.

- **No skeletons, and no grey to draw one.** *2026-09-25; superseded 2026-11-23, below.* A placeholder shaped like a typical
  answer was weighed for the waits the asking mark now covers, with a grey admitted to fill it.
  Declined: the cache draws the queue, the feed and an item before the pool answers, so an empty
  surface is a cold cache or a question the cache never holds — a description, a preview, a
  browse — and most of those are over before 250ms. None of the answers has a shape worth guessing
  — a row is a line or forty, a picture or two unfurls — so a skeleton guessing wrong moves the page
  when the answer replaces it, which is what it was for. And grey went on 2026-09-14 for reasons a
  rarely-seen state does not outweigh. What a skeleton is for, where it is right, the shell already
  has without one: the unfurl block's fixed four lines, and the preview's five.

- **Skeletons where there is nothing to draw.** *2026-11-23, superseding the above.* Measured on
  a production build, the surfaces did settle: a list read cold went from the mark's one line to
  its rows in a jump, the log's foot stood and then folded, and every routed row on the feed grew a
  line as its records came, one row at a time, over the network. The earlier reasoning held where
  the cache answers, so nothing changes there; what it did not weigh was a phone on a slow link,
  where the cold read is the first thing seen and the records are never cached. The grey it lacked
  is the box grey now in use. A skeleton guessing wrong still moves the page, so it guesses only
  shapes that do not vary: the register's rows below the head, and a place's one line.

- **A held row is released by selection, not by a clock.** *2026-09-08; retired 2026-09-14: the
  queue holds no processed row now that processing is a surface which moves on to the next item,
  and a processed item is seen on the feed.* A processed row used to
  hold its place for 1200ms, which is the length of a departure and no use for a decision: routing
  the same capture to a second place meant finding it again in the feed. Tying the hold to the row
  being open makes it exactly as long as somebody is looking, and costs nothing, the register
  already holding one open row at a time.
  Rejected: **a longer timer**, which is arbitrary against both jobs and reads as a row that will
  not leave; and **holding every processed row until the surface is left**, which draws a session's
  whole trail on a surface whose job is to reach zero, and would keep the drained queue from ever
  saying so. Also rejected, and further back: a **mode or filter** on the queue that includes
  processed items, which would make it something other than the pool read as the unprocessed ones
  ([core.md](core.md#the-queue)). At most one held row is transient shell state and no read claims
  it. What the queue cannot answer — *what did I process today* — is the log's question.
- **One way out of the queue.** *2026-09-05.* `route`, `done` and `archive` were three controls of
  unclear rank, drawn as siblings, which asked a person to know the shell's vocabulary before they
  could act on an intent that is single: *this is finished with, and here is what became of it*.
  Collapsing them puts the vocabulary where the decision is being made instead — the composer's
  first step, which already asks exactly that question.
  What it cost, and what was accepted in exchange:
  - **A gesture.** Discarding noise was one press and is now two. It is paid for by `discard`
    acting when it is taken, and by an `undo` in the status line for the accident that buys.
  - **An invariant.** The composer had to start opening with the pool out of reach, or the queue
    would have had no way to drain offline — archiving being the gesture that survived. The
    reasoning that the composer's tag chooser "exists exactly when routing does" went with it.
  - **A consistency.** One list in which taking most entries advances and taking one acts. The
    alternative was three gestures for the queue's commonest act, which is worse on the surface
    this shell is designed at.
  Rejected: folding `copy`, `edit` and `open` in as well, which would make `process` mean *do
  something with this* rather than naming a decision; and drawing `unarchive` as a `restore` entry
  inside the composer, which would make one door mean both leaving the queue and returning to it.
- **The item surface is the row, opened.** The queue is specified as one list a reader works
  freely, and an item route would cost them their place on every item. One design serves the list
  and the processing surface, and routing records and lineage get somewhere to live without the
  collapsed row accreting controls.
  *Amended 2026-09-03.* There is an item surface now, and the reasoning above is what shaped it
  rather than what it overturned: the row is unchanged, the way in is an action rather than the
  row's own body, and the place a reader had is kept by both surfaces while they are away from it.
  What the row cannot hold is what earned the address — an argument object, a pointer, and the
  delivered content that is coming — none of it triage.
- **Settings is not a register.** *2026-08-24; superseded 2026-09-16, phase 6 of
  [shell-redesign](../plans/shell-redesign.md).* It inherited the two-column layout because
  everything did, and paid for it: a label gutter down a page whose content is already
  label-and-value, and a fold control on a page with nothing worth reading without its left column.
  One column at a narrower measure says "different kind of page" without a second type size.
  What changed it back: the rest of the shell had, by then, become the register this reasoning was
  reacting to — a rail and a body, `9rem` facts, a row that asks and answers the same way everywhere
  else. Being the one page built differently had become the thing that read as a different kind of
  page, not the narrower measure. The menu takes the rail's place; the measure narrows with it.
- **Green is a result, never an intention.** *2026-08-24.* The first draft put green on
  `add a destination` and red on `delete`, which made red mean danger here and *the action* on the
  queue, where `capture` and `route` wear it. Spending green on what came back instead leaves the
  accent doing one job on every surface, and leaves the creating affordance in ink — which is
  honest, since pressing it has produced nothing yet.
- **The destination list is the connectivity probe.** *2026-08-24.* `/v1` has no route whose only
  job is to answer yes, and adding one to learn what a read already proves is a route to keep
  forever. Reading the destinations answers both questions at once and refreshes the page while it
  is at it.
  *Superseded 2026-09-02.* `/v1/health` is that route and has been since
  [client-minted-assets-and-health](../plans/client-minted-assets-and-health.md); the client has
  been probing it every ten seconds all along. The row was holding a second notion of reachability
  and drawing "unasked" beside a chrome that already knew, which is the cost this reasoning did not
  foresee: the objection was to *adding* a route, and by the time it was written one existed.
- **The rail is one column, not two jobs.** *2026-08-24.* The left column used to be a stamp
  collapsed and a label gutter opened, which made it dead space on every row a reader was only
  scanning. Carrying the same metadata whether a row is open or shut costs nothing at a desk, gives
  the reader something to scan by, and makes opening a row an addition rather than a change of
  subject. Furling is the answer to the reader who wants the prose instead, and is cheaper than a
  second layout.
- **Routing is a modal, not a panel beside the row.** *2026-08-24; superseded 2026-09-14 by
  [ADR 46](../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md):
  routing is a surface of its own.* The panel was answering "the
  item must stay on screen", and it charged the whole shell for it: the register reserved a second
  column, the row reserved a measured height, and the page widened whenever one opened. A modal
  names the capture it is about instead, which is the part of the row the decision actually needs.
  What is lost is the item being readable beside the choice; what is bought is that nothing in the
  register has to know a composer exists.
- **Routing escalates out of the row into a composer.** *Superseded in part 2026-09-14: the
  escalation holds, the panel beside the row does not.* Routing is composition, not selection, and
  a flat control set hides the dependency between its parts. It is also the only irreversible act
  in the shell, so it is the one that earns a deliberate surface — which is what "fast capture,
  deliberate processing" already asks for. The composer sits beside its row rather than over it, so
  the item never leaves the screen. **The row's height is the contract**: the panel is out of the
  row's flow, so the row reserves the measured height and the register's second column reserves the
  width. A composer wider than one panel, or open on two rows at once, is outside what that
  arrangement holds.
- **Red is spent on failure and destruction, not on structure.** *Narrowed 2026-09-14: it left the
  primary actions and the links too.* An earlier version made red the line-work. At five separators
  plus a spine it stopped meaning anything; ink carries structure and red is reserved for what has
  gone wrong or cannot be undone.
- **Unreachability is stated once.** Forty rows repeating one global fact is noise; the fact is
  true of the shell, so it lives in the chrome.
- **Pending and refused are drawn differently.** They shared a red row and a shape until
  2026-08-26; pending is self-healing and ordinary, refused is terminal until a person acts, and
  painting them alike teaches the reader to ignore both. Pending is now muted ink in the rail and a
  refusal keeps the accent.
- **No counts.** The API has no total to give, and a number meaning "how much I fetched" will be
  read as "how much is left".
- **Semantic tokens, one theme mocked.** A second full palette is a second design pass; role names
  make it a definition instead.
- **Capture time is the row's title.** It makes the list read as dated entries and gives the row a
  hierarchy that five equal grey lines do not.
- **Unknown payload types are named, not hidden.** A watched folder or another client can put any
  payload type in the pool; an item that renders as an empty row is worse than one that says what
  it is.

---

## Open questions

- [ ] 2026-10-14 — **`as` goes where the line forecasts `create`.** A field beside the line is
      dropped where the surface knows a new note is being made, on the reasoning that the only
      such field was the heading. `as` applies either way, so a task cannot be filed from the
      composer into a todo list that does not exist yet. This is the "second such field" the rule
      above said would need a schema hint; a template can still carry it.

- [x] 2026-08-19 — **Where known tag names come from.** Answered 2026-08-20: `GET /v1/tags` reads
      the tags in use ([http-v1.md](http-v1.md#the-tags-in-use)), the client holds the whole set,
      and the chooser filters it as the person types. The derivation from the client's cache was
      the rejected half: it is right only for the items that happen to be loaded.
- [x] 2026-08-19 — **Which markdown library, and whether captured markdown is sanitised before
      rendering.** Answered 2026-09-14: `micromark`, chosen by the developer for being CommonMark
      exactly and small, with raw HTML escaped and links held to `http`/`https` (`Content`, above).
      `@tailwindcss/typography` is not used; every element is at the one size and the few rules
      are the shell's own.
- [x] 2026-08-19 — **`/log` and `/docs` remain in the daemon's own visual language.** Answered
      2026-08-25 for half of it: `/log` is drawn in this language, restated in the page because it
      loads nothing from anywhere but the daemon, with a test holding the copy to `tokens.css`.
      `/docs` is a vendored Swagger UI and stays as it is. **Answered again 2026-09-02**, the other
      way: `/log` is not the daemon's page at all any more, so there is no copy to hold and no
      second language to keep in step. `/docs` is unchanged, and the answer for it is the original
      one ([ADR 29](../adr/0029-the-action-log-is-a-shell-surface.md)).
- [x] 2026-08-19 — **Nothing can enumerate a destination's folders.** Answered 2026-08-31: the
      destination port gained `candidates`, asked about a field rather than a path
      ([ADR 26](../adr/0026-a-destination-can-be-asked-what-an-argument-could-hold.md)), and the
      composer draws a browser for any field whose schema carries `x-notemap-candidates`, one scope
      at a time rather than as a refreshed enum.
- [x] 2026-08-19 — **A pending operation has no visible mark.** Answered 2026-08-24: the bar says
      `N waiting`, counting the outbox operations that have not drained and never a refusal, which
      has the corner to itself. It says nothing while there is nothing, since pending is ordinary
      and heals itself. Per-row was the rejected half: the fact is about the outbox, and forty rows
      repeating it is the noise unreachability was already spared. *Amended 2026-08-26*: the row
      gets one after all, in the quieter idiom. The noise argument holds for a fact true of the whole
      shell, which unreachability is and this is not: `N waiting` and the row's mark answer different
      questions, and neither answers the other's.
- [x] 2026-10-09 — **Whether Safari holds a reader's place when a row arrives above it.** It does
      not: tried on a phone the same day, the page moved. The shell now holds the place itself
      ([above](#draining)), which Chromium with its anchoring turned off was measured to keep
      still on every frame. ([plan](../plans/live-arrivals.md))

---

## Acceptance criteria

- On the feed read `latest processed`, routing a row moves it to the head once the selection leaves
  it, and a reload at `/feed?by=processed` reads the same way; the queue's chooser offers no key.
- `/feed?state=routed&state=archived` draws only rows that were routed or discarded, the control
  reads `filter 2 ▾`, and the queue's panel draws a source band and no state or destination band.

- An unfurl arriving, or failing, moves nothing on the page: the block is the same height asking
  as answered, and its words stand in the same place with a picture as without one.
- While the pool setting `unfurl` is off, or before it has been read, no request to `/v1/unfurl`
  is made and no block is drawn.
- A bare URL typed in prose is a followable link; an email address is not.
- The whole design is legible and operable at 375px wide, with the rail intact, and no surface
  requires a second layout to be usable at a desk.
- Furling the rail leaves every row still openable and every action still reachable.
- The composer is dismissable without reaching for the mouse, and nothing in the register moves when
  it opens or closes; `esc` on a settled composer gives the step back rather than closing it, and
  a control that consumes `esc` for itself does not also step the decision back.
- A queue row can be told at a glance to be a revision, to be archived, or to have work not yet
  drained, without opening it and with the rail furled or not.
- A row's capture time is the first thing read on it.
- A text capture containing a heading or a list renders as a heading or a list, not as its
  characters.
- A capture whose payload type the shell does not know is visible, names its type, and can still be
  tagged, discarded and routed.
- A surface drawn from the client's cache is drawn as itself, with nothing above the rows to say so;
  a queue holding three cached rows does not read as a queue nearly drained.
- With the pool out of reach, a surface with more to read offers no `load more` and says in its foot
  why, and offers it again once the pool answers.
- Scrolling the feed, the queue or the log to within a screen of its foot reads the next page
  without a press, and a failed read is not retried until somebody asks.
- Nothing leaves the status line while the pointer is over it or focus is inside it, its panel
  included, and no notice ever has to be dismissed: each goes on its own and stays in the panel.
- The status line is on every surface: it says the newest live notice in a few words, `N pending`
  while this device holds unsent work, the queue's count once the pool has answered, and whether
  the pool answers; `notices` counts, in the accent, what went wrong since the panel was last
  opened. Below `wide` its counts are numbers and marks.
- A delivery the pool will retry reads `retrying: …` without the accent; one that ended reads
  `routing failed: …` in the destination's own words, and its code and place are in the panel.
- The panel opens on a press or `n`, closes on `esc` or a press outside, lists this session's
  notices oldest first with the newest nearest the line, and lists what is in flight; a notice that
  has gone offers nothing.
- A picture captured with the pool out of reach draws the picture, and the same row after the drain
  draws the pool's copy.
- An item carrying only a PDF draws a line with the filename in bold and the size, no media type
  and no rule, and the name downloads it; one carrying words, three pictures and a PDF draws the
  first two pictures above the words, and two lines under them behind a short rule.
- With the daemon unreachable: the chrome says so once, no row and no surface repeats it, capture
  and tagging and editing remain operable, `process` opens and discarding works from it, and its
  destinations and `manual` read as unavailable rather than as broken.
- A refused operation is distinguishable from a pending one without reading either, is said once
  as a notice, and leaves the outbox.
- With the pool answering the status line says nothing about reachability; out of reach it says
  `offline`.
- An `undo` taken from the status line says what it did at once, and the log's copy a poll later
  adds nothing; one taken back on the row, the item or another device leaves no `undo` on the line.
- A notice raised while the panel is open slides into it at the bottom and is in view.
- Routing a queued item is reachable in two choices from the opened row when the capability needs
  no argument fields, and the modal says which capture it is about.
- Every way an item leaves the queue is behind one control, and `copy`, `edit`, `open` and
  `unarchive` are not behind it; all of them are drawn on one line.
- Discarding a queued item costs two gestures, says so in the status line, and is put back by one
  press on what the line says — and the line holds one such offer however many rows were discarded.
- `manual` is offered once: an item whose routing summary names the person still draws the entry,
  with the reason it cannot be taken, on every surface that draws a row.
- The composer is dismissable and every entry in `where` is reachable from the keyboard alone,
  including the two the shell invents and the templates above them.
- Taking a template fills the place line with what it expanded to, leaves it editable, and commits
  as the template where nothing was touched and as a plain decision where something was.
- A template whose destination was deleted is drawn in `where` with that as its reason, not removed.
- A disabled destination is not offered on the process surface; a template filing to one is drawn
  with `its destination is disabled`.
- A row being edited offers Attach, Cancel and Save in its foot, the item's editing bar; no key reaches a decision, `enter` included, and its tags stay taken on and off.
- Leaving an edit with changes by any way at all asks in a dialog naming the capture; `save` and
  `revert` answer and go on the way the leaving was asked, `esc` goes back into the field with the
  caret in it, and an unchanged edit closes silently.
- A trigger tag taken while a row is edited sends nothing until `save`, and then goes after the
  edit; an edit let go by `revert` takes it away unsent, while an ordinary tag taken meanwhile was
  sent at once and stays. `×` takes a waiting one off unsent, a waiting one alone makes leaving
  ask, and saving it with the words unchanged sends the tag and no edit.
- An edit whose capture is processed while it is open closes without asking and without a notice.
- A selected row changing height keeps its box's edges drawn throughout.
- On the queue, the capture box is selected whenever its field has the caret and never together
  with a row; `esc` then `t` opens its tag chooser, `j` selects the first row, and `k` there returns
  the caret to the field.
- The process surface says where an item has gone already on one line under its stamp, and the
  tags section's `+` is there without pressing anything.
- A change to a settled decision marks the preview as awaited before the next preview is asked.
- A notice carrying a path with no break in it stays inside the panel, the line cuts it to fit, and
  both stay inside a 320px screen.
- A tag a template declared is drawn with the template's name beside it wherever tags are offered,
  and a tag under `route/` that no template claims is drawn like any other.
- Putting a trigger tag on an item leaves the status line reading `routing <template>`, the template in bold, with the
  seconds left in its window and a working `cancel`, the asking mark once the window closes, and a
  `routed <template>` notice once the delivery lands, the route in flight gone with it.
- A trigger tag whose template cannot route reaches the person as a refusal, and the item is left
  carrying neither the tag nor a pending record.
- The Templates section draws from pool state at once, each row asking its own report; a template
  whose destination is merely unreachable draws no accent.
- A template form for a capability whose field the schema fixes offers those values to choose from
  and no box to mistype one in, while a field the schema leaves open stays typed.
- A capability that declares no folder mode is offered none, and saving against it sends `create`.
- A folder mode chosen in the form is what gets saved; opening a template to edit it draws the form
  in place of what the template settles.
- A template filing somewhere that is not a path draws its place from its arguments, with no field
  name the shell had to be taught.
- A template form for a capability the destination can be asked about offers what came back and
  fills the field with what was taken, and the field goes on accepting a pattern typed into it.
  A destination that cannot be reached leaves it typable and says so.
- A place drawn on a row holds nothing but what the destination named: a folder mode is drawn where
  it is set and never beside the path.
- Choosing a destination describes that destination and no other.
- A feed row that has been routed says so and names where it went, and drawing a page of them costs
  one read; opening a queue row that has been nowhere costs none.
- The tag field offers what the pool already carries, offers a tag used a moment ago without a
  reload, and still accepts one that is on no list.
- An unavailable destination reports its reason rather than failing silently or appearing routable.
- The queue's empty state is a designed surface, not a sentence.
- Settings is legible at one type size: a reader can tell a section from a destination from a field
  without any of them being larger than the others.
- Deleting a destination cannot happen in one press, and the reason the pool gives for refusing it
  is readable without dismissing anything.
- The daemon section reports reachable, unreachable and unasked as three distinguishable states,
  and asking costs one request that the page needed anyway.
- `/log` is reached without leaving the app, draws the same register as the queue and the feed, and
  reads what it draws through `@notemap/client`.
- A `detail` of a kind nobody has written a renderer for is still readable, and the accent falls on
  the three kinds that are failures and on nothing else.
- The log's rail holds `2026-09-02` on one line at every width.
- An item opened at its own address draws what the opened row draws, and one followed with the
  pool out of reach draws what the client holds and says that is what it is.
- Leaving the queue or the feed to read one item and coming back reads the same order at the same
  place, and the row still opens in place.
- A routing record's arguments are readable as the destination names them, and still readable as
  keys when it cannot be described; its pointer is never a link.
- A routing record says what happened to the item in a sentence, and says it by the capability's
  name only where this shell has no sentence for it.
- A routing record on the item or in the log is one line, and nothing it sent is read until it is
  opened; a pending one can be cancelled from that line.
- No surface draws an item's id or its source, and no label in a rail runs under the value beside
  it however long the label is.
- Every address this shell builds is a route id checked against the route tree, so a path that no
  longer exists fails `pnpm -r typecheck` rather than a click.
- No component in `apps/ui` names a colour; every colour comes from a token role defined in
  `styles/tokens.css`, and switching the palette requires no change to a component.
