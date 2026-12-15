# Spec: The web shell — the row and the item

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### The row

*Redrawn 2026-11-13 ([ADR 73](../../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md),
[ADR 71](../../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)).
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
([client.md](../client.md#the-queue)), and leaving it costs the reader their place — so every
decision that needs no destination is taken from the row, and only the one that does leaves it,
for [the process surface](routing.md#the-process-surface). The row has two states, collapsed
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
[Content](../shell.md#content) describes, outside the clamp so a long note's cue does not hide them.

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
([client.md](../client.md#editing-and-the-hand-over-seal)) — so what it files is the saved words, on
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
([Dropping and pasting](capture.md#dropping-and-pasting-files)), and **a file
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
opens the chooser in place ([Tagging](tagging.md#tagging)). **Its place is kept on every row** *(2026-09-25;
since 2026-11-24 when wide only)*:
a row with no tags still holds the tag line, empty, so selecting a row and opening the line move
nothing — the price being one line more in the rail of a row that carries no tags — and is how a template is applied, a template
being a tag. `esc` deselects, and leaves the editable shape first where the row is in one
([below](actions.md#a-command-is-what-a-key-and-a-button-both-reach)). Every other way the person moves the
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
label ([core.md](../core.md#routing)). **The destination is bold and the place plain**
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
([below](actions.md#a-command-is-what-a-key-and-a-button-both-reach)): `p` process, `m` manual, `D` discard,
`u` undiscard, `e` edit, `c` copy, `o` open, `t` the tag chooser. So a key reaches exactly what a
button reaches, on either surface. *(Amended 2026-11-24.)* A row no longer draws its actions — they
are the item's — so its keys reach what the item's bar and ⋯ menu draw rather than anything on the
row; a command with a refusal has no key. The one key with no button is `l`, which follows the
first link in the item's words in a new tab: it is published like the rest, for a palette to list
once one exists, and an item whose words hold no link has no `l` *(2026-12-06)*. On the queue
the capture box is the row above the first ([above](capture.md#capture-is-the-head-of-the-queue)): `k` off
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

*Rewritten 2026-11-13 ([ADR 73](../../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md)).
From 2026-09-29 ([ADR 52](../../adr/0052-reading-by-day-is-a-readers-choice.md)) reading by day was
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
**filter** ([CONTEXT.md](../../../CONTEXT.md)) and what answers which tags exist at all, which nothing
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
([client.md](../client.md#a-filtered-surface)) and so is where it was scrolled to, so taking the
filter off goes back to where the reader was; a filtered reading keeps its own place beside it,
and a new one opens at the top — the list shrinking under a filter scrolls the page, and that is
not somewhere the reader went. A changed filter keeps the order the list is read in, whatever the
address last said.

- **Rows drawn from the cache while a new filter's first page is read are offered no `load
  more`**: whether there is more is what that page answers, and a `load more` that goes as soon as
  it lands is a flash of a claim nobody can act on.

**Search is a line of its own in the list head** *(2026-11-01, [ADR 70](../../adr/0070-a-filter-may-name-words.md))*, beside `filter ▾` on the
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

*Added 2026-10-20 ([plan](../../plans/done/feed-reading-options.md)).* **On the feed, the filter takes what
became of an item and where it came from, as well as its tags.** The control is `filter ▾` on both
surfaces, `filter 3 ▾` while three things filter the list, counting each state, destination,
source and tag it holds, and `f` still opens it.

- **The feed's panel holds bands above the tags**: `state`, then `destination`, then `source`, each
  under its label, then the tags as before. The queue's holds `source` and the tags *(2026-10-21)*:
  what makes the queue is its state, and nothing on it was routed anywhere.
- **`state` offers `unprocessed`, `routed`, `discarded` and `revised`**, the shell's word for
  archived as everywhere else ([CONTEXT.md](../../../CONTEXT.md)), on the address as `state=archived`.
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
  cache-drawn surface does ([client.md](../client.md#a-filtered-surface)).

### An item has an address

*Redrawn 2026-11-13 ([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)).*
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
[ADR 55](../../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md))*: a folders field and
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
[shell-redesign](../../plans/done/shell-redesign.md) phase 5; until then the records were lines in the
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
[collapsed-routing-records](../../plans/done/collapsed-routing-records.md); until then every record was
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
([ADR 31](../../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)), `marked processed` —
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
([ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md)) and kept nothing draws those words,
so what went is still on the page. A pending record's body is one line, `not yet delivered`.

**The foot holds the presses.** `open ↗` follows the record's URL where it carries one.
**`save as template`** *(2026-11-01, [features from the mobile
rethink](../../plans/done/features-from-the-mobile-rethink.md))* sits beside it on a record made by hand to a
destination the shell still holds, and not withdrawn. It opens Templates with the form prefilled
from the record (below). On the right, on a pending record, what its route in flight offers, as the
row's line does *(amended 2026-11-03)*: `undo` inside the window, `cancel` in alarm once the pool is
retrying it, nothing between — a reservation whose delivery has not landed is the person's to take
back — and `undo` on a decision made by hand, which is the same call; both say so in the status line and the surface reads
its records again. A foot with nothing in it is not drawn. *Retired 2026-10-22*: `item` in the
foot, in the log alone — the log's line leads with the capture's words, which are already the way
to it.

**A delivered record offers `withdraw`** *(2026-10-26,
[withdraw-a-routing-record](../../plans/done/withdraw-a-routing-record.md),
[ADR 66](../../adr/0066-a-delivered-record-may-be-withdrawn.md))*, in the open block's foot, on the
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
