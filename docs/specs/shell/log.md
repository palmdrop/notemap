# Spec: The web shell — the log

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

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

`/log` is the register *(redrawn 2026-09-14, [shell-redesign](../../plans/done/shell-redesign.md) phase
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

**A batch is one row** *(added 2026-11-12, [plan](../../plans/done/batch-in-the-log.md))*. Unless the log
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
