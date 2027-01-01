# Spec: The client

**Status**: Draft — offline persistence and replay are built; the sync protocol is not
**Last updated**: 2026-12-31

---

## Outcome

A person captures, reads, classifies and clears their pool through one frontend that feels the
same on the web, the desktop and a phone — because the part that thinks is written once and the
part that draws is all that changes. Every mutation is applied at once and reconciled with the
pool behind the scenes, so the interface never waits on a round trip. Nothing in the client
depends on being reachable that does not have to.

---

## Scope

This spec is the client contract: what a notemap **client** is, the surfaces it presents, and the
obligations it carries. It is host-agnostic — it governs the web SPA, a Tauri desktop build and a
mobile build identically, which is the point. The protocol a client speaks to the pool is
[http-v1.md](http-v1.md); the domain it presents is [core.md](core.md); the offline machinery it
will eventually replay is [sync.md](sync.md).

### In scope

- **The client and the shell.** The shared client — an outbox, a cache and the state over them —
  and the thin platform shell that wraps it.
- **The surfaces.** Capture, the feed, the queue, an item and its processing actions, in
  observable terms.
- **The outbox.** The mutation vocabulary a client applies optimistically and drains to the pool,
  and what happens to a mutation the pool refuses or reshapes.
- **The seam for offline.** The `ClientStore` and `Transport` ports the client is written against,
  and the shape the outbox and cache take so that offline is persistence and replay rather than a
  second code path.
- **Reactivity.** How the shell observes client state without the client knowing what a shell is.
- **Source identity.** What a client stamps as a capture's source.

### Out of scope

- **The offline sync protocol.** Delta reads, tombstone handling, conflict resolution over the
  wire, and what a client does when it detects a rebuilt pool are [sync.md](sync.md)'s, and depend
  on a `/v1` sync surface that does not exist yet ([http-v1.md](http-v1.md)). This spec designs
  the seam those will plug into; it does not specify them.
- **Authentication's design.** The daemon authenticates ([security.md](security.md)). The client
  carries a session cookie, or an access token its transport sends as `Authorization: Bearer`, and
  parks a `401` as signed out; what a credential is and how it is checked is not specified here.
- **Visual design.** Component trees, styling, layout and the choice of UI framework are the
  shell's. This spec names surfaces and behaviour, never markup. The web shell's half is
  [shell.md](shell.md).
- **Routing rules, enrichment providers, destinations.** A client presents what core exposes; it
  invents no domain of its own.

---

## Behavior

### The client and the shell

A **client** is a satellite of one pool ([ADR 3](../adr/0003-clients-hold-an-outbox-pools-do-not-replicate.md)):
it holds an **outbox** of pending mutations and a **cache** of recent items, and reaches the pool
only through `/v1`. The state logic over those — applying a mutation optimistically, draining it,
reconciling the result — is the client, and it is written once, framework-agnostic, with no
knowledge of the platform it runs on.

A **shell** is the platform wrapper the client runs inside: the web SPA, the Tauri desktop build,
the mobile build. Only the shell differs between platforms. It supplies the ports (below), draws
the surfaces, and adapts the client's state to its own reactivity. It holds no domain logic — a
rule that lives in a shell is a rule the next shell has to rewrite.

This mirrors the split core already makes with its hosts ([ADR 2](../adr/0002-core-is-a-host-agnostic-library.md)):
the thinking is portable and the wiring is the platform's.

**A client's lifetime is the shell's to end**. Once created, a client holds things that run without
being asked: the reachability probe, which schedules its next ask after every answer and after every
failed request; the action watcher's tempo; and a drain waiting on another process's lease to lapse.
In a browser tab those go when the page does. In a process that is expected to end — a Raycast
command, a script, a test — they hold the event loop open, and the process does not end until they
are let go. `close()` is what lets go: it stops the probe and the watcher and clears anything
waiting, and what was written to the store stays written. A shell that builds a client for a process
that ends owes it a `close()`; a web shell holds one client for the life of the page and never needs
it. A client that has only been told it is not watched (`watched(false)`) schedules no probe either,
which is what a process that only captures can start as, but `close()` is the contract and the other
is a tempo.

**A drain always returns**. A store call that throws while one operation is sent — the lease, the
read after a lost lease, or the write that records a failure — is reported through the client's
error report and ends that attempt only. The entry is left for the next drain, and what is queued
behind it on the same item waits for that drain too, so a tag never overtakes the capture whose
lease failed. A failure to record a refusal puts the entry back as the store still holds it, leased,
and the refusal's undo is not run; another drain takes it up once the lease lapses. A drain that
waited forever on a failed send would freeze its process, timers and all.

**Only the pool's answer refuses**. Once the pool has taken an operation, a store that then fails to
let go of its entry, or to hold what the operation queues after it, is reported and is not a
refusal: the operation is settled as landed and its answer drawn. An answer the client cannot draw
is reported the same way, and the optimistic copy stands until the item is next read.

**A landed entry the store kept is removed as soon as the store allows**. This process never sends
it again. Removing it is tried again with nothing asked of the client: ten seconds after each try,
and ten seconds before its lease lapses — counted from when the send began, which may have used most
of the minute — whichever comes first; and at every drain, before anything else about its items is
sent. Each of those tries is a drain, so what is parked as unreachable goes at the pool again with
it. What follows it on its items waits until it is gone, so an untag never reaches the pool ahead of
a tag that might yet be sent again. It is tried once more when the client is closed, and one the
store still holds then is reported as held. Its bytes are let go of only once the entry is gone. So
a store that recovers at least ten seconds before the lease lapses has the entry removed before any
other process may take it up, provided this one is still running at the next try or closes.
**Otherwise a replay is possible**: another process over the same store takes the entry up once its
lease lapses ([ADR 48](../adr/0048-an-operation-is-leased-for-sending.md)), and a process that
started over the store before the entry was removed — a reload, most often — sends it as any entry
it reads back. An operation is idempotent only under its own id, so a replay that arrives after the
person did the opposite — an untag after the tag — undoes that, and a trigger tag replayed after its
route was cancelled files the item again.

**A request has a limit**. The same pool that answers nothing is why: without one, a single request
waits forever and the outbox never learns the pool is unreachable. `timeout` on the client's config
is how long one request may take, defaulting to 30 seconds, and it counts from the request rather
than from the client — one limit shared across a client's lifetime would fire once and abort
everything after it. Giving up reads as unreachable, the same as a socket that never opened, so the
operation keeps its place in the outbox and goes again.

The limit must stay under the outbox's own lease of 60 seconds, and a client is refused at
construction with one that does not. A lease says *this process is sending this operation*, and an
operation still on the wire when its lease lapses is one another process is free to send a second
time. That ceiling is also the constraint on uploads: an asset whose bytes cannot cross in 30
seconds is one no drain will ever finish, and raising the limit for it means raising the lease
with it. The limit and the close are combined into one signal with `AbortSignal.any`, which is
where the client's browser floor sits: Chrome 116, Safari 17.4, Firefox 124.

`close()` does not wait for a call that has not settled — it abandons a request already on the wire.
Waiting is not something a shell can afford to promise: a pool that accepts the connection and never
answers, which is what a tunnel dropping mid-request looks like, holds the request open with nothing
to time it out, and a shell that waited for its last call would never end. So a shell may close on a
drain it has stopped waiting for, which is what the Raycast capture command does once its note is
safely in the outbox. What was being sent is written back as unreachable, and the promise `close()`
answers settles once it has been, **and once every change to the cache already made has reached the
store**: the cache is followed into the store a write at a time, and a process that ended with
writes still queued would start next time from a cache older than the one it closed. Abandoning is
quick — every request still to go fails on a signal already fired — so a shell can afford to await
it, and one whose process is killed when it moves on must: Raycast ends a command the moment it pops
to root, and a process ended mid-write leaves its operation leased, unsent until the lease lapses
and something drains again.

Closing does not undo. The signal a close fires does not un-fire, so a closed client sends nothing
further: what it is given is written to the store and waits there, which from the outside is
indistinguishable from a pool that cannot be reached. **The cache stops following into the store at
the close**: an operation given afterwards is written to the outbox, but the copy it draws is not,
and a sign-out afterwards leaves the store as the close left it. The next client over that store
draws the item once the operation lands. A client is therefore built for a piece of work and closed
when that work ends. Binding one to a view is the shape to avoid — a render that unmounts and mounts
again leaves the second mount holding a client the first one closed, and every capture made through
it looks offline.

### The surfaces

A client presents four surfaces, each a thin projection of core:

- **Capture** — composing a new item and handing it to the pool. Before hand-over it is the
  client's alone (see [editing](#editing-and-the-hand-over-seal)).
- **The feed** — the pool read chronologically and completely ([core.md](core.md)), newest first by
  default, paginated by a capture-time **position** and walked by following the `next` link
  [http-v1.md](http-v1.md) hands back. A read surface: it never drains. It may be read by when each
  item was **processed** instead, and its position is then a processed-at time (see [reading the
  feed by when items were processed](#reading-the-feed-by-when-items-were-processed)).
- **The queue** — the pool read as unprocessed, unarchived items, oldest first by default.
  Presented as **one scrollable list** (see [the queue](#the-queue)).
- Either may be **drawn from the cache** rather than from the pool (see
  [surfaces drawn from the cache](#surfaces-drawn-from-the-cache)), and carries which it is.
- **An order** — which end of a surface a reader starts from. A default per surface and a
  parameter of a read, never a stored preference.
- **A key** — which instant the feed is ranked by, capture time or processed at. Capture time by
  default, and the only key the queue has. A parameter of a read, as the order is.
- **A filter** — a set of tags every item on the surface carries, and on the feed also the states,
  destinations and sources an item meets one of each ([CONTEXT.md](../../CONTEXT.md)). Named when a
  surface is arrived at, never stored, and carried by the surface's state so a shell draws what it
  is filtered by from the same place it draws the rows (see [a filtered
  surface](#a-filtered-surface)).
- **An item** — its payload, tags, enrichment state, suggestions and routing records, and the
  actions that process it. Every item a surface holds also carries a **routing summary**
  ([core.md](core.md#routing)) — how many records, how many pending, where they went — so a row says
  what became of an item without a request of its own; the records themselves are read when a person
  opens one. **It is read by id whether or not a surface has ever drawn it**, which is what makes it
  addressable: `item` reaches the pool for any id, and answers what it drew, whether that was the
  pool's answer or the client's own copy, and what went wrong where the pool did not answer — the
  same three things a surface reports, about one item. An item the pool answers *no such item* for
  is an absent item with no failure beside it: the pool decided, and a link that outlives what it
  names is not a failure of anything. What the pool answered is a
  [read-back](#how-the-cache-is-written): `item` answers the pool's copy, while the cache keeps its
  own where an operation on the item is still to send, and an item opened as processed leaves the
  queue. A pool that did not answer leaves the cached copy as it was. What the client holds is then
  followed rather than re-read (`held`), so a mutation made where one item is drawn marks it the way
  it marks a row.

### The queue

The queue is presented as **one scrollable, paginated list** of unprocessed items, oldest first.
The person scrolls it freely, up and down, and picks the item they want to process; the interface
*nudges* toward the oldest but enforces no walk. An item leaves the list only when it is actually
processed — routed or archived — which the pool decides, not the scroll.

- **There is no skip action.** Scrolling past an item is a skip, and a skip changes nothing
  ([core.md](core.md#the-queue)). The client enqueues nothing and stores nothing for it.
- **The client holds no processing position.** Where core has got to is nobody's — core does not
  hold one ([core.md](core.md#the-queue)) and neither does the client. Where the person has
  *scrolled* is a **scroll mark**: local view state, kept per shell to restore a view on reload,
  never synced and never a **position** in the domain sense ([CONTEXT.md](../../CONTEXT.md) reserves
  that word, and warns it is "never the frontend's idea of how far processing has got"). A scroll
  offset does not translate across devices or viewports, so nothing tries to carry it between them.
- **The list reorders under the reader, and that is sound.** There are three kinds of event
  ([core.md](core.md#the-queue)), and none of them moves an item, the key being capture time. One
  **arrives** — a capture, or a revision, which is a capture — carrying a capture time of now, which
  places it at the newest end, ahead of a reader working the oldest. One **removes** an item —
  routing, archiving, being revised from — and a reader who had not reached it was never meant to
  see it. The third **returns** it, at the capture time it left with: an unarchive, or an abandoned
  delivery, which may land *behind* a reader who has already paged past that position. Fresh work
  therefore accumulates at the far end while the oldest drains, and returned work reappears where it
  was. An amendment is none of the three: it changes what a row says and never where it sits.
- **A returned item is the one case the client places itself.** Because it comes back at an
  unchanged capture time rather than at the newest end, the client inserts it by rank, and only
  inside the window a page has actually read — past that, the pool's own next page carries it. A
  client that appended to the end of its window would sort a returned or freshly captured item
  ahead of older work still to be read. It places by rank in whichever **order** the surface is
  being read, not in the default one.
- **A row also leaves without a read**. The action log the client watches on its own tempo is where
  it learns that something processed an item it holds — a trigger tag, or another device — and the
  row goes then ([the action log](#the-action-log)). Arriving is what covers the stretch a paused
  watcher missed, rather than the only thing that keeps the queue true.
- **And one arrives or returns without the reader asking**. A capture made elsewhere, a revision, an
  unarchive or a delivery given up on is heard from the same log, the item read, and placed by rank
  inside the window a page has read, as a returned item is placed. A capture is the newest thing
  there is, so it lands at the head of a surface read newest first, and at the far end of one read
  oldest first only once that has been read to its end — the pool's next page carries it otherwise.
  A returned item keeps its capture time and lands wherever that sorts.
- **Arriving from the start**. `enter` is told whether the surface is **come to** or **come back
  to**, which is the shell's to say ([shell.md](shell.md)). Come to `fromStart`, either surface is
  cut to its first page, drawn while that page is read again, and what was walked past it is let go
  of; the feed and the queue alike. What follows is coming back.
- **Arriving at the queue reads it again**. A surface a reader returns to is not a surface that
  stopped changing while they were away: a trigger tag fires, another device processes something,
  and the queue then holds rows the pool no longer names. So entering the queue reads it from the
  first page. **The feed does not**, and the asymmetry is the domain's rather than a convenience:
  the feed accumulates and nothing ever leaves it, so a fresh first page there answers a question
  nobody asked, where being right about what is left is the queue's whole job. A feed come back to
  reads nothing at all, not even the page past where it stood, which would grow it by a page on
  every arrival. A surface nobody has read yet is read for the first time either way.
- **The fresh page corrects the head, and the walked tail is kept**. A first page answers for its
  own window and for nothing past it, so a row inside that window the pool no longer names has left,
  and one below it stays: nothing was read that says otherwise. The position is the walked one, not
  the fresh head's — the surface still reaches where it did. This is what makes arriving cheap
  enough to happen as often as it does: **opening a capture is leaving the register**, so a reader
  four pages into a drain session arrives afresh every time they look at a row, and may not be
  charged those four pages for it.
- **A read that fails changes nothing** — what was walked is still drawn, with the failure beside
  it, because a read that did not answer is not a reason to hold less than before it was made. A
  **turn** is the one exception: the rows drawn and the position they were read at belong to the
  order being left, so a turn that fails gives them up rather than claiming an order its position
  is not in.
- **A read does not take back what moved on while it was out**. A page's answer is a
  [read-back](#how-the-cache-is-written), so each item it names is settled onto every page it
  belongs on, the other surface's included, except where the held copy is kept. A kept copy is on
  the page only where it belongs there, so an item archived as the queue is read again — come back
  to before the archive has reached the pool, or reached it after the read was asked — stays off the
  queue rather than being drawn again until the archive's own answer takes it away. The other way
  round, an item an operation still to send puts on a page — a capture, an unarchive — stays on it,
  placed by rank where the page reaches, though the pool's answer cannot name it yet.
- **Which end a reader starts from is the reader's**, on the queue as on the feed
  ([CONTEXT.md](../../CONTEXT.md)). Each surface has a default — oldest first for the queue, which
  is why it is a queue, newest first for the feed — and a read may name another. Naming an order the
  surface is not already in **turns it around and reads it again from the start**: a position
  belongs to the order that produced it, and two orders cannot be stitched into one list. The order
  a surface is in is part of what it reports, so a control can draw it. **Naming another key turns
  the feed the same way**, and for the same reason: a position belongs to its key as well as its
  order.
- **How many items the queue holds is a count, not a page**. A surface that has read two pages knows
  two pages, so the client reads the pool's own count from `GET /v1/counts` rather than counting
  what it walked. It is `undefined` until the pool has answered once, keeps its last answer when the
  pool is out of reach, and is **not persisted**: a count is about now, and yesterday's read back
  from the store would claim what the pool no longer holds. It is read again whenever something the
  client can see may have moved it — a drain that sent anything, the watcher seeing the pool act,
  and a route, a mark or a cancel this client made — and asked for again while a read is out, it
  reads once more rather than once per ask. The pool coming into reach is the caller's to read on,
  as it reads destinations, templates and tags then; the client does not read it on a return itself,
  so a return is one read rather than two. The read after a drain happens **inside** the drain, as
  the tag read does: an answer is evidence of reach, and a return it causes rides the drain rather
  than starting one. What this client has not sent is not counted, being the outbox's to say.
- **How much was captured today is read with it**. The read asks `GET /v1/counts?since=` this
  device's midnight, and `counts.capturedToday` holds the answer's `captured` on the same terms as
  the queue's count: `undefined` until answered, kept while the pool is out of reach, never
  persisted. The day is the device's, so the pool is told the instant. **The client reads it again
  once the device's midnight has passed**, found by the calendar rather than 24 hours on, so a day
  that changes the clock still turns at midnight. It looks at the clock at least once a minute,
  from its first read until `close()`, and when it is watched again, so a device that slept through
  midnight, with the shell in front or not, turns within a minute of waking. A look reads only the
  clock; the pool is asked only when the day has turned. From the turn until the pool answers for
  the new day, `capturedToday` is `undefined` rather than the day before's, and the queue's count
  stays as it was.

### A filtered surface

The feed and the queue may each be read through a **filter**, which the pool
answers ([http-v1.md](http-v1.md#the-feed)): the client holds a capped cache and only the pages it
has walked, so a filtered reading made from them would be silently short of what the pool holds.

- **The whole page is kept beside the filtered one.** A surface holds its whole page and, while a
  filter is on it, one filtered page. Arriving through a filter the surface is not already read
  through starts the filtered page afresh; arriving through none drops it, and the surface is its
  whole page again **as it stood** — the reader's place in it was never given up, which is what
  leaving the queue for a moment has been kept cheap for everywhere else. Arriving at the queue
  still reads its head again, filtered or not ([the queue](#the-queue)); arriving back at the feed
  reads nothing past where it stood. A signed-out or changed pool empties the filtered page with
  the whole one, and keeps its filter: the shell still names it.
- **The filter is the client's to tidy.** Each tag is trimmed, a blank one is dropped and the same
  tag named twice is one, so what the pool is asked and what the page is kept by are the same set.
  States, destinations and sources are tidied the same way, without the trim, an id being matched
  exactly. States and destinations are the feed's, and a filter naming one is never asked of the
  queue; a source is asked of either. **Words are folded into terms** ([ADR
  70](../adr/0070-a-filter-may-name-words.md)) by `@notemap/text`, the function the pool folds with,
  and asked of either surface as one `words` parameter. Words that come to more than the pool takes
  are refused here, as `words-too-long`, before the pool is asked, so a surface drawn from the cache
  says the same as one the pool answers.
- **One rule keeps every page**: an item is on a page where the surface's own condition holds —
  anything for the feed, unprocessed for the queue — and it carries every tag the page is filtered
  by, judged against the copy the client holds. It also meets one of each kind of the rest the
  filter names: a state, read from its archive state, its routing summary and `revisedInto` as the
  queue's own condition is; a destination, read from the ids its routing summary's `to` names; a
  source, read from its own. And its words hold every term the filter names: the strings of its
  payload's content and the filenames of the assets the pool answered it with, folded and matched by
  the same function the pool's store uses, so a page drawn from the cache and one the pool answers
  keep the same items. Every change that could move an item between pages asks it: an arrival, a
  settlement, a decision, an archive and its undo, and a tag or an untag. So taking a filter's tag
  off a row takes the row off the filtered page and leaves it on the whole one, and tagging an item
  the client holds into a filter places it on the filtered page where the page reaches, on the terms
  a returned item is placed ([the queue](#the-queue)).
- **The watcher applies tags as well as processing** ([the action log](#the-action-log)): an
  action saying a tag was added or taken off changes the copy held of its item, and the pages follow
  by the rule above. An item the client does not hold is not read for a tag, and is on the next
  read. Nor is a tag this
  client has its own change to still unsent: the copy already says what the person did last, and
  an older action from the log would undo it until the change settled.
- **A filter on a destination is answered offline too**. The routing summary names each destination
  by id, so the copy the client holds says where an item was routed without its records, and a route
  this client makes is folded into it from the record the pool answers.
- **A filtered page is not persisted**, and neither are the whole pages; a reload arrives through
  whatever filter the shell names and reads it again. With the pool out of reach it is **drawn from
  the cache** ([surfaces drawn from the cache](#surfaces-drawn-from-the-cache)), filtered by the
  same rule, and marked as drawn from the cache like any other.
- **A read lands on the page it was asked for.** One of the whole surface lands on the whole page
  even while a filter is on — the reader goes back to it — and one asked through a filter since
  lifted or changed lands nowhere: its rows are cached, and its position belongs to a page nothing
  draws.
- **What a filter is chosen from is the whole list of tags in use**, the read cache it was ([the
  outbox](#the-outbox)) and what completion offers. There is no reading of the tags beside a filter:
  any set may be put on a surface, one no item carries all of included. Destinations and sources are
  chosen from the destinations and the sources in use the client already reads, on the same terms.

### Reading the feed by when items were processed

The feed may be read by when each item was **processed**, which the pool answers on every item as
`processedAt` ([ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md)).

- **A page is kept by its key, its order and its filter.** A page read by one key is never
  extended by a read under another, and a read lands on the page it was asked for, on the terms a
  filtered read does ([a filtered surface](#a-filtered-surface)). Rank, placement and what a page
  is drawn from all read the key the page was read by.
- **`processedAt` is the pool's.** The client takes it from every item the pool answers and never
  works it out from what it holds, which cannot: the routing summary carries no record times.
- **A decision this client makes moves the copy's `processedAt` forward.** A route or a mark
  reaches the pool before it is anything, and the record it answers carries its decision time,
  which is the key itself: the copy takes it exactly. An archive may wait in the outbox, so the copy
  takes the operation's own time until the pool's item replaces it. An edit moves nothing. A row
  read by when it was processed moves to the newest end then, live, as an arriving row does.
- **An undo waits for the pool.** A cancel or an unarchive takes away a fact the key may have come
  from, and the client cannot tell which fact is left. The row keeps its place until the pool's
  item says where it now sorts.
- **The watcher reads the item again** for an action that can move its key: a capture, a
  revision, an archive or an unarchive, a template firing, a delivery failing or abandoned or
  cancelled, a delivery landing, and a Manual mark amended, which can change what the item's
  routing summary names. Several of these say nothing about the instant the key took
  (a landing's `at` is when it landed, not when it was decided), so the item read is what moves the
  row, through `GET /v1/items?id=…` as an arrival's is. A revision, an archive and a delivery
  failing are read for this alone, so only while a feed page is read by when items were processed,
  and only for an item the client holds; the rest are read anyway. An amendment moves nothing.
- **Drawn from the cache, the feed read this way ranks by the `processedAt` each copy holds**,
  in whichever order it is read.

### The action log

**Everything the pool has done is read, and none of it is held.** A client reads
`GET /v1/actions` a page at a time, taking an **order** and, where a reader has narrowed it, one
subject, one batch and any set of kinds. It is not one of the surfaces: there is no held page, no projection to subscribe to and
no reconnect that reads it again. What has been walked belongs to whoever is looking at it, and
goes when they do.

- **A position, not a URL.** A read continues from a position in the domain's terms — the instant
  and the id of the last row the previous page handed out ([CONTEXT.md](../../CONTEXT.md)) — which
  the client reads out of the `next` link `/v1` answers rather than passing back. A client that
  hands its callers a URL has leaked the wire into the surface. The position is absent on the last
  page, which is what says it is the last.
- **It is not in the cache and not in the store.** The log is read for diagnosis rather than
  drained, so persisting it would grow what every client writes to disk for no offline gain, and a
  pool out of reach answers nothing rather than a stale page. Reading it does not seed the item
  cache either: the subjects it names are ids, not items. **`hold(ids)` is how a reader seeds it**:
  the items among `ids` the cache does not hold are read in as few requests as the pool allows, a
  hundred ids to one ([http-v1.md](http-v1.md#items)), and kept as any item read is — one already
  held is not asked for, and one held by the time the answer lands keeps its own copy. It answers
  the ids the pool holds none of, which is how a shell tells a purged item from one still being
  read. The history [retention](#what-the-cache-keeps) bounds what this adds.
- **A subject filter is never validated.** The log outlives the material it describes
  ([core.md](core.md#the-action-log)), so an id no item has is a filter matching nothing.
- **A batch is read in pages of 500**, the most the pool answers at once, where any other read takes
  25. A batch's entries are bounded by the batch, and a reader reading one wants the whole of it
  rather than a page to scroll. A pool that refuses 500 as `limit-too-large` is asked again at 25.
- A refusal and an unreachable pool are told apart here as they are everywhere else; the caller
  is the one that decides what to draw.

**What a kind of action is, the client says once**, so no shell keeps its own list. Each set of
the pool's kinds has a predicate over one:

- **The failures**: `delivery-failed`, `work-failed`, `work-abandoned`.
- **The route endings**: `routed`, `delivery-cancelled`, `delivery-failed`, `work-abandoned`.
  Whether one action ends its route reads its detail as well: a `delivery-failed` the pool will try
  again is not over. A failure that is over has the `work-abandoned` the pool writes beside it in the
  same change, and the second ending of one record changes nothing.
- **The routing kinds**, those about a routing record: `routed`, `delivery-failed`,
  `delivery-cancelled`, `delivery-withdrawn`, `delivery-reinstated`, `mark-amended`.
- **A failure's code and words**, read from an action's detail.
- **Whether the pool will try again**, read from a `delivery-failed`'s own `retrying`. An entry
  written before the pool said so is read by its code: `unreachable` and `delivery-unprepared` are
  the failures the pool retries, until a delivery's attempts run out.
- **A rejection**, read from a failure's code, `rejected-by-destination`: the destination turned the
  delivery down. It is how a shell tells a rejection from every other failure that is over — one
  given up on after its retries, or one whose outcome nobody knows.

**The log is also how a client learns what it did not ask about**. `watch()` answers what the pool
has done since this client started looking, in the order it happened, so a delivery that fails
minutes after the decision is something a shell can say rather than something a person has to go and
find. It reads the same route on its own tempo and holds one thing: a **mark**, taken from its first
read.

- **The first read is the mark and says nothing.** Everything before a client started looking is
  history, and a shell that opens by announcing yesterday is worse than one that says nothing.
- **It asks only while the client is watched and the pool is answering**, and asks at once on
  regaining either. It cannot ride the reachability probe: an answered request pushes that probe
  out, so a client whose requests are being answered never sends one — which is exactly when
  somebody is here to be told something.
- **It answers a page, and says when there was more than a page.** A client that was away for a day
  gets what one read holds and a mark that there is more, which is the log's to show rather than
  this to enumerate. A reader that is told there was more is being told to go to the log, not handed
  a page to read out.
- **And reads every drawn surface again when there was more**. What happened before the page is not
  in it to apply, so a row processed elsewhere would otherwise stay on the queue until it is next
  read. Every surface something has read — the pool's own answers as well as one drawn from the
  cache — is read again from its first page, and so is the whole page kept beside a filtered one,
  which lifting the filter goes back to. The log is not paged back through. A page the pool answered
  is joined to what was walked below its fresh head, as arriving at the queue joins it: rows keep
  their place, the surface keeps its depth and its position. A read of the next page that lands
  across it — one already on its way, or one asked for once that one landed and while the head is
  still out — extends the surface as it stands when the read answers, so long as the surface still
  stands at the position the read went on from: no row is skipped, and what the fresh head brought
  in or moved stays as the head drew it. Where the surface has moved on from that position since,
  the read extends the rows it was asked from, less those that left. One drawn from the cache is
  replaced by the first page, as after a return. **The cost is the walked tail**: a row below the
  first page that an action older than the log's page changed stays as drawn until that part of the
  surface is next read.
- **A read that fails says nothing.** Silence is not an event; reachability is what a person reads.
  **A read that answered and could not be applied is reported** through the client's error report,
  and the shell is still told what happened: the mark has moved past it, so it would otherwise be
  lost without a word.
- **It is lazy.** A client nobody asks to watch never asks the pool anything on its own.
- **It can be asked now**. `ask()` reads at once rather than on the tempo, and the tempo counts
  again from that read. It is for a shell that knows when something is due — a fired template's
  window closing — and asks nothing while the gates are shut or a read is already out.
- **It maintains the surfaces as well as reporting them**. An action that says an item was processed
  — a template fired, routed, archived, revised, purged — takes that row off the queue before
  anything is told about it, so one read serves the corner and the surface both and a queue emptied
  from another device empties under the reader. It stays lazy: this happens on the watcher's own
  reports, and a client nobody watches has no watcher to make one. Not while this client is sending
  an operation on that item: the row is left to that operation's answer, which lands in the same
  change that takes the operation out of the outbox. An operation waiting to be sent, or one another
  process over the same store is sending, does not hold the row; an entry another process sent is
  read back when it leaves this outbox ([the outbox](#the-outbox)), which takes the row off once the
  pool has processed it. Where the answer was made before the item was processed elsewhere, the row
  stays until the queue is next read.
- **It applies a tag added or taken off** to the copy held of the item it names, so a cached item's
  tags stop going stale while the pool is changed elsewhere and a [filtered
  surface](#a-filtered-surface) follows another device.
- **It reads a held item again where an action changed its routing** — a template fired, a delivery
  routed, cancelled or abandoned. An action names an item and no summary, and folding counts from it
  would count twice a record whose answer was already folded, so the item is read rather than
  guessed. Not while an operation on that item is still to send: that operation's own answer settles
  it, and a read now would overwrite the optimistic copy. Without the read, a cached copy that says
  an item is work after the pool has filed it is persisted, and outlives the session that drew it.
- **It reads what arrived or returned, held or not**. An action names an id and carries no item to
  place, so the item is read — every one a read of the log names in one request
  ([http-v1.md](http-v1.md#items)) — and placed by rank on every page whose window reaches it, a
  [filtered](#a-filtered-surface) one only where it carries the filter's tags. What it reads:
  - a `captured` subject and the revision a `revised` entry names in its detail, **where the
    client does not already hold the item**. One it holds is not news: its own, applied by the
    outbox before the pool heard of it — an outbox entry leaves in the same change that draws its
    answer, so there is no moment it is neither — or one a read already drew.
  - an `unarchived`, `delivery-cancelled` or abandoned delivery's subject, held or not, since it
    may now belong in a window that never had it. Whether it is work again is the read's to say.

  Not where an operation on the item is still to send, nor a revision of an item with an edit still
  to send, that revision being the edit landing. The answer is a
  [read-back](#how-the-cache-is-written): an item with an operation queued while the read was out
  keeps its optimistic copy, and an item the pool leaves out of its answer is forgotten.
- **It says which items arrived from elsewhere**. A report carries `arrived` beside `actions`: the
  captures and revisions it is reading because this client did not hold them. It is the shell's way
  to tell another device's capture from its own without reaching into the cache, and it says nothing
  about returns, which the entries already describe. **A report does not wait for those reads**,
  which go on beside it — a shell that wants the item watches for it, and one whose read failed
  never comes.

### The outbox

Every mutation a client makes is an **outbox operation**: applied to the client's cache at once,
so the interface never waits, and drained to the pool — immediately when the pool is reachable, on
reconnect when it is not. The online client is the offline client with a fast drain; there is one
mutation path, not two.

**The vocabulary is closed, and each operation answers for itself.** There are seven, listed below,
and the list is this spec's to change — not something that grows as routes are added. Each carries
what it knows in one place: which items it is about, what opposes it, how it applies to the cache
and how it reverses, and how it reaches the wire. Every one has a route. The engine holds no knowledge of any particular operation, and
a kind declared without an answer fails the build rather than throwing when someone reaches it.

**The vocabulary.** An operation is one of:

- `capture` — a new item;
- `edit` — a change to an item's content ([editing](#editing-and-the-hand-over-seal));
- `tag` / `untag` — classification;
- `archive` / `unarchive` — queue state;
- `batch` — one tag, untag, archive, unarchive or Manual mark for many items, as one request.

**A batch is one operation about many items** ([ADR
67](../adr/0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md)). `batch(items, action)` creates
the batch's id, enqueues one operation and answers the id. A resend from the outbox carries the same
id, so the log groups what every attempt wrote.

- It drains after everything already queued for any of its items, and everything queued for them
  afterwards waits for it. An operation about one item is the case where that list has one entry.
- It is drawn as each item's own operation would be: an archive takes every row off the queue, an
  unarchive puts them back, and a tag is drawn on, or taken off, every item. A Manual mark is drawn
  only once the pool answers, since the place it names can be refused.
- **The pool answers each item on its own, and the client takes each answer.** Every guess is
  taken back and every item the pool returned is put in its place, so an item the pool refused is
  left as it was, and the operation has still landed. Only a batch refused whole is a refused
  operation.
- **A batch names at most `MAX_BATCH` items, 500**, what the pool takes in one request. `batch()`
  refuses a bigger one with `limit-too-large` before anything is queued.
- `batches` holds the batches made since the client started, by id, with what the pool answered
  for each item once it has: every one still waiting, and the latest 50 answered. Nothing stores
  it: a batch is a gesture, and what each item came to after that is the item's and the log's to
  say.
- **Calling one off is `routing.cancelMany`**, one request for all of the batch's reservations,
  answered per record with the item it gave back, which the client takes as it is. Like `cancel`, it reaches the pool directly and is not queued. A batch still
  in the outbox has fired nothing, so it has nothing to call off until it drains.

**One operation can be waited for, and says how it ended**. `capture` answers the item beside the
id of the operation it queued. `tag` answers that id, or nothing where it cancelled out against, or
lost to, an untag still to send. `drained(operation)` answers how that operation left the outbox,
whatever else on its item is still to send:

- `landed`: the pool took it. An operation another process over the same store took out of it
  answers this too, since the store does not say how that process ended it.
- `refused`, with what the pool said: it stays in the outbox, refused, until it is dismissed or
  cancelled out by an opposing operation, and answers `refused` after that too.
- `dropped`: it left unsent, because it was recalled, dismissed, or cancelled out by an opposing
  operation before the pool was asked.

The outbox records each exit as it takes it. Only an operation another process took out is
answered from its being gone from the store, and that answer is `landed`. The answer is kept for as long as the client runs, so asking after the operation has left still
answers how it left. An id the client never held is rejected. `drained` never answers while the
operation stays in the outbox: one parked while the pool is out of reach waits for the drain that
sends it, and one still there when the client closes is never answered. A caller with a deadline
races it, and reads a deadline that passes as still waiting. A shell that wants to know how its own
gesture ended waits on this, rather than on the item leaving `undrained`, which a later operation
on the same item would hold back, or on scanning the outbox.

**What is undrained is answered both ways**. A shell draws two marks from the outbox and they answer
different questions, so the client answers both: how many operations have not drained, for the one
count in the chrome, and the items those operations are about, for the mark on a row. Each item comes
with the `at` of its earliest operation still to send, which is how long its work has waited, so a
mark drawn after a reload shows the work's real age rather than counting from the reload. A batch
counts once and marks every item it names, each with the batch's `at`. A refused operation is in neither — waiting will not
settle it, and it is shown and dismissed rather than drained. Note that this is wider than the
operation state also called `pending`: an operation being sent, or left unreachable, is undrained
too.

**A shut door is not a refusal**. The daemon answers `401` where nobody is signed in or a credential
lapsed, and that is not the pool having weighed the work and said no — it never looked at it. A
`401` reads as `Unauthenticated` and parks the entry `unreachable`-shaped: the optimistic state
stands and it drains when someone signs in. Reading it as a refusal would be terminal, so a session
that expired while the shell was away would burn every capture queued behind it, which is data loss
wearing a refusal's clothes. It is kept apart from `Unreachable` because a surface has to tell them
apart: a daemon having trouble is waited out, a door is waited on by a person. A `403` stays a
refusal — an access token on a token route will not start working. **A `401` answering `login` is
the credentials turned away**, so it says `wrong name or password` rather than that nobody is signed
in. Which of the two was wrong is not said, as the daemon does not say it.

**Routing is not in it.** Marking an item processed by hand is routing to the user destination
([core.md](core.md#the-queue)), and routing is a decision that must reach the pool
([sync.md](sync.md), [ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)):
the outbox carries captures and classification, never deliveries. So a client that cannot reach
the pool can capture, tag, archive and edit — triage — but cannot route or mark an item processed.
This asymmetry is deliberate and the interface makes it visible: an archive is available offline; a
route or a marking is disabled until the pool is reachable, rather than queued into a promise the
outbox cannot keep.

**A route answers a pending record and when it comes due** ([ADR
69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)). `routing.route`
resolves to the record and `until`, the end of the undo window, and never to a landing: the pool
attempts nothing until then. The client learns of the landing, or of the destination refusing, from
the log, as it does for a fired template, and reads the item again on it. Nothing changes in the
outbox, since the window opens at the pool when the decision lands there.

**A preview and an output are reads that reach the pool, and neither is queued**. Asking what a
destination would write is a question only the pool can answer, and one whose answer describes a
moment — queuing it would mean asking later and drawing the answer as though it were about now.
Reading what a delivery produced is a fetch of bytes the pool holds, on the same terms as an
asset's. Both fail rather than waiting when the pool is out of reach, and neither is kept: a preview
is indicative and stale the instant anything changes ([core.md](core.md#routing)), and an output is
read by someone who went looking for it.

**Editing destinations is the second exception, on the same terms** ([ADR
20](../adr/0020-destinations-are-pool-state.md)). Destinations are pool state and a client reads
them like anything else, cached for display. Creating, editing, retiring and deleting one are not in
the outbox: whether a root exists, and whether settings satisfy the kind registry the daemon is
actually running, are questions only the daemon can answer, so an offline edit would validate
against a cached schema and hand back an acceptance the pool may then refuse. The settings screen is
readable offline and its controls are disabled, like a route.

**The destinations cache is read two ways**. `all` is the observable a screen renders from. `held`
answers the same cache **now**, for the callers that are not a rendered screen and have nowhere to
hang a subscription — naming a destination inside a line of text is a question with an answer rather
than a thing to redraw. Both read one cache, so they cannot disagree, and neither reaches the pool.

**Routing templates are cached on exactly those terms**. They are pool state a person configured,
small enough to hold whole, and a composer offers them beside the destinations — so `all` and `held`
mean here what they mean there, and a client opened cold against an unreachable pool still offers
every template it last read. Editing one is **not** an outbox operation, for the destination's
reason: whether a pattern names a field this daemon declares, and whether a trigger tag is free, are
questions only the pool can answer, so an offline save would validate against nothing and hand back
an acceptance the pool may then refuse.

**Pool settings are cached on the same terms again** ([ADR
50](../adr/0050-pool-settings-are-pool-state.md)). `client.settings` sits beside `destinations` and
`templates` with the same `all`/`held` pair, persisted and hydrated the same way, and dropped when
the pool identity changes or when the device signs out, on the same terms as the destinations and
templates caches. Changing one is **not** an outbox operation, for the destinations' own reason: a
change validated against a cached list of known names would hand back an acceptance the pool may
refuse.

**`held` distinguishes "not yet read" from "read and off"**, which destinations' and templates'
`held` never had to: an empty destinations list is a true answer, absent is not one. A pool setting
is answered `undefined` until the first successful read lands — never guessed from the setting's
own default — which is what lets a reader **fail closed**. `value(name)` answers one setting the
same way, absent where it has not been read, so a reader that must fail closed asks
`value(name) === true`. A cold client, or one whose cache was
dropped because the identity changed, treats a setting it has not read as off; one that read it once
and has since gone offline goes on honouring what it last read, on the destinations cache's own
terms. Fail-closed therefore bites only on a genuinely cold client, where the cost of being wrong is
an outbound request nobody asked for. **The keys do not fail closed**: the shell takes a command's
default where `keys` has not been read
([ADR 89](../adr/0089-the-keys-are-the-pools-and-only-what-was-changed-is-kept.md)).

**A value is a boolean or a map of keys.** `change(name, value)` takes a boolean, or for `keys` one
command with its key, `null` for none, or a reset. The pool merges it, and the client caches the
whole list it answers.

**The destination kinds are cached on the pool settings' terms.** `client.destinations.allKinds`
is the observable a screen draws a destination by: its kind's label, unit and form
([core.md](core.md)). It answers `undefined` until the daemon has said which kinds it has, never an
empty guess. The kinds are persisted and hydrated with the rest of the cache, so a client opened
cold against an unreachable pool still draws each destination as its kind says, and they are
dropped with the rest when the pool identity changes or the device signs out. Every
`destinations.load()` reads them again beside the destinations, without waiting on them: a read of
the kinds that fails keeps the kinds last read, and costs nobody the destinations.
`destinations.kinds()` asks the daemon every time and writes what it answers to the cache: a
kind's settings schema follows the accounts the daemon holds, so a form is built from the daemon's
answer and never from the cache, and a read that fails is refused rather than answered from it.
One read is in flight at a time, so a load and a `kinds()` asked together share it.

**`client.unfurl(url)` reads what a link points at** ([ADR
51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md)), straight off `/v1`: outside the
cache, the outbox and hydration, since an unfurl is indicative and the daemon already holds it for
an hour. **It asks nothing** — no request at all, answering `undefined` — unless the pool setting
`unfurl` reads `true` as last read, so a cold client and a pool that does not know the setting are
both off. That is the fail-closed rule enforced here rather than left to each surface. A refusal
comes back as `Refused` like any other; a target that could not be read is an answer with `reached:
false`, not a refusal.

**What a template resolves to is asked, never cached.** `resolve` answers the expanded arguments
for one item, and the expansion is core's: a second implementation on this side would be a second
pattern table drifting from the first
([ADR 35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
So a composer offline can offer a template and cannot draw the filename it would produce, which is
the honest answer — the same shape `candidates` already takes. A template's **report** is asked
per row and cached by nothing, on `describe()`'s terms: whether a vault still has the folder is
somebody else's state.

**A capture may carry tags**. `capture` takes `tags` beside `text` and `asset`, carries them on the
envelope, and draws them on the optimistic item as the source's own — so the item is born classified
and a trigger tag among them fires on arrival, on the pool's terms rather than as a `tag` drained
behind the capture. The pool's answer carries the reservation the tag made, so the capture settles
as a copy that is no longer work, exactly as a drained `tag` does.

**A trigger tag is an ordinary tag to this client.** `tag` is what it is for any tag — one outbox
operation, the same optimistic application, the same drain — and what it does at the far end is the
pool's. This is what makes an offline tag fire: the operation that drains is a tag, so the daemon
applies the template as it arrives and nothing has to look afterwards for tags that ought to have
routed. Two consequences fall out and are accepted. A tag made offline **applies optimistically and
may be refused on drain**, where the template turns out to be stale, which is a refusal the outbox
already holds for a person; and the reservation it makes reaches the cache with the pool's answer to
the tag, which carries it. Until the drain the optimistic copy is still work, as it would be for any
tag.

**A tag and a capture may carry values for what a template asks** ([ADR
63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)). `tag` takes them as
a third argument, and the `tag` operation holds them so an offline tag drains with the values it was
given; `capture` takes `arguments` keyed by tag, and sends only those whose tag it still carries,
and `edit` takes them beside the tags it sends once the edit has landed. Neither changes what the
operation is about or what opposes it: a `tag` still pairs with its `untag` on the tag alone.
Whether a value fits is the pool's to say on drain, on the terms a stale template already is.

**`untag` is where a trigger tag is not ordinary**. A tag that filed the item cannot be removed
while what it filed still stands, so `untag` may come back refused where no other tag's would
([http-v1.md](http-v1.md)) — applied optimistically here like any other, and reconciled by the
refusal the outbox holds. The client neither knows nor guesses which tags those are: what an item's
records say is the pool's, and a client refusing a gesture the pool might allow would be worse than
the round trip.

**A routing record says which template it came from**, in `applied`, and whether the trigger tag
applied it. It is read like any other field of a record; it is what lets a shell offer a cancel for
the one kind of decision nobody pressed a button for.

**What a field could hold is asked, never cached**. `describe()`'s capabilities are read like any
destination's, but a folder's contents, a note's existence, or the tags a vault already uses are
somebody else's state, stale the moment somebody else writes a file — answering a folder listing
from disk while offline would be the client claiming something it cannot know. So
`DestinationsApi.candidates()` is a bare passthrough that goes nowhere near the store, and whoever
asked holds the answer for exactly as long as they keep it, which in the shell is the life of an
open composer and no longer. Out of reach is out of reach: a refusal reads as unavailable rather
than broken, typing still works, and the decision stays a person's to make.

A recorded decision takes the item out of the queue, and **cancelling one puts it back only if the
item holds no other that stands**: processed is derived from holding no routing record that is not
withdrawn ([core.md](core.md#the-queue)), never stored, so a client that assumed a cancel always
returns an item would show work that the pool still considers done. The client asks rather than
assumes.

**Withdrawing and reinstating settle the item from the pool's own copy**. Either one moves the
item's routing summary, its tags (a trigger tag comes off or goes back on) and when it was
processed, all at once, so the client reads the item again after the answer and places it where it
now belongs rather than folding the change in by hand. That read, and the one after a cancel, is a
[read-back](#how-the-cache-is-written). A summary the client works out from records leaves withdrawn
ones out, as the pool's does. `presence` is a passthrough, asked every time and kept by nothing: its
answer is about the destination now.

**A decision is folded into the held item's routing summary as well.** The pool answers the record
it wrote, so the cached copy is brought up to what a re-read would say at that moment — one more
record, one more pending where the delivery has not landed, the place it names added if it is new,
and the template it was made from added on the same terms.
Without it the item stays in the feed drawn as though it had been nowhere until something happened
to re-read it, which is exactly the row a person just acted on.

**Arrival is observed only while the client is watched**. A record that answered pending and lands
later leaves the pool's summary at `pending: 0` and the client's saying otherwise, until the item is
read again. The client does not poll, but the action log does announce it: a watched client reads
the item again on `routed`, and on `delivery-held` as on `template-fired` ([the action
log](#the-action-log)). An unwatched one does not, so a row can still say a delivery is outstanding
after it has arrived, and no row ever claims an arrival that did not happen — which is the direction
to be wrong in.

**The tags in use are a read cache, on the destinations' terms.** A client holds what `GET /v1/tags`
last answered and completes from it, so completion costs nothing per keystroke and survives the pool
going out of reach **and the session ending**. It is not an outbox operation and it is not a
vocabulary: classification drains offline whatever the list holds, and a tag nobody has used yet is
written by typing it. The list is read again once classification reaches the pool — a tag or an
untag, and a capture, an edit or a batch that carries one, since any of them changes what is in use
— **once per drain rather than once per operation**, so a backlog of eight tags asks one question.
The pool having just answered is what says it is reachable. A list held from before the pool counted
unprocessed carriers is read back with each tag's items standing in for them, the most there can be,
so the queue still offers the tag until the pool is asked again.

**The cached lists hold the pool's order**. The tags in use, the destinations and the templates are
held as `GET` last answered them, which is by frecency
([http-v1.md](http-v1.md#lists-a-person-picks-from)), and are never sorted again here. The order is
the last read's, so it is as stale as the list. A reader wanting name order sorts what it holds
rather than reading again: one cached copy per list, not one per order. `remembered` is cached by
nothing, and passes `by` through.

**The sources in use are not cached at all**. `sources.inUse()` is a plain read of `GET /v1/sources`
every time, answering nothing when the pool is out of reach. It is the one read where a remembered
answer would be worse than none: what a settings screen asks it for is whether a source has gone
quiet, and a list from an hour ago cannot say.

**What the pool takes on disk is not cached either**. `storage.read()` is a plain read of `GET
/v1/storage` every time, `storage.measure()` asks the daemon to walk, and `storage.reclaim()` fires
the reclaim; none of the three is an outbox operation and none holds anything. The daemon already
remembers the measurement and says when it took it, so a copy here would be a third answer to one
question — and the cheap half is a fact about a disk this moment, which nothing can be remembered
about. A pool out of reach answers nothing rather than a figure from before: a measurement is
reported with its instant or not at all. Firing a reclaim is a decision about now, like routing, and
cannot be replayed from an outbox later.

**The read caches are read back on start**. The store holds the tags, the destinations, their
kinds, the pool settings and the routing templates as it holds the items and the outbox, written whole as each list is answered, so a
client opened cold against an unreachable pool completes from what it last read, can still name
where things go, and can still offer the templates that file things there ([the
ports](#the-ports--the-seam-for-offline)).

**The outbox is read back on start, and drains on its own.** A client reads its store into memory
before anything is allowed to touch what was read — **hydration** — and everything that touches
state, a mutation, a surface read or a drain, waits for it. Pending operations are **not
re-applied**: the cache was persisted with their effects already in it, so replaying them would
apply each one twice. A crash between the two writes is the cost of that, and it leaves one effect
missing until the operation drains. The drain runs as soon as hydration lands, so work made in a
previous session reaches the pool without the person doing anything, and a **refused** operation
read back stays refused: it is not re-sent and it waits for a person, which is what a refusal is.

**`sending` is a lease, and an operation read back as `sending` is attempted again once it lapses**
([ADR 48](../adr/0048-an-operation-is-leased-for-sending.md)). `sending` says a process is sending
it, and that process may be gone — or may be another one over the same store, still going. So the
state carries `until`: a drain leaves a `sending` whose `until` is ahead alone, and takes up one
whose `until` is past or absent. The lease is a minute. Every operation is idempotent under an id
minted before it was first sent, which is what makes the second attempt safe — the pool answers the
first one's identity either way. The cost is that an operation whose request did land, and whose
answer was lost with the process, is sent twice; the pool's answer to the second is the same as to
the first. **The acquire is the store's**: `leaseOperation` takes an operation up atomically, so two
processes reaching for the same pending one in the same instant get one answer between them.

**A drain reads the store back before reaching for what it hydrated.** What this client enqueued is
its own; what it read out of the store is whatever the store says now — gone, because another
process landed it, and dropped without being sent; leased by another, and left alone until the
lease lapses, at which point the client drains again on its own; or enqueued by another process
since, and taken up. This is what lets a client that is not the one the person typed into drain
their capture.

**What another process landed or saw refused is read back**. An entry this client did not land —
gone from the store when a drain reads it back, or gone when its lease is asked for — leaves the
outbox with an answer drawn only in the process that sent it, and its items are read from the pool.
One the store holds refused by another process, found either way, stays in the outbox marked
refused, and what it drew here is taken back: by its undo where this client enqueued it, as a
refusal here is, and otherwise by reading its items. Every item a drain's read of the store finds
departed or refused is asked together, in as few requests as the pool allows, a hundred ids to one
([http-v1.md](http-v1.md#items)), asked at once and read back only once every one has answered. The
answer is a [read-back](#how-the-cache-is-written), so an item with another operation still to send
keeps what is drawn until that operation settles: a trigger tag another tab sent takes the row it
filed off this tab's queue, rather than leaving it until the queue is next read. A read that fails
leaves the cache as it stands.

**An operation is held in state at once, and a drain waits for its write**. Two things read the
outbox in state: an enqueue, to find what it opposes, and a drain, to find what to send. Holding the
entry only once the store has it would hide it from an opposing enqueue arriving during the write,
and both would be written and sent. Handing it to a drain before the store has it would fail the
lease, which reads as *another process holds this* and drops from state what only this process has.
So the entry is held before it is written, and a drain that has taken it up waits for the write to
land before it asks the store for the lease; a drop waits the same way, so a cancelled operation's
late write cannot bring it back.

**An operation is the outbox's own copy from the moment it is enqueued**. It is copied before
anything is applied, so a caller that changes what it handed over changes nothing queued. What
cannot be copied, such as a shell's reactive proxy, is refused at the enqueue with the cache
untouched, rather than left to whichever store fails to hold it. A directory store would have
written a proxy out as JSON without complaint.

**An operation the store could not hold was never made**. Where the write of a fresh entry fails,
its effect on the cache is reversed — back to the answer it was drawn over again, where an answer
about its item landed during the write — it leaves the outbox, and the mutation throws, so the
caller still holds what it was making and decides what to do with it — a capture's draft is kept,
and the bytes it attached are the caller's to let go of. Nothing is sent: a drain that took it up
during the write finds no lease to take and drops it. One an opposing enqueue cancelled during the
write is not reversed a second time; the opposing one has already settled the cache. This rests on
the store's half: a `writeOperation` that rejects leaves what was held as it was.

**A store that cannot be read leaves a cold client, not a dead one, and says so.** Each collection
is read on its own, so a cache that fails does not also cost the outbox — the one thing whose loss
costs a person work. What could not be read comes up empty and is **reported** rather than
swallowed, through a seam the shell wires (`onError`); nothing is written over a collection that
failed to read, so the next successful start finds it intact. The same seam carries a cache write
that did not land, which is still dropped rather than allowed to stop the writes after it.

**A refusal with nothing to reverse is settled from the pool** ([ADR
24](../adr/0024-a-refusal-after-a-restart-is-settled-from-the-pool.md)). A reversal is a closure
made when the operation was applied, and an operation read back from the store has none. So where a
refusal cannot be rolled back the client re-reads the item, and the answer is a
[read-back](#how-the-cache-is-written) — an item the pool does not have is forgotten, which is what
a refused capture needs. A refused operation is not one still to send, so the answer replaces what
it drew unless another operation on the item is still waiting, whose own answer then settles it. The
re-read is safe because a refusal means the pool answered, so it is reachable exactly when it is
needed.

**Draining and reconciliation.** An operation is applied optimistically, then confirmed against the
pool's answer:

- On success the client replaces its optimistic state with what the pool returned, and draws what is
  still to send about the item over it again ([how the cache is
  written](#how-the-cache-is-written)). The pool is authoritative; the optimistic copy was a guess
  held only until the truth arrived. **A guess the pool answered differently is reversed first**: an
  `edit` is drawn as an amendment, and where the pool recorded a revision the amendment is undone
  before the revision takes its place — otherwise the original would keep content it never carried.
- On a **refusal** ([http-v1.md](http-v1.md#errors)) the client rolls the operation back and
  surfaces the refusal. **The roll-back reverses that operation's own change and nothing else**: a
  refused tag takes off its tag, a refused untag puts its tag back, a refused archive or unarchive
  puts back the archive state, and a refused edit puts back the words it replaced, each on the copy
  as it stands then. A second operation on the same item, drawn after the refused one and still to
  send, stays drawn: a later edit's words stay, and a row archived again since stays off the queue.
  Two refused edits leave the words the pool holds, not the first refused edit's. Core reports
  facts, not sentences; rendering the message is the client's. A body the daemon could not read,
  `malformed-envelope`, is said by the first field its `issues` name — `name is empty` — whatever
  the request was.
- Operations against one item drain **in order**, so a `tag` never overtakes the `capture` that
  created its item.

**Ordering opposing operations.** Most classification is commutative — adding two tags in either
order gives both tags — and needs no clock. Only opposing operations on one target (a `tag` and an
`untag` of the same tag, an `archive` and an `unarchive`) need one, and the pool resolves them
last-write-wins. **The order is client operation-time**: each operation is stamped with the
client's clock at the moment the person acted, and that stamp is the last-write-wins key; arrival
at the pool breaks only exact ties. Arrival-time as the key would make every offline decision lose
to any later-synced online one regardless of what the person intended, which defeats offline
triage. The cost is client clock skew, accepted because a pool is one person's, its clients their
own devices, and the clocks ordinarily agreed. *This pins [sync.md](sync.md)'s open question about
the last-write-wins clock; the wire that carries the stamp is that spec's to define.*

**A tag may be recalled**. `recall(item, tag)` takes back a `tag` of that item nothing has started
sending, reversing what it drew, as an opposing operation would; one already on its way is waited
for, so whatever the caller sends next reaches the pool behind it. A shell calls it before calling
off a route it put a trigger tag beside.

### Editing and the hand-over seal

A capture is the client's own until it reaches the pool, and immutable once it does
([core.md](core.md#editing)). The client draws the line exactly where core does:

- **Before hand-over the draft is the shell's**. The person edits it freely and may discard it, and
  nothing ever happened — but it is a **draft in the compose surface**, not a `capture` operation
  waiting in the outbox. The outbox has no such window: every mutation drains, so a capture is
  claimed and sent in the turn it is enqueued. Nor does being offline make one, since an attempt
  that failed at the socket cannot be told from a lost response — which is the very case the seal
  exists for. So the outbox never holds a capture that may still be rewritten, and the client offers
  no free edit of one.
- **Hand-over seals it.** The moment the operation is sent — the `POST`, not the `201` — the
  capture must be treated as accepted, even before the response arrives
  ([core.md](core.md#editing)). A capture is id-addressed and idempotent, so a dropped *response*
  may hide a capture the pool already holds; re-sending an edited body under the same id is
  refused `capture-id-conflict` ([http-v1.md](http-v1.md#errors)). Editing after hand-over is
  therefore unsafe, and the client does not offer it as a free edit.
- **After the seal, an edit is a domain edit.** The client sends an `edit` and lets the pool decide
  its shape: an in-place amendment while the item is unprocessed, a revision once it is routed or
  archived ([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)), a refusal
  `not-head` once it has been revised, which the edit belongs to instead ([ADR
  64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md)), and an
  amendment still where all that routed it is a reservation nothing has tried ([ADR
  53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md)). `archived`,
  `routing` and `revisedInto` ride on the item it holds, but another client may have routed that
  item since the last read, and whether a reservation has been tried is the delivery's state, which
  the item does not carry. So the client cannot predict the outcome, treats amend-versus-revise as
  the pool's call, and reconciles to whatever the ack recorded.
- **Two edits of one item are two operations**, drained in order, and the pool decides what each one
  is — the second may amend what the first amended; where the first made a revision, the second
  names an item that is no longer the head and is refused `not-head`. They are never
  coalesced: that would mint one identity for words written twice and lose whichever answer the pool
  gave the first, and a queue that drains slowly does not make that better.
- **An edit may carry tags that wait for it**. `edit` takes an optional `tags`, drawn on the item at
  once and sent only once the edit has landed, each as an ordinary `tag` operation, to the item the
  pool amended or to the revision it made instead: whichever now says the new words. The outbox
  sends one item's operations in order but moves past one that fails, so a trigger tag queued beside
  an edit could fire on the words it replaced. A refused edit takes its tags with it, never sent; a
  parked one keeps them waiting behind it. The optimistic view may show an amendment and settle into
  a revision; the client shows the reconciled result, not its guess.
- **An edit carries a source identity**, as a capture does, and the same one on every retry of that
  edit. This is what makes a retried edit idempotent: the pool matches a revision for replay exactly
  as it matches a capture, so a lost response costs a duplicate revision only if the client mints a
  fresh id for the resend. The **source is the channel the new words came in through** — the
  caller's, named per edit, the same vocabulary its captures use — rather than the source of the
  item being edited, which did not make this edit. Nothing about an edit needs a channel of its own:
  what distinguishes one source from another is the policy attached to it, and a rewrite through a
  given channel wants the policy that channel already has. That it was an edit is `revisionOf`,
  which says so without spending an identity on it. Its own id for the edit is minted with the
  operation and carried on it, and survives a reload with the operation, so a retry after a restart
  claims the identity the first attempt did and the pool answers one revision.
- **An edit may change what is attached**. The payload an edit carries names whatever assets it
  names, and the drain uploads any the pool has never seen before it sends the edit — which is what
  an edit of a picture captured offline already needed. Beside `saying`, `attached` names what an
  edit carries: an ordered list of assets, written into slots `000`, `001`, … afresh, so an item
  still carrying the shell's old `image` slot is renumbered by the edit that next touches it.

### Source identity

Every capture carries a **source** and the source's own id for it ([core.md](core.md#intake-and-sync)).
A client stamps the source as the **capture channel**, which may be finer than the shell: a phone
that captures typed text, a voice memo and a shared-in link stamps three different sources, not
one. Per-source policy is what makes this matter — a voice-memo source may auto-request
transcription while a typed note does not ([core.md](core.md#enrichment)) — and a source per shell
would collapse that distinction. The web capture page's hardcoded `web` is the coarse end of the
same rule.

A client that mints its own capture id supplies that value as `sourceItemId` too
([http-v1.md](http-v1.md#captures)); the two identities have one answer for a client that mints at
the moment of capture.

### An attachment made offline

**The client mints the asset id and holds the bytes**, so an envelope naming a picture is complete
before anything is sent. Attaching is a store write, not a request: it costs no round trip and
nothing about it needs the pool to be there ([ADR 22](../adr/0022-the-uploader-mints-the-asset-id.md)).

**A file larger than the pool takes is refused at attach**, in the pool's own words —
`asset-too-large`, with its `max` — and nothing is held. The client reads the limit from `GET
/v1/assets/limits` once the session is known to be signed in, or known to need no signing in: a
`401` from anywhere reads as a session that lapsed, so the limit is never asked of a pool that would
answer one. It is forgotten when the session ends and when the pool identity changes, and read again
after; an answer to a question asked before it was forgotten is not kept. It is held in memory, so a
client that has not reached the pool since it started attaches anything, and the drain's `413` stays
the backstop. `refuses(file)` answers the same refusal without attaching, for a shell that holds a
file before the capture that attaches it, and `detach(asset)` lets go of bytes attached for a
capture that was then never made — bytes an operation still names are left to it.

**The drain sends the pair**: the bytes under the id the envelope already names, then the envelope.
The `edit` handler does the same, a revision being an ordinary capture whose payload may name an
asset the pool has never seen. Both requests are idempotent under ids minted before either was
sent, so **a failure between them retries the pair** — the upload the pool already holds answers
with the asset it holds rather than making a second one, and one capture lands.

**An asset resolves to the store's own bytes while it holds them, and through the transport
otherwise.** One rule, and the shell asks the question it always asked: what an item's attachments
are. `attachments(item)` answers it in slot order, each with what the pool says it is — filename,
media type, size — or, for bytes the pool has not answered for yet, what the store holds of the file
it was attached from. The URL is the store's answer rather than the client's, for the same reason `assetUrl` is the
transport's — a browser adapter mints an object URL and owns revoking it.

**The bytes are released when the operation that named them leaves the outbox** — landing, or being
dismissed after a refusal — **and nothing still queued names them too**. A capture and an edit of it
hold the same asset, and whichever lands first would otherwise strand the other; an `edit` that
names bytes no capture ever did releases them itself, since nothing else will.

**A local failure is not a refusal, and an unreadable one is not a retry.** A store that could not
answer for an asset is a hiccup the next drain may not have, so the operation stays where it is; but
bytes the store hands over and cannot produce will not read on the tenth attempt either, and that
refuses the operation and waits for a person. The bytes are therefore **read rather than streamed**
into the upload, which is what tells the two apart at all — a body that fails mid-stream is
indistinguishable from a socket that closed.

**The bytes are copied when they are attached** rather than referenced. A file a picker hands over
is a pointer at something on disk, and a capture that has not drained may outlive it by days; a file
that has moved fails at the moment it is attached, in front of the person who knows what happened,
rather than at a drain that is nobody's business to watch.

**Attaching without capturing leaves bytes nothing will claim.** A shell that attaches and then
loses interest is holding bytes with no operation behind them, until `detach` lets go of them or a
start past the grace window reclaims them ([below](#the-ports--the-seam-for-offline)), so a draft
that kept attached bytes across a restart could lose them. The compose row therefore attaches and
captures in the same gesture. The web shell's capture box keeps a draft of its words, its tags and
the values given for what a template asks, and holds its files in memory, unattached, until the
button: they survive the box being drawn again and not the page, except a shared file, which the
service worker's cache keeps until the draft lets go of it. The Raycast form keeps a draft too,
across launches — its words and its tags, without its attachments, since a path may be gone by
then.

**Closing a client does not revoke the URLs it minted.** They go when the bytes do, and a page that
goes away takes its own with it — so the leak is bounded by one session. A shell that builds a
second client over one store leaks the first one's set; that is worth knowing before a shell starts
doing it often.

**Two clients over one store is a supported arrangement** ([ADR
48](../adr/0048-an-operation-is-leased-for-sending.md)). Each drains what it finds, an operation is
sent once between them because sending it is a lease the store hands to one asker, and one that a
process died holding is taken up by the next once the lease lapses. What one enqueues, the other
sends if it gets there first; what one lands, the other drops. Neither sees the other's cache writes
until it next starts.

### The ports — the seam for offline

The client is written against two ports the shell supplies, so that reaching the outside world is
the platform's business and the state logic over it is shared. This is core's ports-and-adapters
discipline ([ADR 8](../adr/0008-adapters-are-in-process-and-wired-by-the-host.md)) one layer up.

- **`Transport`** — how the client reaches `/v1`. A same-origin `fetch` in the web SPA; whatever a
  native shell binds. The client speaks the HTTP surface through it and knows nothing of the
  origin and the proxy; a credential is the transport's, an access token sent as a bearer header. **Including where an asset's bytes
  are**: an `<img>` fetches for itself and carries no header the transport would add, so the URL is
  the port's answer rather than one the client concatenates. A shell that is not a browser on the
  pool's origin — a native build, or a browser pointed at an authenticated remote daemon — answers it
  differently, and that is the whole reason it sits here.
- **`ClientStore`** — where the outbox and the cache live. A web shell backs it with the browser's
  own storage; a native shell with a file or a database. The client reads and writes through it and
  never names a storage engine.

A third, optional, is not a port so much as a drain: **`onError`**, where a failure with no caller
waiting on it goes — a collection that could not be read, a cache write that did not land. Unwired,
these are swallowed; what a shell does with one is the shell's.

**The store answers for every collection the client holds**, one typed method per concern rather
than one opaque blob: the outbox an operation at a time — and **leased** an operation at a time,
atomically, since that is the one write two processes may race on — the cached items in batches, the
tags in use and the destinations each replaced whole as the pool answers them, the **pool identity**
the cache describes, and an asset's blob. **The local URL for a blob is the store's answer, not the
client's** — the same reason `assetUrl` sits on the transport. A browser adapter mints an object URL
and owns revoking it; a shell that is not a browser answers differently. Every method is
asynchronous even where an in-memory adapter answers instantly, so a durable one is a drop-in.

**It also says which blobs it holds, and when it wrote them**: `blobs()`, for the one reader that
reasons about bytes nothing names. The write time is the store's own and never the file's, whose
mtime belongs to whatever was picked; a blob an older release wrote, with no time recorded, answers
one in the distant past, which is the safe reading for it.

**The store follows the cache, written as the cache changes**, rather than something each
path that touches an item remembers to write. Those writes are ordered, and one that fails does not
stop the ones after it — what it was following is a cache, and losing it costs a re-read, though it
is reported rather than dropped in silence. **The outbox is not followed**: it is written by the
operation that changes it and waited on, because it is the person's un-landed work rather than a
copy of something the pool holds.

**The web shell wires the browser's own storage** and the client reads it back on start, the bytes
of an attachment included: held in the store for a capture that has not drained, and resolved in
place of a URL ([an attachment made offline](#an-attachment-made-offline)).

**A client lets go of the bytes nothing names, once per start**. After hydration it walks what the
store holds, drops every blob its outbox names and every one written inside a grace window, and
removes the rest — reported through `onError` rather than thrown, and never delaying what a caller
is waiting on. A client holds bytes for exactly as long as an operation names them, so anything else
in there is what a bug or a crash left and nothing will ever claim it; the grace window is there
because the bytes are written before the operation that names them, and two shells can share one
store. Nothing walks periodically: a start is often enough for debris that should not recur.

**A shell outside a browser wires a directory** (`@notemap/client/filesystem`). The adapter takes
the directory and names no platform: where it is, is the shell's question. Each read cache and the
pool identity is one file, written to a unique temporary name, flushed, and renamed over the old
one, with the directory synced after, so a reader or a crash sees the previous list or the next and
never half of either. **The outbox is one file per
operation**, named for its id — written by rename, removed by unlink, read by listing the directory
— which is what lets two processes enqueue into one directory without either losing a write. A write
lets the operation's lease go before the rename rather than after, so the rename is the one step
that changes the operation: a write that fails leaves it as it was, and a `sending` one whose lease
went with it is taken up again once that lapses. The temporary file a failed write leaves is
removed. A lease is an empty file made beside the operation, exclusively, so two askers get one
answer between them; one a process died holding before it wrote `sending` through is told from one
made a moment ago only by age, and is taken over once a lease length has passed. A blob is its bytes
beside a record of the filename and the media type, written bytes first so the record is what says a
blob is there; `blobUrl` answers a `file://` URL, which nothing has to revoke. The directory is made
on the first write, not when the store is built.

**A file a person can edit is a file that can be malformed**, and the adapter defends what it can.
An operation file that does not parse is reported through `onError`, **set aside** under an
`.unreadable` name — kept, so nothing the person typed is thrown away, but read no more, so it is
not reported again on every start — and the rest of the outbox is read as normal. A collection file
that does not parse is reported and answers empty, which is the answer never having been written
gives and lands the client in the cold start it already knows how to be in; the next list the pool
answers is written over it. Bytes with no record beside them are not a blob.

**The cache's shape**, so the port serves the working set rather than an arbitrary blob: the
**queue is the offline working set**, cached as the local source of truth a person triages against;
a **window of the feed** accompanies it; and **asset blobs are cached lazily**, only for items in
the queue window, because a voice memo cannot be processed offline without its audio
([sync.md](sync.md)); that part is not built, and the store holds only bytes this client attached.
What is kept and what is dropped is
[what the cache keeps](#what-the-cache-keeps). Bytes a capture of this client's own has not landed
yet are not that: they are the person's un-landed work, like the outbox, and go when it lands.

### Surfaces drawn from the cache

A page is a **position** the pool handed back, and a client that has not read the pool has none. So
a surface holding no rows the pool gave it is **drawn from the cache** instead of being empty:

- **The queue is what the client can see is unprocessed** — no routing records, not archived,
  nothing revised from it — which is the rule the pool's own queue keeps, asked of the rows the
  client holds. **The feed is everything it holds.** Both rank by capture
  time, in whichever order the surface is being read, the feed by processed at where it is read
  by that, and a **filtered** one holds only what meets its filter.
- **A page of it, until the pool answers or fails to**. The cache keeps hundreds of items, and a
  shell drawing all of them on start would spend seconds of work on a phone on rows the first page
  then replaces. Once a read has failed the whole of it is drawn, being all there is to read, **and
  so it is once the pool is found out of reach**: a read a network swallowed fails only at the
  request timeout, long after the probe has said the pool is not answering.
- **A cache-drawn surface is marked as one.** A shell that drew it as the pool's reading would tell
  a person that three rows means they are nearly done, so the state carries the claim and what a
  shell draws from it is [shell.md](shell.md)'s.
- **Turning a surface around does not make it the client's own.** A turn throws away the position
  and the rows, and reads the new order from the start — but the surface keeps its claim on the
  pool's answer while that read is in flight, so an ordinary reorder shows an empty loading list
  rather than flashing the whole cache and snapping back. It gives the claim up only if the read
  **fails**, which is the honest reading of a surface that now holds nothing the pool gave it: it
  falls back to the cache, in the order it was turned to, and reports the failure beside it.
- **The first page the pool answers replaces it.** A cache-drawn surface holds no position, and
  stitching one onto a page the pool positioned would be two orders in one list. It is a replacement
  rather than an extension, and thereafter the surface is the pool's page like any other.
- **A read that fails leaves the surface on the cache** and reports the failure beside it. The
  surface is still the client's own, because nothing replaced it.
- **A failure says which kind it is**: the pool refused the read, or the pool did not answer it —
  the same line `Unreachable` and `Refused` already draw for a mutation ([the outbox](#the-outbox)).
  They have different lifetimes. A refusal is the pool having decided, and it stands until something
  asks again; not being answered is over the moment the pool answers, which is why the surface stops
  reporting it on its own (below). A shell that drew them the same would leave one of them on screen
  after it stopped being true.
- Nothing places an item into a cache-drawn surface. Placement by rank is for a page with a window
  ([the queue](#the-queue)); a cache-drawn surface reads the cache itself, so an arrival is in it
  by being cached at all.

### How the cache is written

Two things write the pool's answer into the cache, and they follow different rules.

- **An operation's own answer is settled.** The pool replied to something this client sent, so the
  answer replaces the optimistic copy and the item goes onto every page it belongs on and off every
  page it does not ([draining and reconciliation](#the-outbox)). **Every operation about the item
  still to send is then drawn over the answer again**, in the order they were made, each as it was
  drawn when made: the answer predates them, and an edit queued behind a tag keeps its words when
  the tag lands. The same holds for a routing answer that hands back items, such as a cancel of
  many. A refusal of one drawn again still takes back only its own change, and takes the answer it
  was drawn over as what to go back to, not the copy it was first drawn on: an archive refused after
  the item was archived elsewhere leaves it archived as the pool said. A batch is drawn again only
  over the items that landed, the rest keeping what they had. What is still to send includes what
  another process over the same store enqueued and this one read back, which this process never drew
  itself and holds no undo for: a landing here is where it is first drawn. When it leaves this
  outbox, or the store says the other process saw it refused, the items it is about are read back
  ([the outbox](#the-outbox)), which corrects the copy once nothing else about them is still to
  send. One refused stays in the outbox, marked refused, and is not drawn again.
- **What a read answers is a read-back** ([CONTEXT.md](../../CONTEXT.md)). The pool answered a
  question this client asked, and the answer may predate something the read did not see. It
  replaces the held copy only where nothing like that is waiting: not for an item with an
  operation still to send, whose own answer settles it, and not where the held copy is newer than
  the answer. Newer is the pool's `modifiedAt`, so only the pool's stamps are compared: the copy a
  capture draws for itself is never newer than any answer, since it was never the pool's and the
  device's clock may run ahead of the pool's: it carries the epoch, `1970-01-01T00:00:00.000Z`, as
  its `modifiedAt` until the pool's copy replaces it, and `capture` answers it so. An answer that stands is settled onto the pages, as an operation's is. An item the
  pool holds nothing for is forgotten, unless an operation still to send is about it.

Every read of items is a read-back, whatever asked it: a surface's page, `item`, the watcher's
reads, the re-read after a refusal or a recall, and the re-read after a routing decision is
cancelled, withdrawn or reinstated. `hold` alone reads only what the cache does not already hold,
and so has nothing to replace.

### What the cache keeps

The cache is a copy and never an authority, so what it holds is bounded by usefulness rather than
by anything owed to a person:

- **The working set stays, whatever its size.** Everything the client can see is unprocessed is
  what a person triages against with the pool out of reach, and capping it would cap the offline
  queue.
- **Feed history is capped**, oldest touched first out. It is the part that only ever answers a
  scroll backwards, and re-reading it costs one request.
- **An item an undrained operation is about is never evicted**, and neither is one a surface is
  currently drawing. The first is work that has not landed; the second would vanish under the
  reader.
- **So the cap bounds history the client is not drawing, and not the cache as a whole.** A page
  accumulates ids as it is walked and nothing trims it, so a person who pages a long way holds
  every row they paged — which is what the exemption above says, stated as the bound it actually
  is. The two ends coincide: the feed is read newest-first, and the rows deepest in a long scroll
  are the least recently touched, which is exactly what eviction would take. Bounding a surface
  that is being drawn is a real question and an unanswered one ([todo](../todo.md)); what is
  settled here is that the answer is not "evict it under the reader".
- The store follows the cache, so an eviction reaches it. Including one made while reading the
  store back, which is what stops it growing a session at a time.
- **A cached item carries what it answers**, so an item with attachments costs its resolved `assets`
  as well — a filename, a media type, a blob name and a size per attachment. Bytes are not in it;
  this is what the pool said the attachments are, which is what lets an offline surface tell a
  picture from a recording without reaching for either.

Nothing warms the cache. It fills from what surfaces actually read, so an offline working set is as
large as the person's reading made it.

**A preview and a delivery's output are not in it.** The first is indicative and belongs to the
moment it was asked in; the second is bytes a person went looking for, which nothing offline can
use. A record's `note` and media type *are* cached, being fields of a record the client already
holds — what is not cached is the content behind them.

**Nor is a template's resolution or its report.** Both are about a moment: what a pattern expands
to is core's to say, and whether a vault still has the folder is the vault's. The templates
themselves are held whole, as the destinations are, and are not capped — a person configures a
handful.

### Reachability, and a pool that is not the one we cached

**Reachability is the client's, not the transport's.** Every request the client makes is evidence —
the pool answering is the only proof of reach there is — and a **probe of `GET /v1/health`** sits
behind them. A 5xx is not evidence of reach, because the client reads one as the pool failing to
decide rather than as an answer ([http-v1.md](http-v1.md#errors)).

**The probe runs in both states, ten seconds apart.** Out of reach it doubles from a second, capped
at ten: a pool that comes back is drained by the probe that finds it, and a longer cap would hold
work that could have been sent. In reach it ticks at ten seconds, because the argument that a client
whose requests are answered has better evidence than a poll is an argument about a client being
*used* — a shell left open and read is asking nothing, so nothing notices the daemon go away, and
the mark stays wrong until someone acts on it. Every answered request pushes the probe out by its
interval, so the used client still sends none: the probe fires only when nothing else has spoken for
ten seconds.

**The mark says when it was last answered, not only whether**. Every answered request settles it, so
the time is one a client being used carries without ever having sent a probe; a duration is carried
only where the probe was what asked, because nothing else measures its own round trip. Before
anything has answered the mark carries no time at all — the client starts optimistic, and optimism
is not evidence. A surface reading only *whether* the pool answers must not be redrawn by a stamp
that moved, which is the shell's to arrange and not the client's. **A mark with no time is not known
yet**, and a shell says so by saying nothing about reach.

**The probe waits three seconds, not the request timeout.** A network that swallows a request rather
than refusing it — a VPN on a phone in flight mode — leaves the client optimistic for as long as a
request may take, and the probe at start is what finds out. Three seconds is long for `GET
/v1/health` and short for a person looking at a shell that says nothing; a probe that runs out reads
as out of reach like any other, and the next answer from anything puts it back. **Not on a steady
tick while the pool answers**, which waits the request timeout: there a slow network would read as
one that went away and came back every ten seconds, each return a drain and a read of every cached
surface. On start, on being looked at again — a phone reopens a shell it kept rather than starting
one — and while the pool is out of reach, the probe waits three seconds.

**The probe pauses while nobody is watching.** A client is told whether anyone is looking at what it
draws ([CONTEXT.md](../../CONTEXT.md)); unwatched it asks nothing, and it asks once when it is
watched again rather than waiting out the interval. So the cost is one request every ten seconds per
shell being read, not per shell left open. The signal is the shell's to give — a web shell has the
page's visibility, a native one has its own — and the cadence stays in the client.

**A pool that comes back drains the outbox**, with no mutation to prod it and nothing for a shell to
remember. Reachability is exposed for a shell to draw; the browser's `online` event is a weaker
signal — a network exists says nothing about the daemon — and a shell may still use it as a second
no, or as a hint to drain sooner than the backoff would.

**A return that arrives inside a drain rides it**. A drain's own requests are evidence like any
other, so an operation that sends two of them and fails on the second reports the pool as back and
then gone again — and starting a drain for that would send the pair again at once, and go on doing
so for as long as the pool half-answers. So a return found by a drain does not start another: it
waits for the one already running and **reads the surfaces after it**, which is the half nothing
else would do. A drain often notices the pool is back before the probe's next tick would, and
nothing else is coming to read the surfaces on its behalf.

**And then reads the surfaces again**, after the drain rather than beside it, so the page the pool
answers already holds what was waiting to be sent. Which surfaces, and how far, is not the same
question for all of them:

- One **drawn from the cache** is read again from the start. It holds no position to continue from,
  and the pool's first page replaces what was drawn
  ([surfaces drawn from the cache](#surfaces-drawn-from-the-cache)).
- One that **walked real pages** keeps them, and loses only a failure the pool never made. Throwing
  away a long scroll to answer a reconnect costs the reader more than it is worth, and the next page
  is theirs to ask for.
- One **nobody has read** stays cold. Coming back into reach is not a reason to read something for
  the first time; the client warms nothing ([what the cache keeps](#what-the-cache-keeps)).

Without this a shell has no reconnect path of its own: a page walks forward from the position it
holds, so nothing it can call would clear a failure or replace rows it never got. Which surface is
in front of a person is the shell's business and the client cannot see it, so "was it ever asked
for" stands in for it.

**The client caches the pool identity and checks it.** The same probe answers which pool this is
([mirror.md](mirror.md)). An identity that does not match what the store holds means the pool was
rebuilt, or the shell is pointed somewhere else; either way what the cache holds describes somewhere
that no longer exists. **Detection happens when the probe runs** — on start, and on coming back
from being out of reach — because the probe is the only thing that reads `/v1/health`. In practice
that covers it, a rebuild being something that takes the daemon away; a daemon replaced fast enough
to answer every request the client made would go unnoticed for the session. The cached items and the
surfaces drawn from them are dropped, the **outbox is kept** — it is the person's un-landed work and replays idempotently into whichever pool receives
it — and the change is reported through `onError`
([ADR 23](../adr/0023-a-changed-pool-identity-drops-the-cache-and-keeps-the-outbox.md)). What a
client should *resync* after that is [sync.md](sync.md)'s and needs a wire that does not exist.

### Reactivity

The client **owns its state** — the optimistic cache, the outbox and their derived surfaces — and
exposes it as minimal observables: a `subscribe(fn)` contract the shell reads, plus imperative
methods that enqueue outbox operations. A Svelte shell consumes the observable directly; another
framework adapts it. The client depends on no reactivity library and no framework, so the state
that is hard to get right — optimistic application, draining, reconciliation — lives in the shared
package rather than being rebuilt in each shell. A shell that held the reactive state would drag
that logic out of the one place it is meant to live.

---

## Constraints

- **The client holds no domain logic core does not.** It projects surfaces, applies mutations and
  reconciles; it invents no rules, and where a decision is core's it defers to core's answer rather
  than predicting it past the optimistic moment.
- **Same-origin, no credential.** A client reaches the daemon on its own origin and the daemon
  sends no CORS headers ([security.md](security.md)); this is load-bearing, not incidental. The web
  SPA is served by the daemon in production and proxies `/v1` to it in development
  ([http-v1.md](http-v1.md#transport)), so both are same-origin. A shell that cannot be — a native
  build, or a browser build talking to a remote daemon — is outside what `/v1` defends and reopens
  authentication ([security.md](security.md)).
- **One mutation path.** Online and offline are the same path with a different drain speed. A
  feature that exists only online, or only offline, is a smell.
- **The shared client is framework-agnostic.** It imports no UI framework; the shell adapts. A
  reactivity library is allowed where it is tied to no framework — the seam is RxJS, whose
  observables Svelte reads with `$` and any other framework adapts in a few lines. What is *not*
  allowed is a surface a shell can end: the subject stays private, and what leaves is an
  `Observable`, which has no `error` or `complete` to call. An ended surface never emits again, and
  a refusal is a value the client records, never a stream failure.
- **Every mutation carries a client operation-time.** The outbox stamps it whether or not the pool
  needs it yet, so the last-write-wins key exists before the sync slice that consumes it.

---

## Prior decisions

- **The sync protocol is out of scope** (2026-08-17): this spec settles the client contract and the
  ports and outbox it is written against, offline persistence and replay included, but does not
  specify the sync protocol — its wire does not exist in `/v1` yet, and specifying a contract
  against an undrawn wire is what [sync.md](sync.md) already declines to do.
- **The queue is a scrollable list, not a walked cursor** (2026-08-17): the person scrolls a list
  of everything unprocessed and picks what to process; the interface nudges oldest-first. There is
  no skip operation and no client-held processing position — only a local, per-device scroll mark.
- **The outbox carries triage, never delivery** (2026-08-17,
  [ADR 3](../adr/0003-clients-hold-an-outbox-pools-do-not-replicate.md),
  [ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)): capture, edit,
  classification and archive replay from the outbox; routing does not, so offline is triage without
  delivery, and the interface disables what it cannot queue rather than promising it.
- **Outbox-first and optimistic** (2026-08-17): every mutation is an outbox operation applied at
  once and reconciled with the pool, so there is one mutation path and offline adds persistence
  rather than a parallel one.
- **Free edits end at hand-over, not ack** (2026-08-17, [core.md](core.md#editing)): a capture is
  edited in place only before it is handed over; the `POST` seals it, because a dropped response can
  hide a capture the pool already holds and re-sending an edited body is refused. The pre-hand-over
  draft lives in the shell rather than in the outbox, because an eager drain leaves no window there
  and a failed attempt is indistinguishable from a lost response.
- **Last-write-wins is ordered by client operation-time** (2026-08-17): the stamp the person's
  device made when they acted is the key, so an offline decision is not clobbered merely for syncing
  late. Pins [sync.md](sync.md)'s open question.
- **Source is the capture channel** (2026-08-17, [core.md](core.md#enrichment)): finer than the
  shell, so per-source auto-request policy stays meaningful.
- **Hydration gates everything, and re-applies nothing** (2026-08-25): the store is read back
  before any path may touch what was read, and the operations in it are not replayed against the
  cache, which was persisted holding their effects. Gating reads as well as mutations costs a tick
  on a cold start and removes the whole class of question about what a half-read cache answers.
- **`sending` is a lease** (2026-09-17, [ADR
  48](../adr/0048-an-operation-is-leased-for-sending.md)): it survives the process that took it
  until it lapses, and is then taken up again. Idempotence under a client-minted id is what pays for
  the double send.
- **A failed read is reported, not swallowed** (2026-08-25): per collection, so a cache that cannot
  be read does not cost the outbox, and through a seam rather than a `console` the package chose on
  a shell's behalf.
- **A refusal with nothing to reverse is settled from the pool** (2026-08-25,
  [ADR 24](../adr/0024-a-refusal-after-a-restart-is-settled-from-the-pool.md)): re-read the item
  rather than persisting a before-snapshot per operation or declaring an inverse per kind. One rule
  for every kind, nothing extra persisted, and the cache converges on the authority rather than on
  a client's memory of it.
- **A surface the pool has not answered for is the cache, not an empty list** (2026-08-26): the
  alternative was to keep the surfaces empty until a read lands, which is what made a durable store
  invisible to the person holding it. The cost is that a surface changes shape when the first page
  arrives. The chrome's offline mark carries that, and what the surface holds is not by itself a
  thing worth saying out loud ([shell.md](shell.md)).
- **Reachability is the client's, not the transport's** (2026-08-26): every request already passes
  through the client's own api layer, which is the only place that distinguishes a pool that said no
  from one that said nothing, and the probe is a `/v1` route the client has typed. One
  implementation and one backoff, rather than one per adapter. A native platform signal would answer
  **without a round trip**, where the probe costs six requests a minute while a shell is being read;
  that is the condition to revisit under. The cost is paid to a daemon on the same machine or the
  same network, and it buys a mark that is right without being asked.
- **The cache is capped and the working set is not** (2026-08-26): a browser may evict the database
  under storage pressure anyway, so the cache is treated as a cache. What is capped is history,
  because it is the part a re-read replaces for free.
- **A changed pool identity drops the cache and keeps the outbox** (2026-08-26,
  [ADR 23](../adr/0023-a-changed-pool-identity-drops-the-cache-and-keeps-the-outbox.md)): a rebuilt
  pool has lost its tombstones, so a cached copy of something purged before it could never be
  contradicted. The outbox is the one thing whose loss would cost work and the one thing that
  replays safely regardless.
- **The client owns state and exposes observables** (2026-08-17): the hard state logic lives in the
  shared package behind a `subscribe(fn)` seam, not in each shell.

---

## Open questions

- [ ] 2026-08-17 — Whether the shared client is one package or splits — a headless core and a
      Svelte-binding layer — once a second shell (Tauri) actually exists. Not decided while there is
      one shell; the seam is designed so the split is cheap if wanted.
- [ ] 2026-08-17 — Whether a shell should surface the outbox to the person — pending, draining,
      refused — as a visible list, or keep it invisible until something fails. The offline slice,
      where a drain can be long, is what forces the question.
- [ ] 2026-08-17 — **What a non-browser shell puts behind `Transport.assetUrl`.** The port asks the
      shell where an asset's bytes are, which is the seam; what a native shell answers with — a custom
      protocol, an object URL and the lifetime that implies, a local cache path — is for the shell that
      first needs one. The web answer is a URL on the pool's own origin.

---

## Acceptance criteria

- A mutation is reflected in the interface before the pool answers, and settles to the pool's
  result once it does; a refusal rolls it back and is shown.
- The queue renders as one oldest-first scrollable list; scrolling past an item enqueues nothing
  and changes nothing, and a processed item leaves the list.
- Reloading a shell restores roughly where the person had scrolled, and that mark is never sent to
  the pool or shared with another device.
- Capturing while the pool is unreachable leaves the item in the outbox, applied to the local view;
  it reaches the pool on reconnect, exactly once, under the id it was given.
- A draft can be edited and discarded before it is captured; once it is, the same edit is offered
  only as a domain edit and the interface never re-sends a changed body under the original id.
- A tag added to an item appears before the pool answers and leaves the item where it was in the
  queue; a tag and its own untag still resolve by client operation-time.
- An edit of an item that turns out to have been processed since is shown as a revision, matching
  what the pool recorded, not as the in-place amendment the client optimistically drew.
- An amended item stays where it was drawn in the queue, and an edit retried after a lost response
  leaves one revision rather than two, across a reload as within a session.
- Archiving is available with the pool unreachable; routing and marking-processed-by-hand are not,
  and the interface says why rather than queuing them.
- A tag added on one device and the same tag removed on another resolve to whichever the person did
  later by their own clock, not to whichever synced last.
- A tag field completes from what the pool carries, offers a tag used a moment earlier without a
  reload, goes on completing from the last list it read once the pool becomes unreachable, and still
  accepts a tag that is on no list at all. A client opened cold with no pool completes from nothing,
  which is the unread store rather than this.
- Eight tags drained together read the tags in use once.
- A client opened cold against an unreachable pool offers every routing template it last read, and
  can draw none of their expanded places — the resolution is asked, and asking fails.
- Editing a template with the pool unreachable is refused rather than queued, as editing a
  destination is.
- A trigger tag added with the daemon down applies its template when the outbox drains, and one
  whose template has gone stale comes back as a refused operation the person is shown.
- The copy held once that drain settles is not work: it carries the pending record, and a queue
  drawn from the cache after a restart does not hold it.
- A capture carrying a trigger tag settles the same way: once it drains, the copy held carries the
  pending record and the queue does not hold it.
- Tags an edit carries are drawn at once and sent after the edit lands: to the item where it was
  amended, to the revision where one was made. A refused edit takes them away unsent; one that
  could not reach the pool keeps them waiting until it does.
- A watched client takes a row off the queue when the log says a template fired, and reads again a
  held item the log says was routed, cancelled or abandoned — except one with an operation still to
  send.
- Removing a trigger tag whose routing still stands comes back refused in the same way, saying that
  cancelling the routing is what takes the tag back.
- An item routed from a surface says where it went on that surface's own row, without a further
  read.
- A typed note, a voice memo and a shared link captured from one shell carry three different
  sources.
- A picture captured with the daemon down is drawn from the bytes the client holds, survives the
  client being built again over the same store, and lands as one asset and one item — including
  when the capture failed after the upload and went again.
- A client opened with the daemon down draws the queue and the feed from what it holds, marked as
  what it holds, and the first page the pool answers replaces that rather than being appended to it.
- A routed, an archived and a revised-from item are all absent from a cache-drawn queue and all
  present in a cache-drawn feed.
- An outbox filled with the daemon down drains when the daemon comes back, with nothing done to
  prod it, and the client does not poll while the daemon is answering.
- A daemon answering a different pool identity from the one the store holds leaves the client with
  no cached items, the outbox intact, and something reported.
- Cached history past the cap is evicted oldest-touched-first, and an item that is
  unprocessed or has an undrained operation is not evicted whatever the cap says, nor one a filtered
  page holds.
- A surface arrived at through a filter asks the pool for every tag in it and draws only what
  carries them all; arriving through none draws the whole page as it stood, without reading the
  feed again.
- Taking a filter's tag off a row — here, or on another device as the log reports it — takes the
  row off the filtered page and leaves it on the whole one; tagging an item the client holds into
  the filter places it there.
- With the pool out of reach, a filtered surface is drawn from what the client holds, and says
  so.
- A feed filtered by `routed`, by a destination or by a source is drawn offline from the copies
  held, the destination read from the routing summary.
- A feed read by processed at keeps its page apart from the feed read by capture time; routing a
  row this client holds moves it to the head of the one read newest first by processed at and
  leaves the other where it was. Editing a row moves it on neither.
- An unarchive on a feed read by processed at leaves the row where it was until the pool's item
  arrives, and then places it where that item's `processedAt` sorts.
- The shared client builds and runs with no UI framework imported, and a shell observes its state
  through the subscribe contract alone.
