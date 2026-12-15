# Spec: The web shell

**Status**: Implemented
**Last updated**: 2026-12-12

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
  ([below](shell/row.md#an-item-has-an-address)).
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

The surfaces each have a spec of their own, under [`shell/`](shell/):
[capture](shell/capture.md), [the row and the item](shell/row.md),
[routing an item](shell/routing.md), [actions and batch](shell/actions.md),
[tagging](shell/tagging.md), [settings](shell/settings.md) and [the log](shell/log.md). This one holds
what every surface shares.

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
and has no count to mislead ([above](shell/row.md#an-item-has-an-address)).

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
  as a row leaving a filtered list is held ([Tags, and a filter](shell/row.md#tags-and-a-filter)), so a decision
  does not snatch the row out from under the person making it.
- **An undo waits for the pool.** Undiscarding or cancelling a delivery moves the row back only
  once the pool says where to, and the row stays put until then.
- **Read by day, the headings head the day each row was processed**, which is the order the list is
  in, and **a row's stamp stays its capture time** *(2026-10-21)*. So a row under today's heading
  may say `07:02` and mean a week ago; its stamp names the whole capture instant to assistive
  technology, as it always has. A day heading goes before the first row processed
  that day.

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
**`show link previews`** in [Pool settings](shell/settings.md#settings) — decides it for every device at once, and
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
[plan](../plans/done/offline-first-start.md))*. Its capture page is open behind the sign-in, and says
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
[the phone-first plan](../plans/done/phone-first-shell.md) lands.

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
  [shell-redesign](../plans/done/shell-redesign.md).* It inherited the two-column layout because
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
  [client-minted-assets-and-health](../plans/done/client-minted-assets-and-health.md); the client has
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
      still on every frame. ([plan](../plans/done/live-arrivals.md))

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
