# Spec: The web shell

**Status**: Implemented
**Last updated**: 2026-12-30

---

## Outcome

A person opens notemap on a phone or at a desk, captures a thought in one gesture, watches it land,
and works the queue down to nothing. The interface is legible about which of two conditions it is
in — the pool within reach or out of it — and never dresses the ordinary one as a failure.

This spec is the shell's half of what [client.md](client.md) deliberately leaves out: "component
trees, styling, layout and the choice of UI framework are the shell's." It names the surfaces'
shape, the vocabulary the components are written against, and the token roles the visual direction
fills in. The values behind the roles are in `apps/ui/src/styles/tokens.css`.

---

## Scope

### In scope

- The surfaces: **the queue**, whose head is capture; **the feed**; **the log**; **settings**, a
  menu of sections, each a page; **an item** at `/items/{id}`, and **one of its routing records**
  at `/items/{id}/records/{recordId}`; and **the route page**, `/items/{id}/process`, where an item
  is routed beside its whole content, with **the quick route**, a sheet or a wide window's box, in
  front of it. Capture also has a page of
its own, `/capture`, which a phone's + opens and a share arrives at. Signed out, **sign-in** is
drawn in place of every page.
- **The row**: one design serving the queue and the feed.
- **The chrome**: the header, navigation (the drawer on a phone, the menu when wide), **the status
  line** at the foot of the lists, the notices, and the one popup.
- **The pieces** every surface is built from — docked bars, sheets, dialogs, bands, segmented rows,
  boxes — each in its phone form and, where it has one, its wide form.
- The **token roles** — colour, type, spacing, named by role — that every component is written
  against, and the rule that no component names a colour directly.
- Rendering a note as CommonMark, and drawing a payload type this shell does not know.
- Installing the shell on a phone, and opening it without the daemon.

### Out of scope

- **Enrichment.** Suggestions and artifacts are not on the wire — `Item` carries no enrichment
  field and the client has no operation for deciding a suggestion — so there is nothing to draw, no
  slot is guessed at, and settings holds nothing about it.
- **An archive surface.** Discarded items are read on the feed, filtered by the state `discarded`
  ([A filter by state, destination and source](shell/row.md#a-filter-by-state-destination-and-source));
  no surface of their own lists them, and the shell does not read `/v1/archived`.
- **`/docs`.** The playground is a vendored Swagger UI, and restyling somebody else's application
  is not this design's job ([the log](shell/log.md#the-log)).

---

## Behavior

The surfaces each have a spec of their own, under [`shell/`](shell/):
[capture](shell/capture.md), [the row and the item](shell/row.md),
[routing an item](shell/routing.md), [actions and batch](shell/actions.md),
[tagging](shell/tagging.md), [settings](shell/settings.md) and [the log](shell/log.md). This one holds
what every surface shares.

### The shape of the shell

([ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md),
[ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md).)

**One build, drawn for a phone first.** The queue, the feed and the log are lists under a
**header**. A page that acts — the item, capture, a route, settings — docks its actions in a bar at
its foot. Filters, the notices, the quick route and questions open as **sheets** from the foot.
An item opens full screen. Below 900px every width draws this.

**The header** is the title in the display face and, on a list, icons for **search**, **filter**
(with how many things it holds) and **notices** (with a red count of what went wrong). Each icon
stands for the surface's own command — `/`, `f`, `n` — so a key and a press do one thing, and the
counts come from the same rows as everywhere else. **A page that is not a list draws its own
head**: a way out in place of the menu — back, or close where it leaves something under way, also
`esc` — its title, what it is about on a line under the header, and at the right where it stands,
as a route's step. When wide what it is about sits in the header's bar beside the title, and the
levels above it lead the title as links. Rows selected for a batch take a list's head
([Marking rows for a batch](shell/actions.md#marking-rows-for-a-batch)).

**Navigation is the drawer** on a phone, opened from the header's menu icon and coming in from the
left over a veil: `notemap` and a ×, then `queue`, `feed`, `log` and `settings`, each an icon and a
word, the current one tinted, the queue with how much it holds. **Under the surfaces, two squares**
in the box grey: today's date (the month, and the day in a large figure) and how much was captured
today, counted by the pool from this device's midnight, and a dash until the pool has answered for
the day. Under them, how much has waited to send a second or more, with the dot, as the status line
counts it; and at its foot whether the pool answers — `online` with a green dot, or `offline 12:31`
in ink, the whole of it said on hover — and who this is. Until the pool has answered or failed to,
the foot says neither.

**A move to another surface still under way after 250ms draws a line along the top**, a third of
the width running across it, the wait the asking mark keeps, so a quick move shows nothing; the
drawer closing first is then not a move that did nothing. **Every surface's code is fetched once
the first is drawn and the page is idle**, so a move waits on drawing and not on the network. The
line also runs while a list is drawing rows it held back (below), and while a filter change is on
its way to the list ([Tags, and a filter](shell/row.md#tags-and-a-filter)).

**A list come back to stands as it was left; a list come to starts at its top.** Back and forward —
from an item, from the log's row, between filters — put the queue, the feed and the log back as they
were: every row walked, the view where it was, and on the queue and the feed the row that was
selected, drawn where the list's order now puts it, even if it has left the list since. Any other arrival — the drawer, a link, a
reload, opening the app — reads the list again from its first page and lets go of what was walked
past it, so arriving costs a page however far the reader went last time. Until that page is
answered, the list draws a page of what the device holds
([client.md](client.md#surfaces-drawn-from-the-cache)). **A list holding more than a page when it
is drawn is drawn once the view is on screen**: the move lands at once, on the list's skeleton and
the line along the top, and the rows follow, the view then put back where it was. Rows are not
drawn as they come into view; every row walked is built. Capture is not a surface: it is the head
of the queue ([capture](shell/capture.md)).

**A wide window** (900px and wider) draws the same views, and a handful of pieces take a wide form.
**The menu is a column**, always there, from 1200px, holding what the drawer does, with
`notemap` at its head going to the queue; **from 900 to 1199px it is a rail of icons**, each with
its word as its label and the queue's with its count as a small figure, and at its foot a dot for whether the pool
answers — green, or a ring while it does not. The header loses its menu icon, and the search is a
line always open at its right, beside the filter and the notices. The route page takes the whole
window, with no menu beside it. The status line runs under the list only. The other pieces' wide
forms — the capture box, the item across the window, a panel or a dialog for a sheet — are
described with each. A docked bar stays docked at the foot of its pane at every width.

**With the keyboard up on a phone a bar gives the words the room** (being tried). The keyboard is
up while a field that types has the focus and the view is short of its tallest by about a keyboard,
so one put away by Android's back with the focus left behind counts as down. **A sheet's foot gives
way**, and its main action — Done, Show — stands in its head beside the ×. **A page's bar is one
short row**: its main action small at the right, the others icons alone, the line over it as it
was. Pressing an action leaves the focus where it was, so the bar does not grow under the finger
before the action runs.

**One height for each bar**: the header and the menu's head are `--spacing-bar`; the status line,
the menu's foot and a docked bar when wide are `--spacing-foot`, so the rules across them are one
line. **A band's top rule lies on the rule above it**, so no two rules meet as one thick one.
**Pages read from the left** beside the menu, at their measure, rather than centred in the window.

**The chrome carries what is true of the shell rather than of any item**, and says it on the status
line ([below](#the-status-line)) while it is true, and in the drawer or the menu: the queue's size,
what is waiting to send, whether the pool answers. The order is a reading preference and sits in
each list's filter; the palette is a preference and sits in settings.

### Reachable, pending, refused

Three conditions, and each of them is drawn as itself.

- **Unreachable** is stated **once** for the shell, in the status line, as `Offline`. It is not
  repeated on every row, and a list read that never reached the pool draws no failure. Elsewhere it
  is said only where an answer would have stood: the foot of a surface with more to read, where a
  page would have been offered (below); the foot of the drawer or the menu; over a settings
  section's list, which can be read but not changed; the item's records, the record page and the
  quick sheet, which have nothing kept to draw. Actions that need
  the daemon are visibly unavailable and read as unavailable, not as broken. Capture, tagging,
  editing and discarding stay live, because they replay from the outbox.
- **Pending** is quiet, and it is two marks answering two questions. The status line's `N waiting`
  answers whether anything at all is outstanding, including for rows nobody is looking at, lists it
  in the notices, and says nothing while there is nothing. A row's own mark answers whether *this*
  row is: **the dot**, small and in ink, in the row's corner, labelled `waiting to send` for a
  reader that cannot see it. It is not a state word: `Discarded` and `Revised` say what became of
  the item in the pool, the dot says what this client has not sent, and a discarded row that has
  not drained carries both without either shouting over the other. Pending is the ordinary state of
  a mutation and it heals itself, so neither mark is drawn in the shape a refusal is. **A row's dot
  waits as long as the asking mark does**: work that drains within 250ms — a capture made while the
  pool answers — is never marked, since the mark would come and go and move the row twice. The wait
  is the work's, not the row's: work that has already waited that long is marked at once whenever
  its row is drawn again.
- **Refused** is loud, because it is the only one of the three that waiting will not resolve. It is
  said once on the status line, in the accent, and kept in the notices; the client then lets go of
  it, nothing being left to retry — except a capture, which is held until somebody edits or deletes
  it, being the only copy of what was written ([below](#the-status-line)). It is not drawn in the
  same shape as pending work.

**Not known yet is said as nothing.** Until the pool has answered or failed to, and the browser has
not said it is offline, the shell says neither `online` nor `offline`. It acts as though the pool
answers, which is what finds out. The client asks at start with a timeout of its own, so a network
that swallows requests rather than refusing them reads `offline` within seconds rather than at the
request timeout.

**Asking is a fourth, and the quietest.** A request the shell has put to the pool and holds no
answer to — a read, a description, a preview, a route, a save — is drawn as **the spinner**, in
ink. It is never pending's mark, being about nothing the outbox holds, and it is never a word on
screen, `loading` being said only to a reader that cannot see it, except a destination's facts,
which read `asking…` while it is described. **Nothing is drawn for the first
250ms**, since the cache answers first and most waits are over before then, and the mark goes the
moment the answer lands. **It takes the place the answer will, from the start**: hidden until it is
due, so appearing moves nothing. On an action the spinner stands where the action's icon is, at
the icon's size — a box or a bar's action keeping its icon for the same 250ms — and on an action
with no icon it lies over the word, which keeps its room and is hidden while the spinner shows. The
action cannot be taken again from the press on, until it is answered. A word joins it only when it
says what the screen does not: a wait on something named — a **destination**, the pool's storage — that passes
three seconds adds `vault is slow to answer`, naming it, because the pool is fine and nothing else
on screen says which of the things behind it is keeping the reader waiting. Settings, sign-in and
the pool settings say their waits with the spinner too; a destination or template being checked
names it, `Checking Vault…` or `Asking Vault…`.

Where a region is waiting rather than an action, the mark stands on the first line its answer will
take: an item's routing records, where the first record will be; a link's block, inside its fixed
frame, below the host; a browse or the typed line's tree, where its first row will be. A browse or
a tree already drawn is not marked while it is asked again, being what the last answer said and
exactly as useful.

**Where there is nothing at all to draw, a skeleton is drawn instead**: grey bars in the shape of
what will come, after the mark's own 250ms, fading in and breathing while they wait, still under
`prefers-reduced-motion`. **A list read cold** — the queue, the feed or the log with no page held —
draws a day band and six rows, or eight lines in the index, where `Load more` would have been, and
no `Load more`, there being nothing yet to have more of. **An item read cold** draws three lines of
words and two tags. **A record's line drawn before its place is known** — from the summary while
the records are read, or before the destination has said how its arguments read — holds the place
with a bar of its own width, so the place landing moves nothing. Where the cache holds anything, it
is drawn, and no skeleton is.

**A list says nothing about what it is drawn from.** Between the status line's `Offline` and a
row's dot the condition is already stated twice, and a sentence above three cached rows would read
as a queue nearly drained. What says it is the **foot**: a list with more to read says, where `Load
more` would be, `The rest is with the pool, out of reach.` — muted, in the foot's own place, with
no action offered. It is drawn from reachability rather than from what the list holds, because a
list drawn from the cache while the pool answers is one whose read is about to land and it has
nothing to say. A list read to the end says nothing either: there is no next page to be denied.
**An item at its own address does say it**, `from cache`, having one thing to draw and no count to
mislead ([An item has an address](shell/row.md#an-item-has-an-address)).

A read the pool **refused** is drawn at the head of the list, in the accent, naming the surface and
why, being the one read failure that will not resolve without a person; it does not go to the
status line, whose refusals belong to the outbox — an operation, with an id, that a person
dismisses — and a failed read has neither. A read the pool never answered still draws no failure at
all.

### The status line

([ADR 74](../adr/0074-the-status-line-is-at-the-foot-of-the-lists-while-something-is-true.md),
[ADR 54](../adr/0054-the-shell-speaks-from-a-status-line.md).) The shell says anything in its own
voice from **one ruled line at the foot of the queue, the feed and the log**, the surfaces with no
docked bar, and **only while it has something to say**. It fades in when something becomes true and
out when nothing is. A page with a bar docked at its foot — the item, capture, a route, settings —
has no line, and says what happens there on the page, on the ruled line over its bar — the capture
page what a drop on it came to. When wide it
runs under the list only, not under the menu. It is drawn at `text-small`, ruled along its top,
`paper` under it, and it clears the phone's home indicator. **One place, with gradations** — a
second place would be a reader learning where to look to learn nothing more. A **notice** is work
that has already happened, reported to somebody who did not ask: an item routed and where it went,
a delivery turned down, a delivery given up on. Beside the notices the line says what is true of
the shell rather than of any item: what is in flight, how much is waiting, and whether the pool
answers.

**The left is the newest thing happening or just said**, one of:

- **A route in its window**: the spinner, `Routing by **Todo**`, what it was given for what it
  asks, label then value (`, list Next`), the seconds left, and **Cancel**.
- **A route being attempted**, once its window has closed: `Sending to **Vault**`, with nothing to
  offer, since the pool refuses to call off a delivery it is attempting.
- **A route the pool will retry**: `Waiting for **Vault**`, with **Cancel**.
- **Otherwise the newest notice still live**, cut to fit rather than wrapped, and beside it whatever
  it offers: **Undo** for a discard or a manual mark just made, **Show** for a capture that landed
  out of sight, **Reload** for a new version, and on the landing of a route made by hand **Save as
  template**.

**On the status line, in the notices and on a record line, Cancel and Undo are underlined words,
not buttons.** Cancel is for a route still in its window, or
one the pool is retrying; Undo is for a decision just made that makes no delivery
([CONTEXT.md](../../CONTEXT.md)). **Offline, nothing offers Cancel** — not the line, not the row,
not the notices — since cancelling needs the pool.

**The right is what is true, counted in words, in a fixed order**, each only while it is true:

- **`2 waiting`**, with the dot: the outbox operations this device has not sent, never a refusal.
  It counts work **only once it has waited a second**: a tag drains within a moment, and a count
  that came and went would say nothing but move the line. Work restored from an earlier session has
  waited already. The drawer and the menu column count the same way.
- **`Offline`**, last, in ink with a cloud struck out, and when the pool last answered —
  `Offline, last answered 12:17` — while the pool does not answer. Offline is not a failure. A
  destination's state read before it went out of reach says `as of` that time.

The queue's size is not on the line: it is in the drawer and the menu, beside `queue`.

**A press on the line opens the notices**, and a press on them again — on the veil or the × —
closes them, as do `esc` and `n`. **The bell in the header** opens the same notices from the queue,
the feed and the log, and carries **a red count of what went wrong since they were last opened**,
and of the refused captures still held; opening them is the whole of acknowledging it, and what
goes wrong while they are open is seen as it arrives.

**Every notice goes on its own, and none is dismissed.** A success is a glance and leaves after
four seconds; one that offers something, and anything that went wrong, after ten. Nothing has to be
cleared, because nothing is lost by going: the notices read back every notice of the session but
one. **`copied` is said on the line and not kept**: it passes as any success does, and the notices
do not read it back, there being nothing in it to go back to.
**Nothing leaves while the pointer is over the line or focus is inside it**, so nothing vanishes
under somebody's hand; let go, everything lingers again from the start. A notice rises into the
line as it arrives.

**The notices** are a sheet on a phone and a panel at the right when wide
([the pieces](#visual-direction)), titled `notices`, read top down under bands:

- **on its way**: each route in flight — the spinner and its phrase, the seconds left, what it was
  given, **Open**, and Cancel where it is offered.
- **waiting to send**: each operation this device has not sent, with its time, the dot, and
  **Open** where it is about an item.
- **refused**: the captures the pool refused and this device still holds (below).
- **this session**: this session's notices, newest first, each with its time and its words, the
  capture it was about, why, and **Open**; **Clear** lets go of what has gone. A notice still live
  keeps its offer; one that has gone does not.

Opened before anything has been said, it says `No notices.` It holds the last hundred notices and is
the session's: a reload empties it, and the log is the durable account.

**The one popup.** A delivery turned down after its window has closed — one the destination
rejected, or one given up on after its retries — gets **a red strip under the header**, said once,
with **Show** where it has somewhere to go, and gone after eight seconds or on its ×. The row says
it too, and the notices keep it. Nothing else interrupts: a retry is not over and says nothing
there.

**A notice is never wider than the screen allows**: the line cuts its message to fit, and the
notices wrap a path or an address with no break in it anywhere rather than pushing past their edge.

**A gesture speaks when its subject leaves the screen.** Routing, marking and discarding take the
row off its list and therefore say what became of it; tagging and editing leave it in front of you
and say nothing, because the row is its own evidence and a notice per tag is noise. A failure at a
control that is still on screen is said **at the control** — the route page keeps its step open on
a refusal, a row keeps its own line — and the status line is for what has nowhere else to be said.

The rule is about the subject rather than the gesture, so **the same gesture is silent on the item
surface**: `/items/{id}` keeps what it is about, and says the decision on the ruled line over its
bar. What such a gesture does instead is **remember the record**, so that the log — read on its own
tempo, and holding the pool's own account of the same decision — does not report it back minutes
later as news.

**A routing says only what the record says.** A decision the pool recorded and delivered names
where it landed; one it recorded and has not carried out is a route in flight, and claims no
landing. The shell saying `routed` there would be inventing the one fact only the delivery can
establish. What it landed as is said later, when the pool writes it. `retrying` is said only when
the log says the pool will try again.

**A notice names the capture, not only the place**: what happened and where, the path a copy went
to, and the stamp the row was read by with the capture's own first words. The line has room for the
first two; the notices say all three. A place and a path say where something went; only the
excerpt says *what* went, and by the time a notice is read the row it names has left the list.
Where the notice came from the log rather than from a gesture, the item is read for it, because the
log names an id and nobody recognises a note by its id.

**What happened is a word, and what it happened to is bold after it**: `routed **Vault**`, `tag
**kind/quote**`. The two are held apart on the notice rather than joined into one sentence, so
nothing reads one back apart to find the deed. Where something went wrong and there is a reason,
the reason follows after a colon.

**One run of attempts at one record is one notice.** A delivery that failed, and the giving up that
follows it, take one another's place, and the last word keeps the reason — it would otherwise be
gone with the notice it replaced. A failure that takes the place of a failure is the same thing gone
wrong said twice by the pool, so the notices read it back once and the bell counts it once; a
`retrying` that turns into a rejection is two things, and both stay.

**A failure says whether it is over**, and `retrying` is said only when the log says the pool will
try again: the entry's `retrying`, or for an entry written before it carried that, a code the pool
retries — the destination could not be reached, or the delivery could not be prepared. Such a
failure reads **`retrying: the vault is not mounted`**, or `retrying **Vault**` where the
destination gave no words, without the accent, because it is not over and may heal; its route stays
in flight. Any other ends the route and takes the reservation with it. One the destination turned
down reads **`Rejected by **Vault**: taken.md is already there, back in the queue`** in the accent,
and is the one popup, and the abandon beside it says the same. Where the destination gave no words,
its code stands in for them. Any other that is over — given up on after its retries, or with an
outcome nobody knows (`delivery-outcome-unknown`) — reads **`Not delivered to **Vault**`** on the
same terms, from its last failure and again from the abandon beside it, which takes its place. The
pool's own names for these — `delivery failed`, `work abandoned` — are the log's, not the line's.

**An Undo is only offered while it would work.** Taking it from the line says what it did at once
— `manual mark undone`, `undiscarded` — under the name the log's own entry will arrive with, so the
log adds nothing a poll later. Taken back any other way — on the row, on the item, on another
device, read from the log — the notice that offered it keeps its words and loses the Undo, which
would now refuse.

**A refusal is said once and let go.** An operation the pool refused is said as a notice in the
accent — `discard refused: item-not-found`, what it was of beneath — and the client is then told to
let go of it: it is in the notices for the rest of the session, and holding it in the outbox would
be asking somebody to clear it.

**A refused capture is held.** Letting go of an operation deletes it, and a capture's operation is
the only copy of what was written, so a capture the pool refused is said as a notice and then
**kept**: in the outbox, across a reload, and in the notices under `refused` — `Refused by the pool`
and why, its words whole, and how many attachments it carried — until somebody decides. It is
counted on the bell for as long as it is held, opening the notices not being a decision. **Edit**
puts it back in the capture draft — its words after whatever the draft holds, its tags beside the
draft's, and its attachments after the draft's — lets it go, and opens the capture page, which draws
the draft at every width, so a phone shows the words without a further press; sending it from there
is a new capture. It is not let go where it could not be put back: a draft that could not be written, or
bytes that could not be read back. **Delete** asks, `delete it for good?`, and then lets it go.
**Copy** takes its words where the browser offers a clipboard. It is never resent as it was, since
what refused it would refuse it again.

**A route made by hand is in flight too**
([ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)): every
decision that makes a delivery waits the undo window, so a route from the quick route or the route
page, a template taken there included, is drawn on the line as a fired one is — `Routing by`
**`Vault`**, `4s`, Cancel — named for the destination, or for the template where one was taken. It
is drawn the moment the route answers, from the record and `until` the answer carries, and the log's
`delivery-held` entry, carrying `until`, opens the same one on another device. **Inside the window
the offer is Cancel; once it has closed, nothing, and Cancel again once the pool is retrying the
delivery.** It never offers Cancel of a record that has landed, which is withdrawn on its page
([The record page](shell/row.md#the-record-page)). The route is not a notice when it is made; the
landing is, `routed **Vault**` and the path it went to, as a fired template's is. A destination that
turns it down after the window is said as a fired template's rejection is, in the accent, `back in
the queue`, leading to the item. The decision made on the route page is gone by then.

**A route a trigger tag made is in flight, not a notice.** Putting a trigger tag on an item
reserves a delivery and waits a configured window before attempting it, precisely so there is
something to call off
([ADR 37](../adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md)).
Nothing has happened yet, so the line draws it in place of a notice: `Routing by` **`Research`**,
the seconds left in the window, and **Cancel**. Where the template asked for something, what it was
given follows the name, label then value — `Routing by **Todo**, list Next` — read from the record
the tag made, or from `template-fired`'s `arguments`. It names the **template**, not the
destination, because the template's name is what the person pressed. **The countdown is
measured**: the log's `template-fired` carries `until`, the instant the window closes, which the
pool gave the delivery's job, so the shell is counting down to a fact rather than inventing a
progress. When the window closes the count gives way to `Sending to` and the destination — the
delivery is being attempted — and the offer goes with it, since the pool refuses to call off a
delivery it is attempting. It comes back, as `Waiting for`, once the pool says it will try again.
**The shell asks how it went just after the window closes** — half a second, two and five seconds
after, once each, timed by this device's clock as the countdown is, and only those still ahead for
a firing first heard of from the log — rather than waiting on the watcher's ten-second tempo, since
most deliveries land within a second of being attempted. It is never drawn in the accent: nothing
has gone wrong. **More than one is counted** — `Routing 2 4s`, the soonest window — and each is read
and cancelled in the notices; a batch's routes are said and cancelled as one, `Routing 3 items by
**Todo**`.

**Everything that ends it takes it away**: the landing, a delivery turned down, one given up on, and
a cancellation — the client's route endings ([client.md](client.md#the-action-log)). A delivery the
pool will try again has not ended: the record is still pending, so the route stays in flight beside
the `retrying` notice, and offers Cancel again, since between attempts the pool can call it off. A
cancel the pool refuses says why, in the accent: `could not cancel: that delivery has already
started; it cannot be called back`. After a catch-up too long to read out, the routes still in
flight are asked about, since how they ended may be on a page nobody read. What it ended as is then
a notice like any other — `routed **research**` naming the template, a rejection naming its reason —
and one decision reads as one thing from beginning to end rather than a route still on its way
beside the news that it failed.

**The log says it, and the shell says it first.** Both are read from the log
([ADR 32](../adr/0032-a-shell-learns-what-happened-by-reading-the-log.md)), which is how a firing on
another device, or one drained from an outbox on a daemon nobody is watching, still reaches the
line. But the log is polled on the reachability probe's own tempo, which is **longer than the window
a fired template waits out** — so a line that only ever waited for it would offer the cancel with
most of the window already spent. So the shell that did the tagging draws the route as soon as it
can name the record, which it asks the pool for once what carried the tag has reached it — a tag or
capture waiting in the outbox is not the pool's yet. **What carried a tag put on by itself is that
tag's own operation**, waited for by its id from the gesture on, so a second tag put on the item
after it and still unsent does not hold back the route; a tag carried by a capture or an edit waits
for the item to have nothing left to send. Out of reach, the wait lasts until the outbox drains, and
the row is held all that while, which is where the queue draws it anyway with its tag still to
send; the shell never closes its client, so nothing it waits on is left unanswered. A tag that
cancelled out against an untag still to send, or lost to a newer one, sent nothing, and no route is
looked for. It reads the item's log once for when its window closes; the log's own entry then opens
the same route and adds nothing, and one that has already ended stays ended. This is the shell
drawing what it just did; it is not the shell deciding what happened, and nothing here writes.

**A tag that fired nothing says nothing**, and a tag whose template could not route is a **refusal**
rather than a notice: nothing happened, the tag is not on the item, and a refusal is what the line
says in the accent. It reads as what it is — that tag files somewhere, and its template cannot —
which is a thing to go and fix in settings.

**Signing out leaves nothing behind.** Notices and routes in flight are emptied with the rest of
what the door shuts on: a failure about a delivery nobody can now look up would outlive the session
that raised it. The line stays, saying only what this device holds and whether the pool answers,
because unsent work is the person's and its loss would otherwise be silent.

#### The row a gesture leaves

**The row is held rather than vanishing.** A decision taken on the selected row leaves it where it
stood, drawn from the client's own copy with what became of it — its record lines, `Manual` with
Undo, `Discarded` — until the selection leaves it ([The row](shell/row.md#the-row)). It is the same
row the feed draws a processed item with, so a second routing or a decision taken back reaches it
without a read of its own. **It is held for as long as it is the selected one**: there is no timer,
a beat being long enough to see a departure and never long enough to act in.

**What it is for is the second look.** An item may be processed more than once, and the row that
has just been processed is where the person is already looking, so taking the decision back, or
routing the same capture somewhere else, is reaching for it there rather than finding the item in
the feed. So the line says what a decision did, and the row stays its evidence while it is looked
at.

### What happened while nobody was asking

A delivery is deferred and carried out later, so the interesting half of a routing happens when
nobody is looking at it. The shell **reads the action log on its own tempo**
([client.md](client.md#the-action-log)) and says what it finds, so a failure minutes after the
decision reaches the person who made it without anybody opening `/log`.

**Eight kinds are said out loud and no others**: `routed`, `delivery-cancelled`,
`delivery-withdrawn`, `delivery-reinstated`, `mark-amended`, `delivery-failed`, `work-failed` and
`work-abandoned` — the three the log already spends the accent on, the landing, the three ways a
decision is taken back, and a Manual mark changed, said briefly so one made on another device is
not news nobody hears. A mark changed on this device's sheet is said there. A withdrawal or a
reinstate made on this device's record page is said there, and the log's entry for it adds nothing.
Everything else the log holds stays in the log, which is what it is for. The three failures and the
log's accent set are the same set, the client's ([client.md](client.md#the-action-log)), so they
cannot drift. `delivery-held` and `template-fired` are read too, but open a route in flight on the
status line rather than saying anything, and the kinds that end a route close it
([above](#the-status-line)).

**What arrived from elsewhere is said too**, and it is not a kind: it is the captures and revisions
the client reports as `arrived` ([client.md](client.md#the-action-log)), which leaves out this
shell's own and any a read had already drawn. **One read says it once**, however many it holds — a
relay draining forty captures is one thing that happened. One reads `captured`, or `revised`, and
leads to the item, the notices naming it once the client's read of it has come — it waits five
seconds for that, and goes without the words after; several read `<n> captured` and lead to the
feed. It is a success, gone after four seconds, and the newest takes the place of the last still
live. A read that did not reach back to its mark says nothing of arrivals, the count it raises
standing for them. An item that returned is not said here: the entry that returned it already is,
or was a person's own undo.

**Nothing is said twice.** A notice is keyed by the **routing record** rather than by the log entry:
a delivery retried four times is one thing that went wrong, and a landing this shell already
reported when the decision was made is the same fact arriving a second time.

**A delivery given up on says the item is back in the queue**, because it is — giving up removes the
reservation, and the row returns on its own. That is the one condition nothing else in the shell
could ever explain, and it is why this exists. It also says **why** and **where** — `Not delivered
to **Vault**`, the reason, `back in the queue`, or `Rejected by **Vault**` where the destination
turned it down — and it takes the place of the failure notice it ends, so one run of attempts at one
record reads as one notice ([above](#the-status-line)).

**A notice leads to where the whole of it can be read**: the item it happened to, the feed for
several arrivals, the log filtered to a batch for a batch's, or the log plain where the work was
about no item. The item is the better address for the question a notice raises —
what happened to this capture — because it draws the record itself rather than the log's line about
it. **However it was raised**: a decision the shell reports from the gesture that made it leads to
the item just as one read out of the log does. It is a statement and stays one — it says where to go
and never puts a row back on a surface, a held row being the shell's own answer to looking away too
soon.

**A catch-up is bounded, and a long one is not read out at all.** A shell that has been away a
moment is told each thing that happened. One that has been away long enough for the read not to
reach back to its mark is told only how many — `50 or more things happened`, `while this was away`
— in the accent, with a way through to the log: a page of failures is not a report of a day. There
is one such mark at a time: a second long absence replaces the first rather than stacking on it.

### Draining

The queue's job is to reach zero. Its size is the pool's own count, `GET /v1/counts`
([http-v1.md](http-v1.md#counts)), drawn in the drawer and the menu; a list's pages carry no total —
`ItemSlice` carries values and an optional `next` link, nothing more — so a list claims no number of
its own beyond how many rows it has drawn. **`Load more`** is the honest statement that more exists,
with `n shown` under it — and while the pool is out of reach the foot says that instead of offering
a page it cannot fetch.

**The next page is read before it is asked for.** The feed, the queue and the log read it once the
foot comes within a screen of the view, and go on reading while it stays there. `j` past the last
row held reads the next page and steps into it — waiting for a page already being read rather than
giving up on the step — unless the reader has moved or let go in the meantime. `Load more` stays:
it is how the keyboard asks without walking, and how a read that failed is asked for again, since
scrolling never retries one. While a page is read the spinner stands in `Load more`, centred in the
foot with `n shown` under it. **The drained queue is one line where the rows were** — `Queue is
empty.` — centred and muted, with room above it, as a list with nothing in it reads. The empty list stays
under it, so the last row out slides out and the first capture into it slides in, as any other.
Reaching the end is what the queue is for, so it is said once and quietly: no paragraph, no `zero`,
and not as a notice.

**A page arrives still.** Rows a read brought — the next page, the list read again, an order
turned, the pool's first answer over what the cache drew, the cache filling an empty list as a page
reloads — appear and go without moving, because a scroll that slid fifty rows in at its foot would
be motion about nothing. So do the rows a filter put on or taken off brings, read or not: taking
one off puts the whole list back as it was kept, and none of it arrived. A row that arrives or leaves between reads slides: a capture landing — the
first one into a queue the pool had answered empty included — an item heard about, a row let go, a
row processed on another device. The same holds on the feed, the queue's index and the log. **A row
arriving above a reader scrolled into the list does not move what they are reading**: the status
line is what says something came, and a reader at the head sees it slide in. **The shell holds the
place itself** rather than leaving it to the browser, Safari not anchoring scrolling: the first row
in view is measured before a change between reads and put back where it stood after, before the
frame is painted, and a browser that has already anchored finds nothing to put back. A row arriving
above the reader **arrives still**, since nobody sees it and its slide would move the page a frame
at a time. A read places the reader on purpose and is left alone. **A row that changes height in
place grows or shrinks into it** — its routing records read as it is selected, a tag wrapping onto
a line of its own — rather than jumping, over the short duration, and a change that lands while it
is still moving is turned toward from wherever it stands; a change of width is the window's and
moves nothing. **A row with its offer open takes a change at once**, and lets go of one under way:
growing clips the row, and the offer hanging out of it would be cut off at its edge. On the log only a heard row grows, and a batch's row opened by a press: what a read
brought, and what it goes on to fill in unasked, stands still.

**The order is in each list's filter** — the queue's, the feed's, the log's — a segmented row,
**Oldest first** or **Newest first**, acting on the list it belongs to
([Tags, and a filter](shell/row.md#tags-and-a-filter)); settings and an item have no end to start
from and draw none. Which end a reader starts from is the reader's, for the queue as for the feed
([CONTEXT.md](../../CONTEXT.md)). Turning a surface around reads it again from that end
([client.md](client.md#the-queue)) — a position belongs to the order that made it — so the control
is a choice of order, not a re-sort of what is on screen. It is held while that read is under way,
a control showing an order the list is not in yet being a lie.

**The choice is the reader's to keep.** The order is named on the URL, so a read reloads as the one
that was being read and travels as the one that was shared; and it is remembered, so a fresh visit
opens where the last one left off. **Per surface**: the queue starts at the oldest, which is why it
is a queue, and the feed and the log at the newest, so one preference over them would have to
overrule one of them. The URL wins over what was remembered — being the more specific statement
about the read in front of you — and an order named there that is not one falls through to what was
remembered rather than failing. Turning a surface **replaces** the URL rather than pushing it: which
end you read from is not a place to go back to. The view is kept on the URL and remembered too
([The row](shell/row.md#the-row)), and the plain address is the rows view.

**The feed's filter offers the key as well as the end**
([ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md)): a second segmented
row, **When captured** or **When processed**, under the order. The queue's and the log's offer the
end alone. The key is named on the URL as `by=processed`, absent for capture time, remembered for
the feed, and replaced rather than pushed, as the order is.

- **A row processed while the feed is read by it moves with it.** Routed, marked or discarded, it
  goes to the head of a list read newest first, and an edit moves it nowhere, and slides there the
  way an arriving row does. **A selected row is held where it stood** until the selection leaves it,
  as a row leaving a filtered list is held ([Tags, and a filter](shell/row.md#tags-and-a-filter)),
  so a decision does not snatch the row out from under the person making it.
- **An undo waits for the pool.** Undiscarding or cancelling a delivery moves the row back only
  once the pool says where to, and the row stays put until then.
- **Read by when processed, the bands head when each row was processed**, which is the order the
  list is in, and **a row's stamp stays its capture time**. So a row under today's band may say
  `07:02` and mean a week ago, and a row under `november` may say `Oct 14`; its stamp names the
  whole capture instant to assistive technology, as it always does. A band goes before the first
  row processed in it.

### Content

A **note** renders as CommonMark, collapsed and opened — that is what
[standards.md](../standards.md#payload-types) says a note is. Its attachments are drawn around it
in slot order, each by its own media type: **the first two pictures are drawn above the words**,
bounded so a tall one cannot swallow what holds it, **keeping their room before they arrive** where
the pool has measured them, at their own proportions within the bound, and fading in over it
([ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md)) — one the pool could not
measure, and one this device holds the bytes of before the capture drains, still opens as it loads,
and one that cannot be had gives its room back rather than holding an empty box — and **every other
attachment is a line under the words**, before any link's block — its filename in bold, which
downloads the bytes, then its size, and nothing between them but space. The media type is not said:
the filename's own extension says it, in the words a person knows a file by. **A name too long for
the line is cut in the middle**, its last dozen characters kept whole so the extension stays and the
size stays on the line beside it, and the whole name is the link's title, which the browser says on
hover. Where a file is being put in — capture and an edit — the name is whole instead, wrapping,
with the size following its last fragment rather than taking a line of its own. A third picture is
a line too, so a capture of twenty photographs does not become twenty screens. **Where a capture
carries more than one attachment, a last line totals them** — `3 attachments, 4.2 MB` — over
everything it carries rather than only the lines, since one line says its own size already and a
picture above says none; with one attachment there is nothing to total, and the line is left out
**unless every attachment can say its size** — a figure over the ones that can, counted as though
it covered them all, would be a total that is quietly short. **A short rule sets the lines off from
the words above them**, a few characters wide at the left, the way a footnote is set off — not the
full width, which would read as a rule between rows. With no words above, there is no rule. The
item, the record page and the route page draw a capture's attachments the same way. Nothing is
previewed in place but a picture: a PDF downloads, the pool serving it as an attachment rather than
rendering it ([http-v1.md](http-v1.md#inline-or-attachment)). A row with no words is named in the
index by its first attachment's filename.

**One renderer draws every note** — and no output, which is drawn as sent
([The record page](shell/row.md#the-record-page)): `micromark`, which is CommonMark and nothing
more. Every element is at the one size; a heading is bold; a list keeps its marks; a code span is in
the one face. Raw HTML in the source is escaped, never rendered — the words came from a capture, a
destination or a template and are never the shell's own — and a link is kept only where its address
is `http` or `https`, on the rule the record's pointer already follows: a `javascript:` address in
an `href` is script on this origin, and the renderer's own list of safe protocols is longer than
this shell's. **An image in the source is never drawn**: a picture fetched from wherever it points
is a third party told that somebody opened the row, so it is a link to its address instead, on the
same rule — its alt text as the words, or the address where there is none, and no `href` where the
address is not `http` or `https`. An image inside a link is its words alone — its own address where
that leaves none, and no link where it has no address either — and one with neither is left out. An
image's address is not previewed with the links, so a link preview never fetches it. **A line break
typed is a line break drawn**: CommonMark folds a soft break into the paragraph, so three short
lines would come out as one, which nobody who pressed `enter` three times meant. The break is kept,
without a paragraph's space — `white-space: pre-line` on the paragraph — and a blank line still
makes a paragraph, set apart from its neighbours by one line of the text it sits in, never above the first
block or below the last. **A bare URL typed in prose is a link**: `https://…` and `www.…` are linked by
the GFM autolink-literal extension over the CommonMark core, a `www.` address given `http://`, and
held to the same `http`/`https` rule as every other link — so an email address, which the extension
links as `mailto:`, stays text. The renderer is CommonMark plus this one extension, not GFM: no
tables, strikethrough or task lists. A followable link in rendered prose is underlined, since the
shell's links otherwise read as text until pointed at.

**A link draws what it points at**
([ADR 51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md)): under a note, one block
per distinct followable link, in the order written — a box of the box grey, the page's picture in a
square at its left, then its title in bold, two lines of its description, and its site name (or the
host). **On the item and the route page the block is a link** to the address, opened apart from the
app and followed only where it is `http` or `https`, as every link in a capture is; a double tap on
it is the link's, and edits nothing. **On a row it is not a link**: the address in the words is, and
a press on the block is the row's, as a press anywhere on it is. It is an **unfurl**, read by the daemon, never by the browser;
only the picture is fetched by the browser, from wherever `og:image` points, on the rule a
capture's own image already follows, and with no referrer. It is **automatic, everywhere a note's
links appear** — the rows on the queue and the feed, the item, and the route page. **The picture's
room is kept in every state**, a square at the block's left whether or not a picture comes, and a
picture fades in over it once it has arrived, so the words beside it never move. **The square holds
a link mark until a picture covers it**: where the page offers none, and where the one it offers
fails to load, the mark stays, so the room reads as no picture rather than as empty space. **The
block keeps the body's size wherever it is drawn**: on the item, whose words are larger, its four
lines are still the body's four, so its last line is never cut. A block still asking draws the host
and the asking mark. **A link already answered is drawn answered**: a row drawn again starts from
the answer in hand, never asking for a frame first. **A link with nothing to show folds away**: one
whose page said nothing, one that could not be reached — by the daemon, or the daemon by this
device, which is asked again the next time it is drawn — and one the daemon would not read, an
address inside a network. The link is still in the words above it, and four lines saying nothing
about it would be four lines of nothing. **A block is the same height asking as answered**, so an
answer that has something to show moves nothing. A link is asked about once per page, however many
rows name it and however often they are drawn — a link the daemon would not read included.

**The shell's own words say `link preview`**, where the code and the docs say **unfurl**: a reader
has no reason to know the word, and the settings label is theirs.

**It is governed by a pool setting, not a reading preference.** The pool setting `unfurl` —
**`show link previews`** in [Pool settings](shell/settings.md#settings) — decides it for every
device at once, and while it is off **no request is made** and no block is drawn: no placeholder
says an unfurl was withheld. A client that has not yet read the setting draws none and asks
nothing. One whose copy is stale — the daemon answers that the setting is off — reads the pool
settings again, and every block goes. **Offline, no block is drawn and nothing is asked**: every one
would ask, wait and fold away, moving its row each time it is drawn. They come back once the pool
answers.

A payload type this shell cannot draw **says so by name** and stays taggable, discardable and
routable, since none of those need to understand the content. An item never becomes an invisible
row, and adding a renderer later is additive.

### Installed on a phone

**The shell can be installed** from a browser that installs web apps. It runs standalone, with its
own icon, name and window. It is the same shell, served by the same daemon from the same origin:
installing changes where it opens from, not what it is or how it reaches the pool. The daemon has to
be reached over HTTPS for a browser to offer it. **Its splash is the icon's grey**: the manifest's
`background_color` is the icon's own `#e9e6df`, in either theme, there being no dark variant of it.
On Android the browser draws the splash and sets the name under the icon in the system's face, not
the display face, and nothing the shell says changes that.

**It opens without the daemon.** A service worker keeps the shell's own files: the build, the faces,
the icons and the manifest. **Every page is drawn from those, at once**: opening waits on nothing
over the network, so a capture can be typed the moment the shell is up, however slowly the daemon
answers or whether it answers at all. Before anything is kept, on the very first visit, a page is
the daemon's. Where the daemon does not answer, what the shell shows is the client's store, with the
status line saying `Offline`, as it would for a daemon that went away while the shell was open.
**Who is signed in is the last answer the pool gave this device**: kept on the device, it is what
every start draws from until the pool answers — the queue the store holds, the capture page, and
captures held to send. A daemon that hangs rather than refuses is not waited on. **With nothing
kept, nothing is waited on either**: the shell draws what the store holds and takes a capture, and
the drawer names nobody until the pool says. Sign-in is drawn only on an answer that nobody is
signed in, the pool's own or the one kept. The pool's own answer replaces it whenever it comes.

**Signed out, the installed shell still captures.** Its capture page is open behind the sign-in,
and says over its bar that what it takes is held until someone signs in, and stays drawn after each
capture, ready for the next, rather than going on to a queue that would be the sign-in. A capture
made there waits in the outbox as one made offline does, and is sent once a session opens,
**whichever account opens it**: nothing on the device says whose it was, and a note sent to the one
account a pool usually has is better than a note lost. Every other page still draws sign-in and
nothing behind it. A shell in a browser tab captures only signed in. **A build being replaced keeps
its files** until the one after: a page still drawn from it asks for what it has not loaded yet, and
offline nothing else could answer. The worker keeps nothing the pool says. `/v1` and `/docs` go to
the network, or fail, as they would without it. So an image not captured on this device does not
show offline.

**The installed shell offers a Capture shortcut**, straight to the capture page, where the launcher
shows a web app's shortcuts: on Android, a long press on the icon, from where it can be put on the
home screen as an icon of its own; on a desktop, the taskbar's or dock's menu.

**It is offered in the system's share sheet**, where the platform allows. On Android that is Chrome,
once the shell is installed. Text, a link or files shared from another app open the capture page,
with what was shared **added to the end of the draft**, as a capture put back is: words after a
blank line, files after the files already held. Nothing is overwritten and nothing is captured. The
person sees what arrived and captures it, or not, and the line over its bar says `Added what was
shared, at the end.` **A shared file is kept on the device until the capture carrying it is sent**,
removed from the draft, or the draft is cleared: the draft's own attachments are memory and go with
the page, and a share is a page load — the next share, or Android closing the app behind another,
would otherwise lose the last one's files. A share that cannot be held still opens the capture page,
which says `Could not take what was shared.` over its bar. **Only a page shares**: a post to the
share target from a frame inside another site is refused, as it could only be one nobody saw. The
capture's source is the shell's own; the share sheet delivered the words and did not write them. A
share that repeats itself, a link given both as the text and as the url, or a title that is the
text, adds each part once.

**A new version is offered, not forced.** The shell looks for a newer build of itself when it comes
back into view, and the worker fetches and keeps one it finds, in the background. Once it is kept,
the status line says `new version` and offers **Reload**: a reload draws from what is kept, so a
build not yet kept is not one to offer. Without a worker, as in development, a newer build is
offered as soon as the daemon serves it. The shell does not reload on its own while anything is
unsaved: the next move to another page that has nothing to lose loads the new version instead of
moving within the old one; back or forward loads it where it went, without a step added to history.
**Reload waits for attachments held** and says so — `the reload waits for the attachments held:
capture or remove them` — and asks first about an edit with changes.

**Back closes what is open before it leaves.** On Android, back and the back gesture close the
innermost sheet, dialog or drawer, and the page stays where it was. **On the route, back takes a
step back**, as the bar's Back does, and leaves the route only from its first step; the steps are
not entries in history, so routing has none to unwind. Both go through the browser's close
requests, which Firefox for Android does not send; there back leaves the page. With nothing open,
back walks history.

### Tokens and themes

Every colour, face, size and spacing step is named by **role** in one `@theme` block in
`styles/tokens.css`, which clears Tailwind's own palette and scales first. Components name roles;
no component names a value, and the gate in `tokens.test.ts` fails the suite on one — a hex, a
colour function, a `dark:` variant, a font family, a Tailwind palette colour, a raw value where a
role belongs, a duration, delay or easing of its own, or any of the retired role classes it lists.

**The roles** ([ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)):

- **Surfaces.** `paper`, white, for what is read; `ink` on it. `off`, beige, for what can be
  pressed, with `off-line` for its edge and `off-down` for it pressed. `band`, grey, for a heading
  over a group of rows. `rule` for the rule between regions, which is grey and not ink. `edge` for a
  field's edge; it and `off-line` are 3:1 against the page, as a control's boundary must be. A row
  has its own tints, `hover`, `picked` (opened, or selected for the keys) and `chosen` (selected for
  a batch); a row never takes `band`. Dark's `off` is warmer and lighter than its `band`, so what can
  be pressed and what heads a group differ there too.
- **The box grey.** `tag`, `tag-line` and `tag-ink`, for what is under way and for a state's box:
  "Routing by Todo", "On its way", a tag, a link's block.
- **Meaning.** `signal`, green, for delivered or available and nothing else, as a fill;
  `signal-ink`, the same green as a mark, for the pool answering. `danger`, red, for failed, rejected
  or destructive. `muted` for a secondary line and for what cannot be taken. `veil` behind a sheet,
  a dialog or the drawer. `chip`, the one chip grey left, for the + button.
- **Faces.** `font-display`, Syne, for headings, bands and titles. `font-text`, Arimo, for
  everything else.
- **Sizes, eight, by role.** `text-title`, `text-weekday`, `text-body`, `text-time` and
  `text-small`, each with its line height, for everything drawn in a list; `text-read`, a step larger, for an item read on its own;
  `text-figure` for a figure read at a glance, the drawer's two squares; and `text-badge` for a
  count on an icon. `tracking-caps` is for a label in small capitals, the log's kinds.
- **Spacing.** `gutter`; `time`, the time column, which holds a row's round check while selecting;
  `words`, where a row's words start; `row`, a row's least height; `bar`, a header or a docked bar;
  `stuck`, where a held band sits, its rule on the header's; `held`, what the header and a band
  hold over a list, which a row brought into view stops clear of; `foot`, the status line, the
  menu's foot and a docked bar when wide; `target`, the least a target is on a phone; `icon`, `fab`
  and `thumb`; `menu` and `menu-rail`, the menu as a column and as a rail of icons; `settings`,
  settings' own list of sections when wide; `panel`, a side panel; `measure`, `read` and `prose`;
  `tag` and `tag-line`, a carried tag's sides and the least a tag line opens at. `radius-control` and `radius-tag`.
- **Breakpoints, two.** `wide` at 900px, below which every piece is drawn in its phone's form,
  and `full` at 1200px, from which the menu is a column rather than a rail. They are in pixels,
  since they are the window's width and not the type's. `lib/frame/breakpoint.ts` holds the same two for
  the pieces that are a different component at each width, and reads them reactively.

**Durations are the one scale named by magnitude**: `duration-short` for what opens in place,
`duration-long` for what enters, leaves or moves across, `ease-motion` for what travels,
`ease-fade` for what changes in place — a fade, a colour, a weight — even at both ends, since a fade
on `ease-motion` is most of the way there in its first frames and reads as a snap on the way in,
and `ease-glide` for a row let go, gliding home. `duration-turn` is one turn of the spinner. What
uses which is decided by how far a thing moves rather than by what it is, which is why these alone
are not roles. The durations are zero under `prefers-reduced-motion`, and the spinner stands still,
so a reader who asked for stillness gets it from the one file; the gate fails a duration, delay or
easing named anywhere else.

**Dark is rough.** Every colour role is a `light-dark()` pair, and dark is each role inverted: ink
and paper swap, beige, the band and the box grey go dark, the red and the green are lifted to read
on black. It is there so every view works in it, and it is not designed beyond that. Dark's beige is
lifted and warmed and its band lightened, so what can be pressed and a heading do not read as one
grey.

**Which palette is on is the reader's**, chosen in settings under *Appearance*, or from any page as
the theme in [the command palette](shell/actions.md#the-command-palette): `auto`, `light` or `dark`.
`auto` is the browser's own answer and the default, because it is the only one that can be right
before a person has said anything. The choice is remembered and applied **before first paint**, or
the page shows one palette and corrects itself in front of the reader.

### Visual direction

Drawn in [ADR 71](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md)
and, for a wide window, [ADR 76](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md),
against the design in [`docs/design/mobile/`](../design/mobile/) and what was settled with it in
its [DECISIONS.md](../design/mobile/DECISIONS.md). Where this section and the design disagree,
DECISIONS.md wins, then the drawings.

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
  with no box. When wide it stays at the foot of the pane it acts on, each action an icon beside its
  word and the main one at the right, and a button with a key says it in its tooltip ("Manual (m)"),
  spelled from [its command](shell/actions.md#a-command-is-what-a-key-and-a-button-both-reach).
  The route page's item has its Discard and Manual at its foot, level with Route at the foot of the
  form. That form's Route is dashed with no reason said, the questions above it showing what is missing, and a press opens the first one it waits for.
- **A main action that cannot be taken yet** stays in its place, dashed, and the ruled line over
  the bar says why ("Pick a destination to save."). Pressing it does nothing but say what is
  missing. **Any other action that cannot be taken** is greyed as a disabled one is, and says why in
  its title — Manual on the item's bar and on the route page while the pool is out of reach, "pool
  out of reach".
- **One choice of a few** is a segmented row (`blocks/Segmented`), the chosen part filled. It is
  a radio group: one part in the tab order, the arrows moving the choice. Every box, toggle and
  dialog way is 44px tall on a phone and 36px when wide. **Choices that can all be on** are boxes of
  their own (`blocks/Toggle`), filled and ticked when on. **A long choice** is radio rows
  (`blocks/RadioRows`), each with a line saying what it does where it needs one. The wide route form
  draws a choice as [an open question](shell/routing.md#the-route-form-when-wide), which locks to one
  line.
- **An action standing alone in a page**, and every other button, is a beige box (`blocks/Box`),
  red words in it where it is destructive.
- **A band** (`blocks/Band`) heads a group of rows: grey, ruled edge to edge, the display face,
  lower case.
- **A sheet** (`sheets/Sheet`) rises from the foot over a veil on a phone. When wide it is a panel
  at the right, or a dialog in the middle for a quick choice or the route form, rounded for the choice and square for
  the form. It closes by its ×, by `esc` and by a press on the veil.
- **A dialog** (`sheets/Dialog`) is for what needs an answer before anything else: losing changes,
  a delete that loses something. Its first way keeps things as they are and has the focus.
- **The command palette** (`command/CommandPalette`) is a box of its own near the top of the window
  at every width, over the same veil, which no button opens
  ([the command palette](shell/actions.md#the-command-palette)).
- **A sheet, a dialog, the drawer and the command palette give the caret back.** Opened while a field
  has the caret, each hands the field its focus and its caret as it goes, the selection as it was,
  however it is closed. A field that has taken the focus since keeps it, and nothing is given back
  where the field is gone.
- **The page behind any of the four does not scroll**, from when the first opens until the last has
  gone. It stays where it was, its docked bars with it. What is in front scrolls its own content
  alone: a swipe or a wheel past its end, or on the veil, moves nothing, and a tap on the veil still
  closes it.
- **Under way** is the spinner (`marks/Spinner`); **waiting to send** is the dot (`marks/Dot`).

**Type.** Syne, upright, at one weight, for headings, bands and titles; Arimo, which has Arial's
metrics, for everything else. Eight sizes by role: five for everything in a list, and three for one job each.
Both faces are self-hosted from `static/fonts/`, with their licences (SIL OFL 1.1), and served
beside the app, so they are exactly as offline as the app. Each is a Latin subset, and Arimo has a
file more for `←` and `→`, which the subset leaves out. **Faces are asked for in the page's head
and never swapped in**: a fallback laid out first and replaced would move every line on the page
once. **The root does not grow with the screen**: the sizes are the scale, and a wide window spends
its width on the menu and a readable measure, not on bigger type.

**Colour.** Ink on white is the ground. Green means delivered or available and nothing else. Red
means failed, rejected or destructive. Anything under way is grey, with a spinner. Offline is not
a failure, and is said in ink.

**Icons with words.** Every state and every action has words; an icon only supports them, and is
hidden from a reader where a word is beside it. An icon that is a button alone carries its own
label. The set is Carbon, with Tabler's route icon and a few drawn glyphs (a circle and a ticked
circle, refresh, a lock, a cloud struck out), kept as one sprite, `primitives/icon/notemap.svg`,
drawn once into the page so an icon first drawn while the pool is out of reach is there all the
same, and named by role in `primitives/icon/Icon`.

**No dots as separators.** Words or space do the job: "Rejected by Vault in projects/", "todo.md
in Vault".

**Focus is visible**: a 2px ink outline, offset, on whatever has the keyboard's focus.

**The page's width does not depend on its length.** The scrollbar's gutter is kept whether or not
the page scrolls.

**Motion.** Movement says what changed, and never delays a press or the next read; everything is
still under `prefers-reduced-motion`. The transitions the pieces share are in `lib/motion/motion.ts`:
`fromFoot`, a sheet rising its whole height; `fromSide`, a panel or the drawer coming in from its
side; `fade`, the veil behind a sheet or a dialog, the line over a bar; `rise`, a dialog; and
`leave`, a row going out sideways while the rows below close up behind it, half the time each.
**A control fades into its state**: every button, link and option — chosen, taken, pressed,
hovered, the page being read — changes colour over the short duration rather than snapping, a
selected row's tint with it. **A filter's box is the exception**: it changes at once, since the list
it changes is drawn in the frames straight after, and its colours would stand half-way through that
while only its fill went on; and **a segmented choice's fill slides** from the
part it stood under to the one chosen, arriving where it is first drawn rather than sliding there.
**What a read brought never moves**: a page, a re-read, a turned order, the pool's first answer over
the cache. Only a change moves — a decision let go, a capture, an item heard about, a row processed
elsewhere — so the reader's eye goes to the one thing that changed.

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
- The queue is one scrollable, paginated list.
- The route page describes only the chosen destination; the tag line describes, as it opens, every
  destination a trigger tag would ask about.
- The queue's size is the pool's count; no count is invented from what a list has read.
- Tests live beside components and assert what the shell draws, enables and disables — the existing
  suite in `apps/ui` is the floor, not the ceiling.

---

## Prior decisions

- **[The shell is drawn for a phone first, in blocks on three
  surfaces](../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md).** A
  word in the body's face and size is not a control on a phone, wherever it is placed; beige for
  what can be pressed tells it from what is read with no hover and no legend.
- **[The status line is at the foot of the lists, while something is
  true](../adr/0074-the-status-line-is-at-the-foot-of-the-lists-while-something-is-true.md).** A
  line on every surface would stack on every docked bar and spend a row of a phone's height saying
  nothing.
- **[A wide window draws the same views, with a wide form of each
  piece](../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md).** One set
  of views; only the pieces about the screen rather than the content are drawn twice.

- **Skeletons where there is nothing to draw.** *2026-11-23.* Where the cache answers, it draws,
  and nothing changes there. On a phone on a slow link the cold read is the first thing seen and the
  records are never cached, so without a skeleton a list read cold would jump from the mark's one
  line to its rows, and every routed row on the feed would grow a line as its records came. A
  skeleton guessing wrong moves
  the page, so it guesses only shapes that do not vary: a list's rows under a band, an item's first
  lines, and a place's one line. Its grey is the band's.

- **Green is a result, never an intention.** *2026-08-24.* Spending green on what came back —
  delivered, available — leaves it doing one job on every surface, and leaves a control that creates
  something in ink, which is honest, since pressing it has produced nothing yet.
- **Red is spent on failure and destruction, not on structure.** Red that drew lines would stop
  meaning anything; ink carries structure and red is reserved for what has gone wrong or
  cannot be undone.
- **Unreachability is stated once.** Forty rows repeating one global fact is noise; the fact is
  true of the shell, so it lives in the chrome.
- **Pending and refused are drawn differently.** Pending is self-healing and ordinary, refused is
  terminal until a person acts, and painting them alike teaches the reader to ignore both. Pending
  is the quiet dot; a refusal keeps the accent.
- **No count is invented.** A list's pages carry no total, and a number meaning "how much I
  fetched" will be read as "how much is left"; a list says how many it has shown and no more. The
  queue's size is the pool's own count.
- **Semantic tokens.** Role names make a second palette a definition rather than a second design
  pass: dark is each role's other half.
- **Unknown payload types are named, not hidden.** A watched folder or another client can put any
  payload type in the pool; an item that renders as an empty row is worse than one that says what
  it is.

---

## Acceptance criteria

- On the feed read newest first by when processed, routing a row moves it to the head once the
  selection leaves it, and a reload at `/feed?by=processed` reads the same way; the queue's filter
  offers no When processed.
- An unfurl arriving, or failing, moves nothing on the page: the block is the same height asking
  as answered, and its words stand in the same place with a picture as without one.
- While the pool setting `unfurl` is off, or before it has been read, no request to `/v1/unfurl`
  is made and no block is drawn.
- With a sheet, a dialog, the drawer or the command palette open, no swipe or wheel moves the page
  behind it, and the page is where it was once it closes.
- A bare URL typed in prose is a followable link; an email address is not.
- Every surface is legible and operable at 375px wide, and at 900px and wider the same views are
  drawn, only the pieces with a wide form changing.
- A text capture containing a heading or a list renders as a heading or a list, not as its
  characters.
- A capture whose payload type the shell does not know is visible, names its type, and can still be
  tagged, discarded and routed.
- A list drawn from the client's cache is drawn as itself, with nothing above the rows to say so;
  a queue holding three cached rows does not read as a queue nearly drained.
- With the pool out of reach, a list with more to read offers no `Load more` and says in its foot
  why, and offers it again once the pool answers.
- Scrolling the feed, the queue or the log to within a screen of its foot reads the next page
  without a press, and a failed read is not retried until somebody asks.
- Nothing leaves the status line while the pointer is over it or focus is inside it, the notices
  included, and no notice ever has to be dismissed: each goes on its own and stays in the notices.
- The status line is at the foot of the queue, the feed and the log, and only while it has
  something to say: the newest live notice or route in flight in a few words, `N waiting` with the
  dot while this device holds work that has waited a second, and `Offline` while the pool does not
  answer. A page with a docked bar has none. The bell counts, in red, what went wrong since the
  notices were last opened.
- A delivery the pool will retry reads `retrying: …` without the accent; one turned down reads
  `Rejected by` the destination, in its own words, in the accent, and is said once in the red strip
  under the header.
- The notices open on a press on the line, on the bell or on `n`, close on `esc`, `n`, the × or a
  press on the veil, list this session's notices newest first, and list what is in flight; a notice
  that has gone offers nothing.
- A picture captured with the pool out of reach draws the picture, and the same row after the drain
  draws the pool's copy.
- An item carrying only a PDF draws a line with the filename in bold and the size, no media type
  and no rule, and the name downloads it; one carrying words, three pictures and a PDF draws the
  first two pictures above the words, and two lines under them behind a short rule.
- With the daemon unreachable: the status line says `Offline` once, no row repeats it, capture, tagging, editing and discarding remain operable, and what needs the pool reads as
  unavailable rather than as broken.
- A refused operation is distinguishable from a pending one without reading either, is said once
  as a notice, and leaves the outbox.
- With the pool answering the status line says nothing about reachability; out of reach it says
  `Offline`; before the pool has answered or failed to, it says neither.
- An Undo taken from the status line says what it did at once, and the log's copy a poll later
  adds nothing; one taken back on the row, the item or another device leaves no Undo on the line.
- A notice raised while the notices are open slides in at the head of `this session`.
- A notice carrying a path with no break in it stays inside the notices, the line cuts it to fit,
  and both stay inside a 320px screen.
- Putting a trigger tag on an item leaves the status line reading `Routing by` and the template in
  bold, with the seconds left in its window and a working Cancel; `Sending to` the destination once
  the window closes; and a `routed` notice naming the template once the delivery lands, the route
  in flight gone with it.
- The drained queue says `Queue is empty.` once, where the rows were, and not as a notice.
- No surface draws an item's id, nor the source it came through except as a choice in the filter's
  Source band; and no label runs under the value beside it however long the label is.
- Every address this shell builds is a route id checked against the route tree, so a path that no
  longer exists fails `pnpm -r typecheck` rather than a click.
- No component in `apps/ui` names a colour; every colour comes from a token role defined in
  `styles/tokens.css`, and switching the palette requires no change to a component.
