# Spec: The web shell — routing an item

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### The quick route

*Added 2026-11-13 ([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)).*
**Routing starts in a sheet**, titled `route`, a dialog in the middle when wide. It names the item
by its first words, then lists the templates whose destination is still offered, each a row with
an icon for what it files into (a note for one that appends, a folder, a cloud, a board), its name,
and where it files — `todo.md in Vault`. **A template that asks nothing routes on its Route.** One
that asks ([ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))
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

**A route made from it is in its window at once** ([below](../shell.md#the-status-line)): drawn on the line,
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

### The process surface

*Amended 2026-11-13 ([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)): the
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


*Redrawn 2026-09-14 ([ADR 46](../../adr/0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md)).
What was here — the composer as a modal over the register, its chrome, its two columns and its
measure — is superseded; the rules that outlived the modal are folded in below.*

**Processing has two tiers.** The quick tier is on the row ([Actions](actions.md#actions)): `manual`,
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
capture's attachments above them as [Content](../shell.md#content) draws them. Under the words, while not editing, a block per link they name *(2026-09-24;
[Content](../shell.md#content))*. `edit`, `e`, or on a phone a double tap on the words opens editing: the words become a
ruled box with the caret in it, `restore` puts them back and a bold `done` closes the
box, `edit` being hidden meanwhile. **The edited words are this delivery's alone** — the record's
`content` exactly as the modal's rewrite was ([ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md)):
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
([ADR 35](../../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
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
[ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*, under the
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
([the row](row.md#the-row)), where the queue's order puts it. From a field, the first `esc` leaves the field.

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
([client.md](../client.md#the-outbox)); what changed is where the shell says so.

### The place is one line you type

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
([ADR 31](../../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)). Because it is read
rather than chosen, **`do` is not a step here**: the capability is settled, and the line is what
changes it. **`⌘/ctrl+⇧⏎` writes a new name beside a taken one into the line** *(amended
2026-10-16; as `⇧⏎` it committed, storing `create`, the capability that refuses a taken name)* —
the name the adapter would give a second note there — and commits nothing, so the row reads `+`
and is routed as any line is. What is stored is then `create-or-append` under a name that was free
when it was drawn, so a note made under that name before the delivery is added to. A blank leaf is
not a gap: the name the note would get is shown before committing, derived by the same code the
adapter will run. A derived name is never appended to *(amended 2026-11-01,
[ADR 68](../../adr/0068-a-derived-note-name-is-a-short-slug-and-is-never-appended-to.md))*: where it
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
[ADR 55](../../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md); until then a lookup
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
[ADR 62](../../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md))*. A field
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
[ADR 61](../../adr/0061-a-conversion-is-a-named-argument-a-kind-publishes.md))*. The markdown kinds'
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
[ADR 57](../../adr/0057-a-capture-can-be-routed-as-its-attachments-alone.md))*. Where the chosen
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
([ADR 59](../../adr/0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md)), which is
also what makes `do` a question on a board at all — one capability was never asked about. One
already taken stays offered, a template having taken it. **The template form draws the same
`output` row after `destination`** wherever the
destination declares such a capability, whatever item it will meet, and leaves that capability out
of `action`; while `attachments only` is taken, `action` is not drawn, there being nothing else it
could be, and `everything` gives back the action held before.

**The words a delivery carries sit above `would write`** *(added 2026-09-10,
[ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md))*. A `words` row in the right column,
directly above the preview, so what is being sent reads above what it becomes and rewriting and
previewing are one loop. It draws the capture, and `rewrite` opens those words for typing. A
`Labelled` rather than a `Group`: the right column is terse rows beside the decision, and the
decision is the line in the left one.

**`rewrite` is not `edit`, and the two words are the whole defence.** The row's `edit` rewrites the
capture in place, permanently, for the feed and every later route
([ADR 21](../../adr/0021-an-item-is-editable-until-it-is-processed.md)). `rewrite` is this delivery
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
([ADR 33](../../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)), and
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
