# Spec: The web shell — the row and the item

**Status**: Implemented
**Last updated**: 2026-12-30

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### The row

**Rows are read by day, at every width**, and past a week by month and past a year by year
([ADR 73](../../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md),
[ADR 85](../../adr/0085-a-band-heads-a-day-a-month-or-a-year-by-how-recent.md),
[ADR 71](../../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)).
Each band heads a day, a month or a year ([Rows by day](#rows-by-day)). A row is ruled under, white,
and runs the width of its pane: on the left a narrow column holding its time, at `text-time`, and
its day too under a month's or a year's band; on the right the
body. **The body is the capture first**: its pictures, its words rendered and capped at the prose
measure, its other files under them behind a short rule, and a block per link, as
[Content](../shell.md#content) describes. Words clamp at ten lines, the space between paragraphs counted in that height, with a cue saying how many
more, `+ N lines`, which counts lines of words and not the space between paragraphs; the link blocks sit outside the clamp, so a long note's cue does not hide them.
A link's preview on a row is not a link: a grey box with the page's title, a line of its
description and its site, its picture beside them where it offers one. A picture whose capture has
not drained draws the bytes the client is holding, so the row looks the same before the upload as
after it. A capture with nothing this shell knows how to draw names its payload type.

**Under the capture, in the body**, are what the item carries and what became of it, in one order:
on the queue, a route in its window, in a box of the box grey — a spinner, `Routing by **Todo**, list
Next`, the seconds left and **Cancel** ([The quick route](routing.md#the-quick-route)); a delivery
turned down after its window, in red; a word for a state no record line says; the tags; the
record lines, each with the route icon and the end of the path it went to; and, when wide, Manual's
fields while they are open, where the mark's record line will stand
([Manual](routing.md#manual)). **The tags come before the record lines**, on the item as on a row
([An item has an address](#an-item-has-an-address)); the item draws no rejected line or state word
in its body, its state being the box over its bar, and says a route in its window on that route's
record line, a box of the box grey standing in where the records box is until the record has been
read. **The waiting dot** sits in the row's corner while something about the item is waiting
to send. It counts from when the earliest of that work was made, not from when the row was drawn,
so work that has already waited long enough is drawn at once.

**A delivery turned down after its window is said on the queue row it came back to**, in red under
the route icon: `Rejected by **Vault**: taken.md is already there`, or `Not delivered to **Vault**`
for one the pool gave up on. The line and the strip say the same, and the notices keep it; the row
says it for this session, the shell holding no record of a failure the pool kept none of. **A
capture the pool refused is a row at the queue's end**, kept on this device: its time, its words,
`Refused by the pool: why. Kept on this device only, until it is changed or deleted.` with the
cloud-off icon, and **Copy**, **Edit** (which puts it back in the capture) and **Delete**, which
asks first, it being the only copy. It has no item page: it is not in the pool.

**Tags are small boxes of the box grey** with their `#`; **a trigger tag is the route icon and the
name after `route/`**, everywhere — a row, the item, the filter, the offer — never `#route/…`. The
`+ tag` that adds one is a dashed box. **When wide every row keeps its tag line**, tags or none, so
the `+ tag` a hovered row offers moves nothing; **on a phone** a row draws the line only where it
carries a tag or is selected ([Marking rows for a batch](actions.md#marking-rows-for-a-batch)).
Taking a tag on and off is [Tagging](tagging.md#tagging)'s.

**A selected row** is tinted `picked`, and draws no actions under it: what it offers is reached by
its keys. What a key opens in the row is the row's own — its edit, its tag line, its Manual
fields.
**A first tap or click on a row selects it, and a second, on the selected row, opens its item**
([An item has an address](#an-item-has-an-address)), on a phone and when wide alike; when wide, the
row's time selects it in place too, for the keys. A row under the pointer when wide
offers Route beside its words, at the end of a readable measure rather than at the window's edge,
with what else [Actions](actions.md#actions) lists. After a key it offers none of it, and draws no
hover grey, until the pointer is pressed or moves: a still pointer the list moved a row under is
not where the keys are. **The row last opened** is drawn in the hover
grey when its list is come back to, so the reader finds their place; it is not selected, and
selecting or marking a row lets the mark go, the selection being the place from then on. Holding a
row selects it for a batch ([Marking rows for a batch](actions.md#marking-rows-for-a-batch)), and a
swipe routes it ([The quick route](routing.md#the-quick-route)).

**A whole cell selects the row it belongs to**, the time column and the body alike. A control
inside one — a tag, a link, a field — is worth pressing for its own sake and is not that press. The
time stays a button, and is what says a row can be selected at all; it names the whole instant to
assistive technology.

**On a phone a double tap on a row opens the item editing.** A slow double is two taps: the first
selects, the second opens the item to read. A quick one opens it with its words in the field, and
**it does so on the selected row too**, where the first tap has already opened the item: a second
tap within 300ms of the one that opened it is the double's, swallowed rather than pressing whatever
it landed on, and turns the arrival into editing. A sealed item opens editing too, since its own
surface revises it; a discarded one only opens. An index line takes the same double. A click
carries how many of them it is and the row takes only the first, so the gesture reads: select,
nothing, go, never select, deselect, go. **When wide a double click does nothing**, on a row, a
line, the item's words or the route's: `e` edits and `r` routes, and a double click on prose is the
browser's, selecting a word.

**`edit` rewrites the capture where it is read — when wide.** **A phone never edits in the row**:
Edit on a row there opens the item editing ([An item has an address](#an-item-has-an-address)).
When wide, the body's words become the field, with a ruled edge and no ring or colour from the
browser. **The caret is in the field as the edit opens**, wherever the focus was — the row's time, a
tag's `×`, `+`, a link — so what is typed after `e` is the edit's and reaches no command. It is so
on the item's own page too, and on a phone however the edit was opened, which raises the keyboard:
an edit is opened to type in. **The item's editing bar is drawn under the row: Attach and
Cancel, and Save at the right**. The row's bar and the item's are one bar. **No decision is reached while it is open** — no
key reaches one, and `enter` does not route it — but the tags are: `+`, `×` and `t` work as on any
selected row, a tag being an outbox operation of its own and not part of the edit. **A trigger tag
is the exception**: taken while the edit is open it is drawn on the row in the grey, titled and
announced `files the item once the edit is saved`, and Save hands it to the client with the edit,
which sends it only once the edit has landed
([client.md](../client.md#editing-and-the-hand-over-seal)) — so what it files is the saved words, on
the revision where the pool made one. Sent at once, it would reach the pool first and file the words
from before the edit. A Save whose words are unchanged sends no edit at all, only the tag. `×` takes
a waiting one off without sending anything, and an edit that is let go takes every waiting trigger
tag with it. An ordinary tag taken meanwhile is sent at once and stays, being classification rather
than a decision. The grey here says *not sent yet*, and the tag stays a control that can be taken
off.

**Leaving an edit with changes asks first.** However it is left — Cancel or `esc`, `j`/`k`, another
row, the capture box, another page, the system's back — an edit whose field holds something the
item does not say, or holding a trigger tag waiting for the save, stops, and a **dialog** asks
`lose your changes?`, saying `Unsaved changes to <first words>.`, with **Keep editing**, **Lose
changes** and **Save**. Save and Lose changes answer and go on with whatever was asked, the way it
was asked — the other row, the page, back or forward through history, a link out of the app. Save
attaches what has been picked before it sends, and a picked file counts as a change. Keep editing,
`esc`, a press outside it or the dialog closing any other way goes back into the field, the row
brought into view. It is a dialog because the question arrives wherever the person has scrolled
to, often far from the row. An edit left with nothing changed closes without asking. Nothing an
edit holds outlives it, picked files included, and the row always draws what the item says: Copy,
the route page and a route all read the saved words, and a row drawing unsaved ones would show one
text and send another. Leaving the tab or reloading is the browser's own question, the only one a
page may ask then. **An edit closed from under the person** — its capture processed, on this
device or another, or gone from the list — closes quietly: processing it was the person's own
doing.

**The attachments are editable there too**, any number and any kind: each one the item carries is
drawn on the side of the words the row drew it — every picture above them, as a thumbnail, and
every other file under them behind the short rule — with its `×` beside it, each list scrolling
past three pictures or five files and ruled off from the words while files lie past their shared
edge; where the files have the short rule, it spans the row instead. Opening an edit therefore
moves no file across the words, though each picture shrinks to the thumbnail's size and gains its
line. **A file attached or removed brings the row back into view** once it has grown or shrunk into
its new height, since a picture arriving above the words or a line under them can carry the row
past either edge of the screen. Attach adds files after them, as does a file dropped anywhere on
the page or a picture pasted ([Dropping and pasting](capture.md#dropping-and-pasting-files)), and
**a file larger than the pool takes is refused as it is picked**, in the status line and the pool's
words, and is not taken. **What is picked is held and attached as the edit is saved**, the way the
capture box attaches at its button — and where the box has one way of never being sent, an edit
has a remove, a cancel, a discard and a close. So the `×` on a picked file takes the file and
nothing else, and a picked picture is drawn through the browser's own handle on it rather than
through the client. Save attaches what is picked and sends the edit naming what the edit then
holds, in that order and every slot numbered afresh, uploading any fresh file on the way, and
stamps it `web`. **A save that could not be made leaves the edit open**, holding the words, and
says why on the status line: a file the pool would now refuse is removed and named, bytes that
could not be held are let go of again, and an operation that could not be recorded takes its bytes
with it. A save asked for from the leaving dialog and not made leaves that question unanswered:
the edit stays where it is, and nothing goes on towards wherever the person was leaving. The item's
own page edits the same way, its bar giving way to the same one.

**One row serves both surfaces.** The queue's and the feed's differ in what they offer and never in
what they are, so there is one of them, and what a surface hands it is what differs: a processed
row leaves the queue and is seen on the feed. **The selected row is held until the selection leaves
it**: a decision made on it — Manual, Discard, a trigger tag — takes it off the queue and leaves it
drawn where it stood, from the client's own copy, with its state and its record lines (`✓ Manual`
for a manual mark, or `✓ Vault  margins of p.12` where it said where and why, with Undo), so the decision can be looked at and taken back from the row it was
made on. **A route in its window keeps its row** too, by hand or by trigger tag, until the window
closes. `esc`, `j`/`k` or selecting another row lets a held row go, and **letting go is when it
slides out**: the selection is already on the next row while it does, and no key can land on a row
on its way out. A row leaving the list is drawn untinted while it goes, so the selected row is the
only one tinted as selected. So `D` `D` `D` does not walk the list — `D` `j` `D` `j` does — which is the price
of being able to read what one just did. **A batch holds nothing**: the rows it acts on leave or
move at once, the selected one with them, and the selection goes to the row that now stands where
it stood. **A selected row whose own copy is gone**, one the client no longer holds at
all, is not held: the selection moves to the row that now stands where it stood, or to the last row
where it stood last, on the queue and the feed alike.

**In the feed, a routed row says where it went, and no word repeats it.** The feed is the pool read
completely, so routed and discarded items are in it. A routed row carries a line per record — the
route icon and the destination, then the place, `…/2026-09-13.md` — or, for a Manual mark, the
check icon and where it went, a destination's name or the person's own words, with the note the
person wrote: `✓ Vault  margins of p.12`. It says `Manual` only for a mark by hand. **The place's
path is cut to its last segment**, prefixed `…/` where more than that came before it, so a long path
does not wrap the line into several, and nothing but a path is cut: a heading or a channel's name
holding a `/` is whole. The full place is in the element's own `title`, a hover away. **On a phone
the place is always on the second line, and when wide always beside the destination, cut**, so a place read
late, or named after it was read, does not change the row's height. **Each record's line is the
way to its page** ([The record page](#the-record-page)). Before the records are read the row draws
its summary in the same shape — a line per place it went, the place held by a skeleton while the
records are read, and a spinner ending the last line where something has not landed yet, its count
in the spinner's label ([core.md](../core.md#routing)). The feed reads a row's records once the row
has been on screen; the queue reads them for the selected row, and a row that has been nowhere
reads none. **A line for a record not yet delivered ends in Cancel** while its route in flight can
be cancelled, inside its window and while the pool retries it, and in nothing while the delivery is
being attempted — read from the same route in flight the status line draws, so the two never
disagree. A pending record this shell never saw decided offers Cancel, being one the pool may be
retrying. A mark by hand's line ends in **Undo**. A delivered one offers nothing there, being
withdrawn on its page. A withdrawn record's line says `withdrawn` after its place, the word the
item page's line ends in, so it never reads as delivered. Cancelling and undoing need the pool, so out of reach nothing offers them.
An unrouted row carries nothing, the absence being the word. **The only state words**, on the feed, are the ones
no line says, each a quiet icon and its word: **Discarded**, **Revised**, and **Revision of an
earlier capture**. A delivery that failed is the log's and the status line's to say, not the feed's.
Tags stay editable on every row in the feed, including a discarded one. Nothing is muted: there is
no fainter ink.

**The keyboard on a list** is the same keyboard on the queue and on the feed. `j`/`k` walk the rows,
moving the selection and bringing the whole row into view, gliding there unless motion is off; a
row taller than the view comes into view from its head, so its time is what is read first whichever
way it was walked to — and walking off a held row lets it go. `enter` selects the first row where
none is, and opens the quick route on the one that is; `esc` leaves the row's edit where there is
one and deselects otherwise; `f` opens the filter ([below](#tags-and-a-filter)); `v` turns the list
to the other view. Clearing the filters is a command too, with no key. The selected row adds every command
its item offers
([below](actions.md#a-command-is-what-a-key-and-a-button-both-reach)): `r` route, `m` manual, `D`
discard, `u` undiscard, `e` edit, `c` copy, `o` open, `t` the tag chooser. While rows are marked `r`,
`m`, `D`, `u` and `t` are the batch's ([Marking rows](actions.md#marking-rows-for-a-batch)). A
command with a refusal has no key. The one key with no button is `l`, which follows the first link in
the item's words in a new tab: it is published like the rest, so [the command palette](actions.md#the-command-palette) lists
it, and an item whose words hold no link has no `l`. On the queue the capture box is the row above the first
([above](capture.md#capture-is-the-head-of-the-queue)): `k` off the first row goes into its field,
and `j` from the box is the first row.

**Discard is the one deed shift guards.** `D`, not `d`: it is the only key here that sends an item
away, and a capital is one deliberate press rather than a different gesture. Nothing else is
guarded, the `undo` a decision offers being what makes the rest cheap to take back.

**The index is a second view of the same list**, chosen in the filter as Rows or Index, or by `v`,
carried on the URL as `view=index`, and remembered as one choice for the queue and the feed. It
reads under the same bands as the rows do: one line per item, its time (with its day before it
under a month's or a year's band), the first words
cut with `…` — or, where there are none, its first file's name, `picture` or `attachment` — and its
tags at the right, dropped below the wide breakpoint. **The selected line opens into the whole
row**: the same row the rows view draws, with its tags and its edit, growing out of the line where
it stood rather than sliding in, and shrinking back into it when the selection leaves. Everything
the selected row answers in the rows view it answers here — `enter` routes, `e` edits, `t` tags;
`j`/`k` walk the lines; on a phone a double tap on a line opens the item editing. An index line
swipes as a row does ([The quick route](routing.md#the-quick-route)).

#### Rows by day

**Each band is headed once**, before its first row in whichever order the list is read. How much
of the calendar a band heads depends on how long ago it was, on the reader's own calendar:

- **A day, for the last seven days**: `today`, `yesterday` or the weekday in the display face,
  then the date, then how many rows the day holds in a circle at the end.
- **A month, for this month and the 11 before it**, whole months: the month in the display face,
  `november`, with its year where it is not this year's, `november 2025`, then the count.
- **A year, before that**: `2025`, then the count.

The bands move at the reader's midnight, with no reload: a row a week old leaves its day's band
for its month's. The band holds under the header while its rows scroll beneath it, and comes and goes with the
rows it heads: the last row of a day leaving takes the band with it. **A band held under a later
one is hidden** rather than left to show at an edge. A row walked to by `j`/`k` stops clear of the
band and of the header above it, and clear of the status line at the foot. **Under a day's band
the row keeps only its time**, the band having said the day. **Under a month's or a year's band the
row says its day**: the month's letters and the day of the month, `SEP 03`, in capitals in the display face,
over the time. On the index the day and the time share a line. Read aloud, the stamp is the whole
instant, `2026-09-03 07:02`, under any band. **The first row of a band lays its top edge on the
band's rule.** The feed read by when items were processed is headed by when each was processed.

#### Tags, and a filter

**The filter is a sheet, or a panel at the right when wide**, opened by the header's filter icon,
which counts what the filter holds, or by `f`. It holds, under plain labels:

- **Order**: Oldest first or Newest first; on the feed also When captured or When processed. Each
  is held while the list is read again, and greyed only once that read has taken longer than
  400ms, so a press elsewhere in the panel does not flash it.
- **View**: Rows or Index.
- The **bands** of [a filter by state, destination and source](#a-filter-by-state-destination-and-source).
- **Tags**, found by typing into a line, and the trigger tags apart under **Templates**.

Every option that can be on is a box, filled and ticked when on, with its count beside it. Its foot
is **Reset**, which takes the whole filter off at once and is off while nothing is on, and **Show
n**, n the rows shown, which closes it. Each press takes effect as it is made; `esc` closes the
panel.

**A press answers at once, however long the list takes to follow.** The box is ticked or emptied,
and the filter icon's count changed, in the first frame after the press; the address moves once
that frame is painted, and the list is read through the new filter from there. Presses made before
then are one change, to what the last of them left, and pushed as one entry. Back or forward
before it lets the change go, and so does a navigation that never lands, as one an edit kept open
turns away; the panel then draws what the address names. **A change still
being drawn after 250ms draws the line along the top** ([shell.md](../shell.md#the-shape-of-the-shell)), the
wait the asking mark keeps, so a quick one shows nothing.

- **The line to find a tag in takes the caret** as the panel opens — except on a phone opened by a
  tap, where nothing takes the caret, so the keyboard stays down. Every tag beneath it is drawn with
  how many items on this surface carry it: the queue counts the unprocessed ones, the feed every
  one, as the pool counts them. Typing narrows the list as completion does.
- **Pressing a tag, or `⏎` on the walked one, takes it into the filter or out of it**, and the
  panel stays open for the next. `↑`/`↓` walk the tags, the walked one outlined, and typing walks to
  the first match; only the line moves the walk, so a tag changes when it is pressed and never when
  pointed at.
- **Any set can be taken**, whether or not an item carries all of it: a filter no item answers says
  so, and that is worth being told. So the panel offers the whole list of tags in use and counts
  each on the whole surface, never beside the filter.
- A tag this surface holds none of is not offered — the queue does not offer a tag only processed
  items carry — unless it is already in the filter, where it stays so it can be taken off.
- **Ordinary tags first; trigger tags apart beneath, under Templates**, each the route icon and its
  name. A trigger tag says where an item went rather than what it is, which is why it is not read
  among the others. **On the queue every template's trigger is offered**, held or not, the queue
  rarely holding one: a tag that filed an item has taken it off the queue. Taking one filters like
  any tag: on the feed, `research` read that way is everything that template filed.
- The panel reads the tags in use again as it opens, the counts having gone stale as items were
  processed; with the pool out of reach it draws the list last held, and says nothing of it.

**A filter is every tag it names, and lives on the address alone**:
`tag=kind%2Fquote&tag=project%2Fa`, reloaded and shared as it is, and **never remembered** — a
queue that reopened filtered would say three were waiting while forty were, which is the worst
thing it could say. The queue and the feed in the menu go to the whole surface. Changing it
**pushes** onto the browser's history, so back takes a tag off again; the order and the view
replace, being how a list is read rather than where a reader went. The whole surface is kept while
a filter is on it ([client.md](../client.md#a-filtered-surface)) and so is where it was scrolled
to, so taking the filter off goes back to where the reader was; a filtered reading keeps its own
place beside it, and a new one opens at the top — the list shrinking under a filter scrolls the
page, and that is not somewhere the reader went. A changed filter, words included, keeps the order
and the view the list is read in as it goes to the address, whatever the address last said.

- **Rows drawn from the cache while a new filter's first page is read are offered no `load
  more`**: whether there is more is what that page answers, and a `load more` that goes as soon as
  it lands is a flash of a claim nobody can act on.

**Search is in the header** ([ADR 70](../../adr/0070-a-filter-may-name-words.md)): on a phone the
search icon, or `/`, turns the header into the search line, `Search the queue`, with a way back
that closes it and takes the words off; when wide the line is always in the header, at the right
beside the icons. The line is a box at every width, with a `×` that empties it. It is a filter by
words, which the shell says as search. Each term must be in an item's words or its attachments'
names, in any case and with or without accents, inside a word too, a dash or an underscore
splitting terms as a space does; the list keeps its own order. It is on the address as `words=`, as typed, read again a moment after the last key rather than at
every letter, and goes to the address as a press in the panel does; the first change of a run of
typing pushes an entry and the rest replace it, so back takes the words off as it takes a tag. Never remembered, as no filter is, and not counted on the
filter icon: the line says itself. Reset in the filter takes the words off with the rest.

**A row draws what the search found bold**: wherever a term is in the row's words as drawn, in any
case and with or without accents, its letters are thickened in the ink they already have, with
nothing behind them, as written and never rewritten. The index's line is marked the same way, in
the words it draws. Only words are marked: not a tag or an attachment's name. A term found only somewhere left unmarked —
an attachment's name, a link's address — keeps the row on the list and marks nothing, and so does
one that Markdown splits across two runs of drawn text. A match below a row's ten-line clamp is
marked only once `+ N lines` has opened the row. A browser without the CSS highlight registry draws
the rows unmarked.

- **Nothing above the rows says what the list is filtered by.** The filter icon's count says a
  filter is on, and the panel ticks each thing in it.
- **A row marks the tags it carries that the list is filtered by**, with an ink edge, so the reason it is
  on the list can be found among its other tags.
- **No key takes a tag off.** `esc` is pressed too often, and without thinking, to be what
  changes what a list holds; it deselects and does nothing more. Taking tags off is the panel's,
  or back's.
- **A row whose filter tag is taken off leaves the filtered list** on the terms a decision takes one
  off the queue: held where it stood while it is selected, and sliding out when the selection
  leaves it.
- **An emptied list says so and never says the queue is drained**: `Nothing matches kind/quote.`,
  centred with room above it, and under it a box named for what narrows the list — **Clear
  search**, **Clear filter**, or **Clear search and filter** — on the queue and the feed alike.
  Several are said as a sentence says them: `Nothing matches both a and b.`, `Nothing matches all of
  a, b and c.`, and search words first, `Nothing matches “bike rack” and kind/quote.`
- Nothing on a row filters by its tag: the filter is the one way in.

#### A filter by state, destination and source

**On the feed, the filter takes what became of an item and where it came from, as well as its
tags.** The filter icon counts each state, destination, source and tag it holds, and `f` opens it.

- **The feed's panel holds bands above the tags**: State, then Destination, then Source, each
  under its label, then the tags. The queue's holds Source and the tags: what makes the queue is
  its state, and nothing on it was routed anywhere. A band with nothing to offer is not drawn.
- **State offers `unprocessed`, `routed`, `discarded` and `revised`**, the shell's word for
  archived as everywhere else ([CONTEXT.md](../../../CONTEXT.md)), on the address as
  `state=archived`. `routed` includes a mark by hand and a delivery still pending, as processed
  does.
- **Destination offers every destination the pool knows, retired ones after them**, by name.
  **Source offers the sources in use**, most recently captured first, each with how many items came
  through it — on the queue, how many it holds (`unprocessed` on `GET /v1/sources`). Neither band
  draws a line to find in; both are short.
- **Within a band, any one taken is enough; across bands, and with the tags, every band holds.**
  Taking `routed` and `discarded` reads what was either. The panel says it nowhere: a band's boxes
  are ticked as tags are, and the count says how much is on.
- **It lives on the address beside the tags**, `state=routed&destination=…&source=…`, pushed,
  never remembered, and taken off by Reset or by back, all on the terms a tag filter is. The queue
  reads only the tags and sources on its address.
- **An emptied filter names what it holds** in the sentence a tag filter already says: the states
  by their word, a destination as `to` its name, a source as `from` its name, joined by `or` within
  a band, and the bands as the tags are joined: `Nothing matches routed or discarded, to obsidian
  and kind/quote.`
- **A row is not marked for the state, destination or source it matches.** The row already says
  its state and where it went, which is why it is on the list.
- With the pool out of reach the feed draws the filter from what it holds, and says so as any
  cache-drawn surface does ([client.md](../client.md#a-filtered-surface)).

### An item has an address

**`/items/{id}` draws one item, `/items/{id}/process` is where it is routed
([The process surface](routing.md#the-process-surface)), and `/items/{id}/records/{recordId}` draws
one of its routing records.** Each is a surface with an address a person can come back to: the
first and last are things being read, the middle one a decision being made
([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)).

**A tap or a click on the selected row opens its item.** **Below 900px the item is full screen;
at 900px and wider it takes the window beside the menu**, its bar docked at the foot of its pane at
every width. The queue and the feed remember their order and where they were scrolled while they
are drawn, so leaving one to read an item and coming back reads the same order at the same place,
the row last opened marked ([The row](#the-row)). The item itself offers no order and holds no
place of its own: it is one entity rather than a list with an end to start from.

**The item is drawn as a view of its own**, not as a selected row, and **reads as a row reads**:
no time column; its words whole, never clamped, and a step larger (`text-read`), with its pictures,
files and link blocks as a row draws them; then its tags, each with its `×`, and `+ tag` while it
is not discarded; then where it went, under the tags as on a row. **Where it went is a box of
rows**, one per routing record,
each the route icon (the check icon for a Manual mark), the destination (for a mark, where it
went, or `Manual` by hand), the end of its place (or the note the person wrote), and a chevron, opening the record's page. **A route in its
window is said on its record's line** — a spinner in place of the icon, the seconds left and
**Cancel**, or `Sending to **Vault**` while it is attempted — which becomes the plain line once it
lands; a box of the box grey stands in only until the record has been read. When wide, Manual's
fields open under the box, in the same box as on a row. A pending record's line
ends in a spinner. Records out of reach say `offline; records when the daemon answers`, refused
records say why in red, and the asking mark stands while they are read; nothing about records is
said where the item was never routed. Opened at its address, the item reads its list — the queue
while it is there, the feed otherwise — for Previous and Next.

**Its header** is back on a phone and close when wide, both also `esc`; the item's day as its band
would say it, `today`, `yesterday` or the weekday in the display face within the week, then
`Sep 03`, with its year, `Nov 02 2025`, where it is not this year's, then the time; where it stands
in its list (`2/13`); and Previous and Next in the morph shape, also `[` and `]`. **The ⋯ menu** holds Edit, Copy (only where there is a clipboard and something to
copy) and **History**, the log narrowed to this item: a person who has opened an item and wants to
know what became of it has its records in front of them and the log's account one press away. The
menu takes the focus as it opens, `↑` `↓` walk it, and `esc` or a press outside closes it rather
than the item. Back returns where the item was opened from; reached by a link, it goes to the
item's list. **Each step of Previous and Next is an entry in history**, so the system's back walks
back through the items stepped through, and back or close goes back past all of them at once to
where the walk began. A decision moving on replaces its entry, as a step taken by the decision
rather than by the person.

**Its bar** is **Discard**, **Manual** and **Route**, docked at the foot of its pane. Route opens
the quick route ([The quick route](routing.md#the-quick-route)); Manual, when wide, its fields in
place where the records are, and on a phone its sheet ([Manual](routing.md#manual)). **Manual and
Discard move on** to
the next item in its list, or back to the list after the last, and that item's bar says `Manual: …`
or `Discarded: …` on the ruled line over it, with Undo. Where to is settled before the decision is
sent, since a discard takes the item off its list at once. The line says only what moved it there:
a notice about any other item is left to the status line and the bell. **A routed, marked or
discarded item offers Route alone** — **Route again** where it was routed or marked, a second
decision. **Discarded** is a state box of the box grey over the bar, with **Undiscard**, and
**Manual: processed by hand** a box of its own, with **Undo**, which cancels the mark's record.

**Editing** is Edit in the ⋯ menu, `e`, or on a phone a double tap on the words, or on the row that
opened the item ([The row](#the-row)). A discarded item is undiscarded first; a sealed one is
edited as a revision, the bar's line saying `Sealed: saving makes a revision, and what was routed
stays as it was.` **Sealed is read as it happens**: an item whose every record is a route still in
its window is amended in place ([core.md](../core.md#editing)), so the line is not drawn, and it
appears while the edit is open the moment the last of those windows closes. A route in flight
whose window this shell was not told of counts as in its window, as the status line draws it; a
pending record with no route in flight in this shell reads as sealed. **The page follows the
words.** Whether a save is an amendment or a revision is the pool's to answer, since a delivery may
be claimed between the edit opening and its save reaching the pool. Answered as an amendment the
page stays, amended; answered as a revision it moves to the revision, in the item's place in
history, and the revision's bar says `Saved as a revision; what was routed stays as it was.` while
the status line says it; the notices keep it. A save sent while the pool is out of reach draws the
guess, an amendment, and follows to the revision when the answer comes only if the page has stayed
on the item; a person who has gone elsewhere, even to come back, is not moved. The field has a ruled edge and no handle to drag: **when wide it is as tall as
its words**, growing as they are typed, so none of them hide behind a scroll of the field's own, and
the page stays scrolled where it was as it grows; **on a phone the page frames itself around it**,
the head and the bar held still and the field taking the room between, the records set
aside and the tags left under the field until the edit closes. The bar is the frame's foot rather than docked over it, so it gives
back the room it stops taking as it shortens over the keyboard; what is under the field scrolls
within the frame once it runs past it. The bar becomes **Attach, Cancel and Save**. **Leaving with
changes asks** `lose your changes?` — Keep editing, Lose changes, Save — and that includes the
system's back gesture, which reaches the same guard through history.
Everything else an edit does is as [the row's](#the-row).

**It says what it was drawn from, and it is the only surface that does.** Every list says nothing,
because the chrome already says it and a sentence over three cached rows reads as a queue nearly
drained. Neither holds for one item: there is no count to mislead, and nothing else on the surface
is saying it. An item view is exactly where a person looks to find out what happened, so it is the
worst place to imply the pool has answered. The mark is `from cache`, on a quiet line under the
words, beside the waiting dot where something about the item is waiting to send — what this client
holds is not what became of the item. With the pool out of reach and nothing held, it says
`offline; this item when the daemon answers`.

**An item the pool does not have is said plainly, and is not a failure**: `gone`, and `No such
item.` with why. A link outlives the item it names.

**Records are the pool's or they are nothing.** Nothing caches one, so a surface drawing records
says out of reach as out of reach and offers nothing, while the item beside it goes on drawing from
whatever the client holds — one surface, two answers about freshness.

**A record reads as its destination and the place it landed**, on a row and on the item alike,
the destination's name in bold and told from the place by that alone, with no mark between them —
the pointer the destination handed back, or failing that the place the decision named. **A pointer
is the place only where it is a path**: the capability marks its path field `x-notemap-path`, and
where none is marked the pointer is a handle the destination minted — an are.na block's id — so the
place its decision named, read as the name it stands for, says more. **A place is composed from the
path's parts** ([ADR 55](../../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md)): a
folders field and the leaf completing it join with `/`, so a pending `create` reads
`…/a-rather-long-filename.md`; with no leaf the folders end in `/` and are cut to their last folder,
`…/2026/`, until the pointer says what the file was called. A whole path is one field, and every
field that is no part of the path follows after `, `, as `append`'s heading does, joined to the path
once it is cut, whatever order the arguments were stored in. A new note keeping its suggested name is a whole path ending in `/`, and reads as
the folder, `projects/`, until it is delivered; one in the top folder names no place, and its line
is the destination alone. **Until the
capability has been described the line names the destination alone**, the place held by a skeleton,
and the place joins it once the description is in, so the line never says a handle or a setting and
takes it back; the same holds for a record's place and a template's. A destination that could not
be described — a deleted one — has its pointer win. **A setting is never part of the place**: an
argument the schema marks `x-notemap-inherits` is a destination setting taken for one delivery, how
a note is written rather than where, and `research.md, none` read as two places. **Nor is first or
last**, which the form sends whether or not the note is new, nor the shape, nor the folder mode. The
description is asked once a session per destination and reaches nothing past the daemon. The
capability is not said on the line, `create` being the adapter's vocabulary rather than a person's, and nor is
`delivered`, which is what a line not saying otherwise already means. **A state is said only where
it is not that** — a spinner for a record the pool has recorded and not carried out. A decision made
by hand reads as where the person said it went, or `Manual` where they said nothing, with their
note beside it.

**The item view leaves out a record read withdrawn.** One withdrawn while the view is open — on
another device, read again here — stays, saying `withdrawn` at its line's end, until the person
leaves or reloads; read again later it is not drawn, so an item whose every record was withdrawn
reads its records no more than one never routed. The log and the record's own page still draw it,
being where the history is looked for. An item whose every record was withdrawn reads as unrouted
everywhere a row is drawn, and is back in the queue.

#### The record page

**A record's page** is titled `record`, with Back, also `esc`, and the first words of its item under the title.
When wide its rows run to the pane's edge, as settings' do, what is in them held to the reading
measure. It draws, in order:

- **A state box**: green, `Delivered to Vault.`, or `Processed by hand.` for a mark by hand; for a
  pending record a spinner and where its route in flight stands — `Routing to Vault, 4s to
  cancel.`, `Sending to Vault.`, `Waiting for Vault: it is tried again when it answers.`, or `On its
  way to Vault.` where this shell never saw it decided; for a withdrawn one `Withdrawn at 12:31.
  Nothing at Vault was touched.`
- **The facts**, a label and a value a line, in the one vocabulary a route is read in
  ([The process surface](routing.md#the-process-surface)): the destination, the place, the template
  where one applied it, by its name and never its id (`a template` where it has since been
  deleted), the action, then every other argument that holds something, named against the
  capability's own schema where the destination has been described and by its own keys, spoken as words, until it
  has, with anything the record carries that the schema does not name drawn all the same; then
  when it was decided. A capability this shell has no word for is said by its name, which is worse
  than a word and better than silence. A Manual mark says where it went — `destination` and its
  name, `place` and the person's words, or `destination` `by hand` — then `Manual: processed by
  hand` and the note. No id is drawn anywhere, and the pointer is never a link.
- **As written**, under a band, for a delivered record — a pending one has written nothing, so its
  page has no such section: what was written, exactly as it was sent, in a box
  of the box grey, in the one face and pre-wrapped — front matter, asterisks, image paths and all.
  The output is a fetch rather than something the record carries, read once as the page is drawn,
  and a read that fails says `What was sent could not be read.` and why, with **Read it again**,
  never retrying on its own. **Not rendered**: the file is the destination's, and a path in it —
  `![](research/assets/whiteboard.jpg)` — resolves in the vault and nowhere here, so rendering it
  would draw a broken picture beside the real one. The capture itself is rendered where it is a
  capture, on the queue, the feed and the item. **The item's attachments are drawn around the
  words**, pictures above and files under, as what went with them; where the assets landed is not on
  the record and is not drawn. A delivery that kept no copy says `nothing kept`, since that is
  ordinary; one that carried words of its own in place of the capture's
  ([ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md)) and kept nothing draws those
  words, so what went is still on the page.
- **Withdraw**, under a band of its own, for a delivered record not made by hand: a row in red,
  `Withdraw this record`, saying what it does — `For a note deleted or moved in Vault. Nothing there
  is touched; the item goes back to the queue.` — and off while the pool is out of reach.

**The bar holds the everyday ways**: **Item**; **Save as template** on a record routed to a destination
without a template and not withdrawn, which opens Templates with the form prefilled from the record
([Settings](settings.md#settings)); **Cancel** on a pending record while its route in flight can be
cancelled, and **Undo** on a mark by hand, which is the same call — both say so in the status line,
and the page reads its record again — with **Change** before it, which opens the Manual sheet on the
mark ([Manual](routing.md#manual)) and reads the record again once saved; then, for a delivered record, **Open in Vault** where the
record carries a URL — followed only where it is `http` or `https`, the shell never guessing whether
a string is one — or **Copy path** where it carries a pointer and no URL and there is a clipboard. The last of
these is the bar's main action, and **Reinstate** takes its place just after a withdrawal made on
the page.

While the record is read the asking mark stands. A refused read is said in red, and with the pool
out of reach and nothing kept the page says `offline; records when the daemon answers`.

**Withdraw** ([ADR 66](../../adr/0066-a-delivered-record-may-be-withdrawn.md)) is for a delivery
the person has removed from the destination, and it asks first. Pressing it asks the destination
whether what the record points at is still there, and a dialog, `Withdraw this record?`, says what
came back, **never more than whether**: `The file a-thought.md is still there. Withdraw anyway?`,
`3 of 5 blocks are still there. Withdraw anyway?`, `The bookmark is still there. Withdraw anyway?`,
`The file a-thought.md is not there any more. Withdraw?`, and a plain `Withdraw?` wherever the
destination could not say. The thing is named in its kind's **unit**, and counted in it where a
delivery left more than one. A kind whose form is a folder names the file by the last part of
the record's pointer instead, and is never counted. A kind the shell has not read is named by no
noun, `It is not there any more. Withdraw?`, and counted bare. A file still there may have been
emptied or rewritten since, so the question never says the note is. Its answers are **Keep** and
**Withdraw**, in red; Withdraw may be pressed before the answer comes, the asking mark standing
meanwhile.

**Reinstate is offered only where the withdrawal was made**, in the bar of the page it was made on,
until the person leaves it. Core allows a reinstate at any time until the item is edited; the shell
offers it as an undo for a press it just made, not as a second decision. A record read withdrawn —
come back to, or withdrawn on another device — offers neither Withdraw nor Reinstate. A withdrawal
or reinstate made on another device is said in the status line, `routing withdrawn` with the trigger
tag it took back, or `routing reinstated`; and a mark changed there, `manual amended`, with where it
went now and its note. One changed here says `manual changed` and nothing more.

**A delivery that was cancelled or given up on left no record**: its page is the log's account of
it, titled `tried` — `Cancelled. Nothing reached Vault.`, or `Not delivered to Vault: why` in red —
with the facts the log kept. A record the pool has no account of says `No such record.`, and why: a
decision that was cancelled or abandoned leaves none.

---

## Prior decisions

- **A dialog asks before an edit with changes is left.** The shell has no modal workspace —
  processing has a surface of its own
  ([ADR 46](../../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md))
  — and this is not one: a question, asked where the person is. Weighed first: **a hold**, the edit
  refusing to be left, which nobody could tell the reason for; **a draft kept per item**, marked on
  the row and surviving a reload, which needed a word for the row that read neither as a tag nor as
  something saved, and a row drawing one text while sending another; and **the question in the
  row's own foot**, which arrives on a row the person may have scrolled far from.

- **A held row is released by selection, not by a clock.** Tying the hold to the row being selected
  makes it exactly as long as somebody is looking, and costs nothing, a list already holding one
  selected row at a time. Rejected: **a timer**, the length of a departure and no use for a
  decision, since taking it back or routing the same capture to a second place meant finding it
  again in the feed; **a longer timer**, which is arbitrary against both jobs and reads as a row
  that will not leave; and **holding every processed row until the surface is left**, which draws a
  session's whole trail on a surface whose job is to reach zero, and would keep the drained queue
  from ever saying so. Also rejected: a **mode or filter** on the queue that includes processed
  items, which would make it something other than the pool read as the unprocessed ones
  ([core.md](../core.md#the-queue)). A held row is transient shell state and no read claims it.
  What the queue cannot answer — *what did I process today* — is the log's question.

- **Capture time leads the row.** It makes the list read as dated entries, the day said once in its
  band, and gives the row a hierarchy that equal grey lines do not.

- **[A band heads a day, a month or a year, by how
  recent](../../adr/0085-a-band-heads-a-day-a-month-or-a-year-by-how-recent.md)** — the weekday names one day only within the week; past it a band per day
  only gave each old capture a rule of its own. Rejected: relative words all the way back, which
  repeat from band to band, and period headings over the day bands, two sticky levels on a phone.

---

## Acceptance criteria

- `/feed?state=routed&state=archived` draws only rows that were routed or discarded, the filter
  icon counts 2, and the queue's panel draws a source band and no state or destination band.
- A feed row can be told at a glance to be a revision or discarded, and any row to have work not
  yet drained, without opening it.
- A row's capture time is the first thing read on it.
- A row being edited when wide offers Attach, Cancel and Save, the item's editing bar; no key
  reaches a decision, `enter` included, and its tags stay taken on and off.
- `e` puts the caret in the edit whatever had the focus, the row's time included, and so does every way
  an edit opens on a phone.
- Leaving an edit with changes by any way at all asks in a dialog naming the capture; Save and Lose
  changes answer and go on the way the leaving was asked, `esc` goes back into the field with the
  caret in it, and an unchanged edit closes silently.
- A trigger tag taken while a row is edited sends nothing until Save, and then goes after the
  edit; an edit let go takes it away unsent, while an ordinary tag taken meanwhile was sent at once
  and stays. `×` takes a waiting one off unsent, a waiting one alone makes leaving ask, and saving
  it with the words unchanged sends the tag and no edit.
- An edit whose capture is processed while it is open closes without asking and without a notice.
- A place drawn on a row holds nothing but what the destination named: a folder mode is drawn where
  it is set and never beside the path.
- A feed row that has been routed names where it went from the page's own read, before its records
  are read; selecting a queue row that has been nowhere reads no records.
- An item opened at its own address with the pool out of reach draws what the client holds and
  says `from cache`.
- Leaving the queue or the feed to read one item and coming back reads the same order at the same
  place, the row last opened marked.
- A routing record's arguments are readable as the destination names them, and still readable as
  its keys, spoken as words, when it cannot be described; its pointer is never a link.
- A routing record says what happened to the item in a sentence, and names its action by the
  capability's name only where this shell has no word for it.
- A routing record on the item is one line opening its page, and what it sent is read only there;
  a route in its window can be cancelled from that line.
