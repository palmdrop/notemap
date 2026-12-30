# Spec: The web shell — the log

**Status**: Implemented
**Last updated**: 2026-12-30

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### The log

`/log` is the pool's action log read as a list, a surface of this shell like any other, so there is
no leaving the app and coming back, and no second copy of anything to hold in step. It is read
under the bands the queue and the feed are ([Rows by day](row.md#rows-by-day)): **a band per day for
the last week, per month for the 12 months, and per year before them**, held at the top while its
rows scroll; the time in a narrow column, with the row's day over it under a month's or a year's
band; every row ruled under. Its status line is at its foot, only while something is true. A wide
window draws the log as a phone does.

**A log row** holds the kind in small capitals with its one fact at the right; under it the item's
words, plain; and for a routing kind, the record's line — the destination and the end of its place,
as the feed draws it — which opens [the record's own page](row.md#the-record-page). The row offers
nothing else: no outcome column, and nothing about narrowing.

**The kind is in words.** The pool's name is drawn with its hyphen as a space — `DELIVERY FAILED` —
and the archive is called what the UI calls it everywhere else: `archived` reads `discarded`,
`unarchived` reads `undiscarded`; the pool's own kinds are untouched. **The alarm is spent on
`delivery-failed`, `work-failed` and `work-abandoned`**, the client's failures and the same three
the status line spends its accent on — the kind is in alarm there, and so is the refusal's code
beside it — not on `purged`, `destination-deleted` or `actions-cleared`, which are facts rather than
warnings. A log where half the rows are red says nothing.

**One fact per row.** Each kind names the one thing it is worth beside the words it is about: a tag,
drawn as the trigger it is where it is one; a template's name; a reason; the refusal's code. An id
is never a fact — where the detail carries one, the name it stands for is said, and a template or
destination since deleted is `a template` or `a destination`. `firedByTag`, `attempt`, `record` and
the rest are not drawn at all. **What the shell does with a kind is one table**, one entry per kind
the pool has: its word on a row where that is not its name, its fact, whether the status line says
it, and its view. A kind with no fact of its own — the ones nothing writes yet — still reads: its
detail flattened, dotted keys and strings unquoted, under the item's words. So does a kind newer
than the shell, under its own name, so a kind nobody has written yet is not lost, only plainer.

**A subject leads to the capture it is about.** An entry naming an id is an entry a person cannot
connect to anything they wrote, so the **capture's own first words** are drawn, and **never the
id**. The subjects a read or the watcher brings that the cache does not hold are read, every one a
page names in one request, and their line holds the asking mark until they land. **First words are
read, not typed**, here, on the index and in the status line alike: the first line that says
anything, with what Markdown opens it with — a heading, a quote, a list item, a task box — and its
emphasis, code marks and link targets taken off, so `## Inbox` reads `Inbox` and a rule is passed
over. A capture with no words is named by what it is — `image` — and one the pool no longer holds
says `purged`; where the pool cannot be reached it is `a capture`. The words are a link to the
item. The way into one item's history is **History** in the item's `⋯` menu.

**A routing kind is the record's line.** `routed`, `delivery-failed`, `delivery-cancelled`,
`delivery-withdrawn`, `delivery-reinstated` and `mark-amended`, the client's routing kinds, draw, under the
capture's words, the line the item draws for the record — the route icon, the destination, and the
end of its place, muted — built from what the entry says: destination, capability, template and
place. It is what happened rather than what stands, so it offers no Cancel and no Undo; it is the
way into the record's page, and a record the pool no longer holds opens the log's account of it
there. **A record whose place is no path** — a channel, a board — is read when its entry is drawn,
the entry carrying no arguments, so its line names the place rather than an id. **A manual mark is
`manual`** where its kind is, and its cancellation `manual mark undone`, the words the notices say
it in. A mark draws its line where it said where it went or wrote a note — where it went and the
note, as the entry left them, so a mark amended since still reads as it was then; a mark by hand
with nothing said draws none, its kind saying all it has. **`mark-amended` is `manual amended`**,
drawing what the mark says now on its line and, under it, muted, `was` and what it said before:
`was by hand, margins`. **A `delivery-failed` line says `failed`**
where a pending record's spinner would be, and never spins: the entry is one attempt, over once it
is written, and whether the pool is still trying is the record's page's to say. It draws the
failure's own words under the line, in alarm; `delivery-cancelled` `called off`. **`delivery-held`
and `template-fired` draw no row at all**: a route is one row, its landing or its cancellation,
whether a hand or a trigger tag made it, since the decision is in flight on the status line while it
lasts. No view reads either.

**Only what the watcher brings moves.** A record heard since the log was read slides in at its head,
as a capture does on the queue, and grows into what it goes on to hold. Everything a read brings —
a view chosen, the order turned, a page, a re-read — stands still, and so does all it fills in
afterwards. **A turned reading fades** — another view, the order, the subject, a reading the person
chose; the watcher's re-read and a retry stand still, and entering the log draws nothing held from
a reading nobody was looking at: what was drawn fades out over `short` and is held while it does,
and the answer fades in, so a quick answer is never a frame of empty log. One slower than the fade
finds the log emptied and asking, as any read does.

**`history` is the log narrowed to one item**, and says so above the list: **this item** in the
display face, the item's first words as a link to it, and **All of the log** as a box, which widens
while keeping the views. The order and the views both live on the URL, so a reload and a shared
link come back to the same reading.

**A batch is one row** ([plan](../../plans/done/batch-in-the-log.md)). Unless the log is narrowed
to one item or one batch, the entries a batch wrote are drawn as a single row, placed where the
first of them falls in reading order. Read newest-first, that is its latest news, so a delivery
that failed hours after the batch brings the batch back to the head. The row has the time of that
entry, `BATCH` in small capitals where a row's kind is, and under it what came of the batch in its
notice's words, `3 notes routed` and the template bold, with the rest at the right: `1 failed, 1
pending`. It is in the accent where anything failed or was refused. **The counts are set apart by
a comma, as the notice's are, and never by a dot.** A tag names the template it fires, as the
notice does, so an item that template had already filed is counted `already filed` from the log
alone. Where nothing the batch wrote says what it did, the row counts its entries by kind: `2
routed, 1 delivery failed`. Where the batch could not be read whole, the row counts what the walk
holds and says `not all of it read`, and it is read again when the pool comes back or the row is
opened. A press opens the row in place, and its entries are drawn inside it, under the count and
set in from it. Each is one line: the time, dated only where its day is not the batch's, as `Sep 04`, the kind,
the item it was about, and the fact the kind carries. A routing record's line is not drawn there;
the item is where to read it. The row is whole wherever its entries fell: drawing it reads every
entry of the batch from the pool, and an entry further down the walk is not drawn again. A view
narrows what the opened row draws, not what it counts. Like any row, it offers no narrowing: the
batch alone is reached from its notice. A batch made by an older release holds its tags and
discards only. Its deliveries carry no batch, and are drawn as rows of their own.

**`/log?batch=` is the log narrowed to one batch**, drawn flat, and says so above the list: **this
batch** in the display face, the batch's count, and **All of the log** as a box. The pool writes
nothing for an item a batch refused or left as it was. So while this shell still holds the batch's
answer, because it made the batch and has not been reloaded since, those items are drawn first,
with no time: `REFUSED` with the refusal's code, in alarm, and `SKIPPED` with what the item already
was. Elsewhere the count is what the log holds. The head counts as the row does, with the same
fallbacks, and asks no longer than the batch is being read: a batch the pool has no entry for
leaves the head at **this batch** and **All of the log**.

**The log's order and views are in its filter**, as the queue's and the feed's are: the header's
filter, with the count of views taken, opens a sheet on a phone and a panel at the right when wide.
The order is a segmented row, newest first by default and remembered on this device. The views —
`routing`, `captures`, `classification`, `pool` — are each a box that can be on, with **Everything**
under them while any is, which is a command as clearing a list's filters is. The views and the order
are picked in [the command palette](actions.md#the-command-palette) as well. None on is everything.
Several may be on, and the reading is the union of
their kinds. A view is a fixed set of the pool's own kinds, every kind the log draws is in one —
each kind's entry in the table names its view, and `routing` is the client's routing kinds — and the
URL carries the kinds rather than the name — `?kind=routed,delivery-failed` — so a link somebody
writes by hand reads the same way as one of these; a view is drawn on where the kinds hold it whole,
and a kind a hand-written link named outside every view it holds is let go with the first change.
The pool does the narrowing: a page holds what it shows, where a shell sifting the page after the
read would page over rows it then threw away. What arrives at the head is held to the same kinds. A
view composes with a subject.

**What has happened since goes to the head of the page.** The shell already reads the action log on
its own tempo for the status line to speak from, and the log listens to it, so a page read on
arriving does not stay the photograph it was taken as: what arrives is put above what is drawn.
**Newest-first only** — read oldest-first the walk starts at the oldest entry and what just happened
belongs past the end of a walk nobody has finished, where the walk itself will bring it. More
happening between two asks than a page holds is not a head to add: the whole reading is stale, and
it is read again from the top — **on the same rule, and so newest-first only too**. Oldest-first
nothing went stale, the walk growing towards the news rather than away from it, and ten walked
pages are not the shell's to throw away for a burst at the far end.

**No count of what is shown.** The bands count their rows, and the foot says nothing of how many
are drawn. A log with nothing in it says `Nothing has happened yet.`, `quiet` in the time column. A
refusal is drawn under the head, in alarm, since it is what the read has to report; a pool that
never answered is not one: the status line already says **Offline** once, for the whole shell, and
no surface repeats it.

`/docs` is the daemon's own page, a vendored Swagger UI, and is left alone: restyling somebody
else's application is not this design's job. Settings links it as `reference ↗`, the mark saying
the browser leaves the app for it.

---

## Prior decisions

- **[The action log is a surface of the shell, not a page the daemon
  serves](../../adr/0029-the-action-log-is-a-shell-surface.md)** — `/log` is drawn from the
  shell's own pieces, reading through `@notemap/client`, and is kept out of the durable store: it
  is read for diagnosis rather than drained.
- **[The register is read by day, and the rail
  goes](../../adr/0073-the-register-is-read-by-day-and-the-rail-goes.md)** — one row to build and
  check; the time keeps a narrow column and everything else follows in the body.
- **[A delivered record may be withdrawn](../../adr/0066-a-delivered-record-may-be-withdrawn.md)**
  — the log and the record's own page go on showing a withdrawn record; the item view leaves it out.
- **[A batch is the host's, and the log keeps its
  id](../../adr/0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md)** — which is what lets the
  log draw a batch as one row and read by it.

---

## Acceptance criteria

- `/log` is reached without leaving the app, draws the same register as the queue and the feed, and
  reads what it draws through `@notemap/client`.
- A `detail` of a kind nobody has written a renderer for is still readable, and the accent falls on
  the three kinds that are failures and on nothing else.
- Each of the log's days is headed by its band, with the day's count, and a row's time stands on one
  line at every width.
- A routing record in the log is one line, offering nothing, which opens the record's page; nothing
  it sent is read until that page is.
