# Spec: The web shell — routing an item

**Status**: Implemented
**Last updated**: 2026-12-31

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### The quick route

**Routing starts over the list**
([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 90](../../adr/0090-a-wide-window-routes-by-one-form-in-two-places-walked-by-the-keys.md)),
titled `route` and naming the item by its first words. **When wide it is a box** in the middle
holding [the route form](#the-route-form-when-wide), where a route is made by a template or by hand,
with **Open as a page** beside Route at its foot. It is one box however it is opened: `r`, a row's
Route, or Route in the command palette. Once the route is made the box goes, and the row stands in
its place saying where the item is going. With the pool out of reach the box says so over the form,
whose templates and destinations stay drawn and cannot be taken. A window made narrow while the box
is open keeps it.

**On a phone it is a sheet of templates**, those whose
destination is still offered, each a row with an icon for what it files into (a note for one that
appends, else the icon of its destination kind's form), its name, and where it files — `todo.md in
Vault`. **A destination is drawn by what its kind says**, read from the kinds the client caches, so
the sheet draws each one's icon with the daemon stopped. Each form has an icon of its own: a folder
for `folder`, a cloud for `remote-folder`, a grid for `board`, a link for `bookmarks`. A kind the
client has not read is drawn as a file. **A
template that asks nothing routes on its Route.** One that asks
([ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)) opens in
place and asks it: the destination's answers as rows, which move on as they are tapped, the last of
them routing, and a line for a typed answer with Next, which says **Route** on the last question.
**More options** leads to the route page, `/items/{id}/process`. With no templates it says
`No templates yet. More options picks a destination.`; with the pool out of reach it says so, and
its templates stay drawn and cannot be pressed.

**It is reached** from the item's Route, from a row's Route under the pointer when wide, by **a
swipe left on a row** on a phone — the row following the finger, and a swipe that starts within
24px of either edge left to the system's back gesture — and with `r` wherever an item is in hand.
**What the swipe uncovers is the route**: the route mark over the word `Route`, as the shelf's
buttons are drawn, on the grey `off` behind the row, turning ink once the swipe has gone far enough
to open it.

**A queue row swiped right stands open on Manual and Discard**, two buttons behind it, Discard in
red. A tap on either acts at once, with `undo` on the status line as from the item; a tap on the row
or on another, a scroll, a swipe of another row, holding the row to select it, or leaving the queue
puts it back and opens nothing; from an open row a drag left only puts it back, never as far as the
route. Buttons rather than a second, longer swipe: two actions told apart by how far a finger went
are taken by mistake. The feed swipes left only, its rows not all still to be decided. **An index
line swipes as a row does, unselected**: left to the route, and on the queue right onto Manual and
Discard. A line is one row of words tall, so what it uncovers is said by icon alone, each 56px wide,
the shelf 112px; the row's own keep their words. **A touch is a swipe or a scroll, decided once**:
nothing moves until the finger has gone 10px, and a move further sideways than up or down is a
swipe — the same split the browser makes, which scrolls a row only up and down, so every touch
moves the row or the list and none moves nothing. Anything else is the list's scroll, and the row
stays still until the finger lifts, however it drifts after, so scrolling the queue never moves a
row. **The row follows from where the swipe was told apart**, not from where the finger came down,
so it sets off from rest rather than jumping the 10px it waited. **Let go, it glides to rest**,
setting out at the speed the finger left it at and slowing into place, on `--ease-glide`; what it
uncovered stays drawn under it until it is home. **A flick does what a full swipe would**: a swipe
of at least 30px, released at 0.6px/ms or more in the way it went, opens the route or the shelf, or
puts an open row back. A swipe slowed or pulled back before it is let go is no flick. `process` is
the quick route's command; the route page is reached through the sheet's More options, or the box's
Open as a page.

**A route made from it is in its window at once** ([below](../shell.md#the-status-line)): drawn on
the line, and on its row.

**A route in its window keeps its row**, by hand or by trigger tag. The pool has already taken the
item off the queue, so the row is drawn from the client's copy of it, at its place in the order,
with a box-grey line: the spinner, `Routing by **Todo**, list Next`, the seconds left, and
**Cancel** (not offline), which `x` takes on the selected row: with several routes in their windows it
opens the command palette on them, to pick which. **Each route in its window has a line of its own**: two trigger tags on
one item are two lines, oldest first, each with its Cancel. Cancelled, it is work again and stays.
When the window closes the row **slides out sideways and the rows below close up**; the line goes on
saying the delivery's next step, `Sending to Vault`, until it lands. A template's route is said on
the line by its answers alone, never by a file name it made. **A reload does not lose a window**: on
start the shell reads the log for windows still open and counts those whose records are pending, so
the row, the line and Cancel come back; the row is read from the pool where the list never held it.

**The row is the item as the shell holds it now**, so a tag put on it in its window — a second
trigger tag, most often — is drawn on it and in its tag sheet. **And the row is kept while its route
is made**: from the moment a route by hand is asked for, or a trigger tag is put on it or sent with
it, however long the outbox takes to send it, until the shell has named the route — which it does
once the trigger tag itself has been answered, whatever else on the item is still to send. The pool
takes the item off the queue first, and a row dropped meanwhile and drawn again would shut whatever
was open on it, its tag sheet among them, and a capture sent with a trigger tag would be gone before
its window began. A tag that fired nothing lets the row go. **Only the queue's own work comes
back**: once a row has left, its window closed and the row let go, the queue forgets it, so an item
routed again later — from the feed, from its own page — is not drawn on the queue in its new window.
A row still selected when its window closes is not let go, and a route made on it then keeps it as
the first did.

**An item edited inside its window is amended**, not revised, the pool having tried nothing yet:
the edit carries no sealed line until the window closes, and the delivery carries the words as
saved. A save that reaches the pool after the delivery was claimed is a revision, and the item page
follows it there ([An item has an address](row.md#an-item-has-an-address)).

### Manual

**Manual asks two things: where it went, and a note.** Where it is asked depends on the width and
on where Manual was pressed.

**When wide, on a row and on the item, Manual opens in place**, where the mark's record line will
stand: on a row after its tags, below any record lines it already has; on the item under its
records box and what is said about them. That is `m` on the selected row
or index line, a queue row's hover Manual, and the item's own Manual and `m`. A hover Manual on a
row not selected selects it first, so the row is held with its record line once marked. **Everywhere
else Manual opens the quick route sheet in its Manual mode**: on a phone whatever opened it, and from
the route page. A batch has a sheet of its own holding the same two fields
([Marking rows for a batch](actions.md#marking-rows-for-a-batch)). The sheet is titled `manual`,
the item's words at its head, and on a phone as tall as a sheet goes, so the offer has room and the
sheet does not grow as it arrives.

In place the two fields are one line in a box the size of a route in its window's on a row
([The quick route](#the-quick-route)), the box grey with its edge in ink while the caret is in it:
the check icon, where it went, narrow while it is typed into, and the note beside it taking the
rest, wrapping under the place where there is not room for both. The place line's placeholder is
`Destination` and the note's `Note (optional)`. Their labels are read by a screen reader and not
drawn. The row grows into the box as the rest of its changes do, and the offer hangs once it has.
The caret starts on where it went, in place always, and in the sheet except on a phone opened by
a tap, where the caret would raise the keyboard over the offer.

**Where it went is one line** with an offer under it, a listbox walked by the arrows: the
destinations that are not retired, then the words earlier marks gave, most used first
([`GET /v1/marks/words`](../http-v1.md#marking-an-item-processed)), each narrowed by the line as it
is typed. Words typed that nothing in the offer spells are offered as **your words**, after the
close matches and before the loose ones. Each walk brings the walked row into view. In the sheet
the offer stands in the flow; in place it hangs over what is beneath, as a tag line's does
([Offer](../../../CONTEXT.md)). `⏎` or `⇥` takes the marked row, or by hand where nothing is
marked, and moves to the note. Taken, the line folds: in the sheet to what it said with `change`;
in place to what the record line will say, `Manual` where it was by hand, only as wide as that,
with the note sliding along to stand right beside it; pressing it gives the line back, and the
note slides back. In place the offer's rows read as a tag line's do, in body ink, not the box's
grey. `ctrl`/`cmd` `⏎` marks from the line, taking what is marked. **`⏎` in the note marks
it**, and so does **Mark** at the sheet's foot. A note left empty is none.

**In place, `esc` in either field closes them and marks nothing**, and the row stays selected; a
second `esc` lets the row go. The caret leaving both fields closes them too, as a tag line closes,
and so does the row losing the selection. Moving between the two with `⇥` and `⇧⇥` is not leaving.
In the sheet, `esc` closes the sheet.

Marking calls the pool at once, and the status line says `manual` with `undo`
([Actions](actions.md#actions)); in place, the held row's record line then reads where it went and
the note, ending in Undo. Refused — a destination retired meanwhile — the sheet or the fields stay
open as they were typed, saying why: in the sheet at its head, in place under the fields. While the
pool is out of reach they say so in the same place, and nothing can be marked.

**Change**, on a mark's record page, opens the same sheet titled `change manual`, holding what the
mark says, the caret in the note where it said a place and on the line where it was by hand, and
**Save** amends it: the status line says `manual changed`.

### The process surface

**The route page**, `/items/{id}/process`, is where a route is made beside the whole item, reached from the quick
route's More options, or Open as a page when wide
([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md),
[ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md),
[ADR 90](../../adr/0090-a-wide-window-routes-by-one-form-in-two-places-walked-by-the-keys.md)).
**Below 900px its steps come one at a time** — where (templates, then destinations), how where the
destination offers a choice of output, action or shape, the place where a template does not fix it,
then the check (the facts, the tags, and the preview under the band **body**, since it can be
edited) — each taking the screen, with a bar docked at the foot: **Back**, and **Next**, or
**Route** at the check, dashed with the reason over the bar until there is something to send
(`Pick a destination, and where in it, to route.`, or `Answer “list” to route.`). Picking where
moves on by itself, and **the system's back takes a step back** before it leaves the page, where the browser lets a page
hear it (`CloseWatcher`); elsewhere back leaves the page. **At
900px and wider it is one surface**: the item, whole, on the left with **Discard** and **Manual** at
its foot, and [the route form](#the-route-form-when-wide) on the right, with Route at its foot.
**Steps, the check and the folded rows below are a phone's**; what a question means, what it offers
and what is sent are the same at every width.

**The header** says which step of how many on a phone (`where  1 of 4`), with the item's time and
first words under it. A template's questions are steps of their own (`question  2 of 3`), whose
answers move on as they are tapped; a typed answer has **Next**. **On a phone Next is on a step where something is typed, that holds more
than one choice, or whose one choice holds a value**: a typed answer, the place line, a field typed
in or browsed, a how step with more than one choice, a place step with more than one field, and a
step of a single pick — a how step of one segmented row, a place step of one field drawn as rows —
once it holds a value, its default or a pick. A single pick still moves on as it is pressed, though
not as the arrows move it; a pick on a step that held more than one choice stays on the step, even
where it leaves one. A place step with nothing to ask keeps Next, having nothing to pick. **A picked template or
destination folds to one row** with its icon, its name, a line under it — `template: todo.md in
Vault`, or `destination, 14 routed, last today`, read off the places the pool remembers for it — and
**Change**, which gives the line and the bands back. **How** holds the output (Everything or
Attachments only), the action where the kind offers a choice, and every short choice of shape as a
segmented row, the default drawn as picked. **Place** holds the line or the fields, and the folder
mode as radio rows under `if the folder is missing` — **Make it** or **Must exist**, each with a
line saying what it does — only where the place is a new note in a folder. The line's tree is ruled
rows, a folder or a note icon beside each name, the one walked to filled, a note to be made marked
`+`, and the note appended to saying `append here`.

**The check** lists the decision's facts in the one vocabulary — destination, template, action, the
place, shape, if missing — each opening the step that set it where there is one (an action with no how
step, and a template's shape and folder mode, open nothing). A place
a template fixed says `set by Todo; change it for this route`, and changing it carries the route on
by hand. Under the facts, the band **tags**, holding the item's own tags and saying they are the
item's (`The item's own tags: a change here is a change to the item.`), and the band **body**: the
preview, **as it will be written**, with **Edit** under it for the words this route alone carries.

**After routing** the steps, or the form, give way to **the routed state**, titled `routed`: the facts, a state
row saying where the route stands (in its window with the seconds to cancel, sending, waiting for
the destination, delivered, or rejected in the destination's words), and **and then**: Route it
somewhere else too, Save this as a template (for a route made by hand), Open the item. The three are commands too, by `r`,
by name in the command palette, and by `o`. When wide,
the item's Discard and Manual go. The bar is **Cancel** while the window is open or the pool is
retrying, and **Next item**. **When wide the form stays as it stood**: the answers, the tags, the words and what will be written are where they were, the answers only read now, and nothing moves as Route is pressed. Under them come the state and what may follow, as lines of the same form, the state held in view at the foot of a form taller than its room, and Cancel and Next item stand in the bar where Route did. The keys walk those lines, `j` and `k` or the arrows, from the state on to Next item, and `⏎` takes the one stood on. The person stands on the state first, where `⏎` does nothing, so a second press moves nothing on. A delivery turned down is said there in red, in the destination's words. **Cancel inside the window goes back into the steps**: it calls the
route off and returns to the check, or to the form standing on Route, holding the decision as it was
sent, every fact as it stood, so it can be changed and routed again; `cancel` beside the item's line when wide does the same while the
routed state stands. Once the window has closed and the pool is retrying, the decision has reached
the pool and there is no step to go back to: Cancel calls the route off, and the routed state stays.
**A route called off however it was** — here, on the status line, on the item's line, on another
device — has its state row say `Routing cancelled` while the routed state stands. Only a route made on this page, its routed state still
drawn, goes back into the steps; one made on the quick route or by a trigger tag is cancelled where
it is said, and Route it somewhere else too lets go of the decision it sent.
The steps are not entries in history, so back after routing leaves for where the route began. **×
does the same**: it goes back to where the route began rather than pushing the queue, and Next item
replaces the routed page in history; opened at its address, × replaces it with the queue. Nothing
comes back selected. `[` and `]` are entries of their own, as Previous and Next on the item are,
and × goes back past every one of them to where the route began, not to the item stepped from.

**Processing has two tiers.** The quick tier needs no destination argument: Manual and Discard on
the item and on a swiped row ([Actions](actions.md#actions)), and a template from the quick route.
The deep tier is a route by hand: the route page, and the same form in the quick route's box when
wide.

**When wide, the item is drawn whole** on the left. First its stamp; **beside it, where the item has gone already** — one line, the records as the item's routing names them, cut where the line runs
out and whole in its title. It is a fact about the item rather than the decision, and it is drawn where the steps'
scrolling cannot take it out of view, so a second route is made knowing the first. It is read again
after every route, and when a record on it lands. **The route just made here offers `cancel` beside
the line** while the status line's route in flight would — in its window, and once the pool is
retrying it, not while the delivery is attempted — until it lands; then the line reads where it
went. Under that, the capture's pictures, the words at the prose measure, its other files, and a
block per link the words name ([Content](../shell.md#content)). On a phone the item is not drawn
beside the steps; the header names it.

**`e`, or Edit under the preview, opens the words for this route** — when wide, the form's `words`
line: a box holding
them, with **Restore**, which puts the capture's words back, and **Use these words**, which closes
the box. On a phone `e` goes to the check. The item on the left reads the words as they are edited.
**The edited words are this delivery's alone** — the record's `content`
([ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md)): the item is never changed, words
nobody changed carry nothing, and wanting the fix everywhere is wanting the item's Edit.

**Where is one line that narrows the bands under it** as it is typed, `Find a template or a
destination`: `templates`, each with where it files under its name and a mark where it asks
something; `destinations`; and `other` — **Manual**, `Processed by hand`, and
**Discard** in red. When wide, Manual and Discard are at the foot of the item instead, and the first
two are the groups under the form's first line. The line does not take the caret on a phone, where it
would raise the keyboard over the bands. **A
disabled destination is not in the band**: disabling one is saying it is not somewhere to route to,
and it is not about the item, so leaving it out does not make the list change shape by what
happened to the item. The bands narrow together by the one matching rule every line uses; the one
entry the line has narrowed to is drawn bold and `⏎` or `⇥` takes it. Where several match, `⇥`
**turns the line through their names**, each press writing the next and the last wrapping back to
what was typed, the bands staying narrowed by what was typed; `⏎` takes the one the line holds, and
typing anything else narrows afresh. An ambiguous line `⇥` has not turned takes nothing, and `⇥` on
an empty line leaves it. Typing is an accelerator: the bands are the way in for a pointer and for somebody who does
not know the names. **Taken, it leaves the line** and folds to its row with Change. Backspacing past
the head of an empty place line does what Change does. A destination is described only once it is
taken. **A late answer is dropped**: a destination's description, what a template resolves to, or
a refusal of either, that lands after it was let go changes nothing about what is picked, and what
was picked since stays picked. A late refusal is still drawn beside what it refused, unless a later
asking of the same one has been answered since. **One that refuses while it is picked is let go**, a template into it too, and its row says why in its line's
place and cannot be taken as it stands (`unusable — nothing here speaks the kanban kind`); on a phone, which has
moved on from where by then, the page goes back to where to say it. Taking the
same template or destination again is a new taking, and an answer to the one before is dropped too.

**One that was refused can be tried again where it is**: **Check again** stands beside its row
in the phone's list, reached by a press or by tab, and on the row in the wide form, where a press of the
row or `⏎` on it takes it. It is the same as taking it for the first time. The
destination is asked afresh, with the asking mark each step has while it waits. Answered, it is
picked and the steps go on, and no row says the refusal any more; refused again, the row says the
new reason and offers it still. It is offered where asking can help: not on a template whose
destination was deleted or disabled, not while the pool is out of reach, and not where no kind the
pool speaks is the destination's. A kind the shell has not read the list of is offered it, since it
cannot tell.

**Discard acts at once, and Manual once its sheet is answered** ([Manual](#manual)), as they do on
the item: the status line saying `manual` or `discarded` with `undo`, and the page moving on. Manual is drawn unavailable while the
pool is out of reach or where the item is already marked, Discard where it is already discarded —
each saying why and staying in its place, since a list that changes shape according to what has
happened to the item is one a person cannot learn.

**Routing templates are the first band.** A template is a decision somebody already made, and
offering it first puts the shortest route to a finished decision first. **Taking one asks the pool
what it resolves to** for this item — the expanded place, `research/2026-09-07.md`, not
`research/{{captured_at}}.md` — the pool owning the expander
([ADR 35](../../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
Its steps are then where, its questions, and the check, which reads back what it resolved to. **A
place it fixed is changed from the check**, for this route alone: that opens how and place as a
destination chosen directly has them, holding the resolved values. **A template is where a decision
starts, not a form that refuses to be corrected**: what commits is the decision it became — the
template where nothing it fixed was changed, the destination and arguments where something was.
Which of the two went is read off whether anything changed. **A template applied here carries its
trigger tag onto the item**, after the route, so an item filed by a template carries the same
classification whichever way the template was reached; a decision the person corrected is their own
and takes no tag; cancelled, the tag comes back off. **Cancelling takes the tag back first**: one the
client has not sent leaves the outbox unsent, and one already on its way is let land before the
route is called off, since a tag reaching the pool after the record is gone would find nothing to
absorb it and file the item again. **A template that cannot apply is drawn with its reason and not
removed** — its destination deleted (`its destination was deleted`) or disabled
(`its destination is disabled`), what the pool said when the template was taken, or what its
destination said when it refused, whichever way that was asked: **a destination's refusal is drawn on
every template into it**. A template is the person's own decision, and hiding it because of a setting elsewhere is the worse
surprise. Never a pattern: expansion is statically total.

**A taken template that asks for something asks it in steps of its own**
([ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)), one per
question, each under a band with the question's label: the destination's answers as rows, the
default it resolved with picked, and a line for a typed answer where the answers are not a fixed
set. The wide form asks the same as questions of its own, each opened though its default would answer it.
Route
waits until each holds a value, and commits as the template with them: changing what it asks is
applying it, and only correcting what it fixed makes the decision the person's own.

**The route's tags offer no trigger tag**, on the check or in the form. A trigger tag is a way to
route, and a route already
has one: where offers the templates. The offer leaves out every tag a template declares, whether or
not anything has carried it, and a trigger tag typed in **takes its template** in where, as choosing
it there would: nothing is tagged and nothing routes until the decision is committed. A tag under
`route/` that no template declares is ordinary and offered. Which tags a template declares is read
from the templates the shell holds, so one made elsewhere and not yet loaded is taken as ordinary
and fires. A trigger tag the item carries is drawn as it is everywhere, inert while its record
stands. The row's chooser and the capture box offer trigger tags. Any other tag taken here goes to
the pool through the outbox on its own, and a route that then fails leaves it applied.

**The preview is asked for as soon as the destination and its required arguments are settled**,
and again whenever they or the words change, once the typing has settled. Until then the band says
`Shown once the place is settled.`; the wide form draws nothing there until then. It is a block
holding the first five lines of what the
destination would write, `more ▾` at its foot expanding to all of it; while the next answer is in
flight the last one stays up, and one that resolves after the decision moved on is dropped. **The
capture's picture stands above what would be written**, as a delivered record's block draws it, and
a preview whose words are blank draws the picture and the destination's note alone — an are.na
block that is the picture writes no words about it. A destination that offers no preview draws the
block with `no preview for this destination`; one that cannot be reached, `out of reach` — neither
in the alarm, neither being a failure of the decision. Nothing says who writes. **The block is never
less than five lines tall, from before it holds anything**: it is drawn when the preview is asked
for, with the asking mark on the first of those lines, so an answer of five lines or fewer landing
moves nothing under it, and one that says there is no preview keeps the room too. While a later answer
is awaited over one that is up, the mark stands at the end of the head line instead. **A preview is
awaited from the keystroke, not from the request**: the settling wait is a wait on the preview too,
and what is up meanwhile answers a decision that no longer stands. So the mark starts when the
decision changes, is drawn after the mark's own 250ms like any other wait, and goes when the answer
for the decision as it stands lands.

**The block's own head names the destination and the full place, bold** —
`Obsidian vault / research/2026-09-13.md`, above the content and ruled under it: the preview says
what would be written, and the head line says where, so the two facts a person wants out of this
block sit together rather than one of them living only in the place step.

**While a route is asked, Route carries the working mark** in place, and nothing else is drawn for
it: the line under the check is a failure's alone. **While a template resolves**, the asking mark
stands under its row in where, and a phone stays there until it has; **while the chosen destination
describes itself**, the place step holds the asking mark, naming the destination once it is slow to
answer.

**After Manual or Discard the page moves on to the next item on the queue**, in the queue's order,
and returns to the queue when there is none. The next item rises into the page, as it does on `[`
and `]`. That is what a queue worked from one end is; single-capture mode is not a separate feature.
The queue is read a page at a time, so where the item was the last row held the next page is read
before the queue is declared empty, and an item that was never on the queue — reached from the
feed — goes on from its top. **A route does not move on**: the routed state stands, so a second
destination is one more decision away (Route it somewhere else too), and Next item is what moves
on. The status line says what happened, with the way to the item it was about.

**The keyboard on the page**: the form's keys ([below](#the-route-form-when-wide)), and beside them
`e` edit, `esc` back, `⌘/ctrl+⏎` route, `[` and `]` the previous and
next item on the queue, walking it in its current order without deciding anything. `D` discards and
`m` opens Manual, until the item is routed here; from then on `]` is Next item. No double
tap or double click on the item's words edits them here, at any width: the item page is where words
are edited, and `e` is the way in from this one. Only
`⌘/ctrl+⏎` fires while a field has the caret, the decision being finished there and reaching for the
mouse to send it being the gesture this page exists to spare. `esc` in a field leaves the field, and
the next one leaves the page; while the words are being edited, `esc` closes the box. **A place
line on a phone or in the template form is the exception**: `esc` there steps back one segment — the half-typed name if there is one,
the last folder taken otherwise, so `seeded/new` becomes `seeded/` and then empty — and only on an
empty line is it the field's own, as it is while a composition is under way. **Every way off the
page asks before leaving where something was entered** since it opened or last routed — ×, `esc`,
`[` and `]`, the menu, a link, and the system's back on the first step — through the one guard
an edit with changes is asked about through, and Leave goes the way that was taken, `[` and `]` as
steps along the queue and × back past them. Reloading or closing the tab asks in the browser's
words, as it does for an edit, and a newer build waits to load until the route is sent or left. What
is asked about is a destination or template chosen, or the words rewritten, and with them any
argument, since a destination chosen is already a decision begun. It asks _Leave without routing?_ in the one dialog every question is asked in, with
`The route begun here is not sent.`: **Leave**, in the alarm, goes and drops what was entered;
**Stay**, `esc` or a press outside returns with everything as it was. Nothing entered leaves at
once. Tags are not part of it, being applied to the pool when taken. A decision made — Manual,
Discard, a template's tag, or Next item after routing — moves on without asking, having lost
nothing.

**The page opens with the pool out of reach.** A page that refused to would be a queue that cannot
be drained offline, and discarding is precisely the gesture that survives, replaying from the
outbox. So every destination and template, and Manual, are drawn unavailable with the reason,
`pool out of reach` (or, for a template whose destination is deleted or disabled, that reason),
and Discard is live. Routing and marking processed still reach the pool or do
not happen ([client.md](../client.md#the-outbox)); what differs is where the shell says so.

### The route form, when wide

([ADR 90](../../adr/0090-a-wide-window-routes-by-one-form-in-two-places-walked-by-the-keys.md).)

**A route is decided as one stack of questions**, asked from the top down and ending on Route, the
same form in the quick route's box and on the route page. Under the questions stand the item's
**tags**, the **words** this route carries, and **what will be written**.

**One question is open at a time**, drawn as one box: its line, or what it asks where it is a choice,
and under that the rows it offers, each with the icon of what it is. **`⏎` takes the marked row**,
which is beige and bold; the question locks and the next one opens. A **locked answer** is one plain
line, its label beside its value. It stays locked until the person goes to it and presses `⏎`, or
presses it with the pointer, and left again unanswered it keeps what it said.

**The questions, in order**: where, the action where the destination offers a choice, the place, the
heading, first or last, whether to make a folder that is not there, each choice of shape, and what
goes along. Only those the decision asks are drawn. A question that comes of another's answer waits
for it: a heading for its note, and everything about how it is written for where it goes. **Each is
opened once on the way down**, and after that only by going to it. **A choice with a default is not
asked on the way down**: it stands as an answered line on its default, and the way down goes past it to
the next question or to Route. A person who wants another goes to it. A choice with none is asked. **Two
things are asked though they have a default**: whether to make a folder that is not there, which is
where a mistyped folder is caught, and whatever a taken template asks for, since asking each time is what
it says to do. Each opens on its default, marked or already typed, so `⏎` alone takes it.

**Route waits for what to do about a folder that is not there**, its default being no answer until it is
taken, whether the folder is a note's or the attachments' alone. So no way of routing by hand makes one
unasked. Said once, it holds for that folder, whatever the note in it is called; another that is not there
is asked about anew, from the default. Where the destination cannot list its places nobody knows, and it
is not asked.

**Route taken before the folder has been looked for waits for it**, with the asking mark over it, and
then goes on: it routes where the folder is there, asks where it is not, and routes where no list can be
had. This is so for the place a template filled in and for a folder typed by hand. A note typed by hand
is no row to take before its folder is listed. Anything done elsewhere in the form meanwhile, or leaving
it, calls the route off.

**A template that asks for the place is asked about its folder as a route by hand is**, where the template
would make it, the place filled in and left as it stood included. Made, the route is still the template's;
said to have to be there, it is the person's own, since that corrects what the template fixed. A template
that requires its folder is not asked, and neither is one whose place is fixed, which nobody typed.

**An answer that changes what follows** drops what no longer applies, such as a heading of another note,
which is asked again. The rest stays, and so does whatever a template fixed. Taking another template or destination starts over.

**A person is in a line, or in the keys.** The caret opens in the first question's line. In a line,
letters are typed, `↑` and `↓` walk its rows round the ends, `⏎` and `⇥` take the marked row, `⇧⇥` goes
back a question, and **`esc` leaves it at once** for the keys. In the keys:

- `j`, `k` and the arrows walk the rows of an open line and, past either end, the questions. In an open
  choice they stay inside it, round its ends.
- `⏎` takes the marked row, opens what is stood on, or presses Route. `/` puts the caret in the line.
- `h`, `←` and `⌫` go **one step back**: up a folder, standing on the folder left; or what was typed is
  cleared; or the question before opens on its answer. On the first question they do nothing. `⌫` does
  the same in a line that is empty, and held down it stops there. Going back drops no answer.
- `l` and `→` go into the folder stood on.
- `esc` leaves an open choice as it was, and otherwise leaves the surface, asking first where a route is
  begun. **Stay** puts the focus back where the person stood.
- `t` opens the line a tag is added in, before the route and after it. `e` opens the words, and in the
  box `o` opens the form as a page.

**The letters, `/` and `⏎` in the keys follow [Keyboard shortcuts](settings.md#settings)**, changed or
taken away there. The arrows, `⌫`, `esc`, `⌘/ctrl+⏎` and every key in a line stay as they are, but an
arrow or `⌫` chosen for something the form does is that here.

Everything the form draws is square, the box with it; its buttons, its tags and their line keep the
shell's rounding.

**`⌘/ctrl+⏎` routes from anywhere**, in a line too. What is open is answered first by the marked row,
where it is a choice or where something was typed or walked to. On a folder, which is not an answer, it
goes into it as `⏎` does, and routes nothing. With a question still unanswered it opens that one instead,
so a new note in a folder that is not there stops at the folder, and a second press makes it and routes.
Route pressed with the pointer does the same.

**A key held down is one press.** `⏎`, `⌘/ctrl+⏎`, `⇥` and a key chosen for taking a row answer one
question and stop there, so none runs down through the next ones or routes unseen. In the words `⏎` goes
on making lines.

**The cursor is the focus.** An ink outline is where the person stands, on a question or on Route, and
the page's focus is there, so a screen reader follows the walk and a press of the pointer moves it. A
route begun with the pointer goes on with the keys from the question it was in. Rows that arrive late
do not move the marked one, and an answer that arrives after the person went elsewhere does not
bring them back.

**Where** offers the templates and then the destinations under one line, each found by its name, with
where it files or its kind. One that cannot be taken is greyed, says why, and is passed over. One that
was refused and can be tried again says why with **Check again** beside it, and is taken as any other
row. Refused as it was picked, it is the marked one, so its reason is in view and `⏎` asks it again. Once
something is typed, one that was not refused is marked first. A template's own questions follow. A place it fixed is a locked line, and opening it changes it for this
route alone.

**The place is walked one folder at a time**, under the path in its line: the folders there, its notes,
each `append here`, and **a new note**, named as the delivery would name it and saying when its folder
is new too. In a folder with nothing typed the new note comes first; elsewhere what is there does. What
is typed narrows the rows, `/` goes into a folder, and `⌫` at a `/` takes the whole folder off. A name
the folder already holds is offered as an append, and typing nothing more offers a name that is free.
A place routed to before is the line's greyed end, as [below](#the-place-is-one-line-you-type), taken by
`→`. A place that is a folder offers the one stood in, `into this folder`, before those inside it. Where a
template asks for the place, the top alone is no answer: a new note there is given by its name, and
no row takes the top as a folder. A
destination that cannot list its places says so, and what is typed is taken as it stands. So too in one
folder that is there and cannot be listed.

**A listed field offers what the destination lists**, narrowed as it is typed, and what is typed where no
row says it: `a new heading`, or `as typed`. A field that may be left empty offers that first, a heading
as `the whole note`. A list that cannot be had says why.

**What will be written** is drawn once nothing needed is unanswered: a grey block with no edge, naming
the destination and the place. **Route is dashed until then**, with nothing beside it saying why: the form above it shows what is unanswered. A screen reader hears it as unavailable, and pressed it opens the first question it waits for. What the form cannot show is said in the form: the pool out of reach, a destination's refusal, a route refused, or a destination nothing can be routed to.

**Open as a page takes the answers along**, the words and where the person stood included, and asks
nothing on the way.

### The place is one line you type

This is the line as a phone's place step and the template form draw it. The wide form's differs as
[above](#the-route-form-when-wide); how names are matched, resolved and remembered is the same in both.

**For a place field marked as a path, the place is one line.** Typing filters the entries at the
deepest settled scope, `/` descends, `⇥` completes the segment under the caret as far as the matches
agree, and pressed again where they agree no further **turns the segment through the names that
match it**, as the destination line does, marking the one written so `⏎` takes it. It **does
nothing where nothing matches**, rather than handing focus to whatever is next: the line is what the step is for, and leaving it is `⇧⇥` or the pointer. `⌫` at
the end of a line that ends in `/` pops the whole segment rather than one character of it. For the
pointer, the folders the line runs through are named above it, the destination first, each a press
back up to that level, and a × at the line's end empties it; **on a phone a tap on a folder, a level
or the × leaves the caret where it was**, so going down a tree by taps never raises the keyboard
over it, while the keys and a wide window keep the caret in the line. `↑↓` move through everything
the tree drew — every row the pointer could take, in the order it is drawn, the first press landing
on the first or last row of the level the caret is in; where that level drew nothing, on the empty
folder just taken, or else on the nearest row above that is not on the line — never on a folder the
line runs through, which taking would drop what was typed past it, while a sibling of one is a
change of folder the walk shows plainly — while `⏎` takes the row walked to and, left alone,
completes the way `⇥` does; `⇧⏎` is `⏎`. **`⏎` never routes from the line**: `⌘/ctrl+⏎` is the
page's route, and the line leaves that press to it. **The line is the value**: there is no second
input beside it holding the same string. **The tree takes the room it needs.** **Going to a folder
nobody has answered for yet drops what the tree drew past it at once and holds the height it stood
at** until the folder answers, then settles into the answer. A folder answered for before is drawn
from what it said then.

**The hierarchy is shown, not walked**: the levels along the typed path are drawn beneath the line,
each with its siblings, indented — so the context around a choice is there rather than replaced at
every step. **The trail the line names is bold all the way down** — every segment the typed path
took, and the note or the folder still to be made at the end of it — **until a keyboard walk
starts**, when the row walked to is the only bold row and carries `aria-selected` besides, so a walk
that lands on the trail can be told from one that has not moved. **Taking one is going to it**, not
adding its name to what is typed: an entry carries its own path from the root, so a folder two
levels up drills the line down to exactly that folder and a note sets the line to the note. Anything
else makes folders nobody meant. **Only the level the caret is in is narrowed** by what is being
typed — not the deepest that happened to answer, which inside a folder that is not there yet is the
folder above, and matching a half-typed note against its contents empties the trail exactly while a
folder is being made. `⇥` completes from that same level and no other, so it can never finish a name
into a folder that never offered it. One `candidates` call per level, debounced, every answer but
the newest dropped. A scope that answers nothing is a folder still being typed and not a failure of
anything; only the root's answer says whether the destination can be asked at all. A cut-short
answer says so, since a scope past the adapter's cap cannot be filtered into completeness
client-side.

**What will happen is read off the line and drawn in the tree.** The folders that will be made are
drawn as `+ drafts/`, under the deepest one that is there, with the note itself under those. A note
that is there and will be added to keeps its own row as **the row the line names**, with
`append here` beside it. Where they will be, rather than named off to one side. Nothing is drawn
where there is nothing to read it off: a level that has not answered is no evidence either way, and
nothing under a folder that is not there can be looked up at all. **Nothing is drawn with a `+`
where it is already there**. A `+` says the delivery will make this, so a row for the note under the
note it is going into promises a second file beside it, the opposite of what committing would do.
It is **drawn and never stored**: what is stored says _put this here_, and the adapter decides again
at delivery, when the answer is true
([ADR 31](../../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)). Because it is read
rather than chosen, **the action is not asked here**: the capability is settled, and the line is
what changes it. **`⌘/ctrl+⇧⏎` writes a new name beside a taken one into the line** — the name the
adapter would give a second note there — and commits nothing, so the row reads `+` and is routed as
any line is. What is stored is then `create-or-append` under a name that was free when it was drawn,
so a note made under that name before the delivery is added to. A blank leaf is not a gap: the name
the note would get is shown before committing, derived by the same code the adapter will run. A
derived name is never appended to
([ADR 68](../../adr/0068-a-derived-note-name-is-a-short-slug-and-is-never-appended-to.md)): where it
is taken, the row reads `+` under the free name the adapter will give it.

**Places routed to before feed the line's greyed continuation.** They come from the pool rather than
from the browser, so they are not per-browser, not invisible to the mirror, and not a second copy of
what the routing records already hold. The pool ranks them by **frecency**, and the first that
continues the line is offered as a **greyed continuation** after the caret, matched case-sensitively
— the ghost is drawn as the text still to come, so a match that only holds when case is ignored
would draw a path over the one taking it would write. **`⇥` and `→` are different keys and stay
different**: one completes a segment from what the destination offered, the other takes the whole
remembered continuation. A single key meaning either depending on invisible state is the failure
mode being avoided. How often the destination has been routed to, and when last, is said under its
name in where.

**A remembered place the listing does not hold is kept out of the ghost.** The greyed continuation
is the thing a person takes without reading, so a place the vault no longer holds is never it.

**A destination that cannot be asked refuses nothing.** No tree, no drawn word — there is nothing to
infer and nothing that needs inferring — but the line is still typed and Route is still live, the
record being made and the delivery deferred, which is what **`unreachable`** `best effort` says. A
kind that offers no listing at all draws the same plain line with its own word. Both are muted lines
rather than alarms, and both are distinct from an unreachable **pool**, which is a different
condition and one in which the page opens with its destinations drawn unavailable
([above](#the-process-surface)). Where a place has been routed to before it still completes against
either, because the pool holds those and is reachable whenever a place line is drawn at all — a
destination that cannot be taken has no line under it.

**The page says a word, never a sentence.** A field's own `description` is a sentence written for a
schema and is not drawn here; what a field means is its label and its control. On a phone neither the where line nor the place line takes the
caret, the keyboard it would raise covering the step it lands in. The line's `↑↓` walk the tree
alone.

**A field beside the line is drawn only where the page does not know a new note is being made.** The
fields beside the line are the place's own — the heading an append would use — which mean nothing to
a note that does not exist yet, so they go where the forecast says `create`, and stay where the
forecast says `append` **or says nothing at all**. An absent forecast is not knowing, and not knowing
keeps the field. A choice that applies either way, the shape among them, is asked under how and not
beside the line.

**Which control a field draws follows the field's path mark**
([ADR 55](../../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md)). A field marked
`x-notemap-path`, in any role, is `/`-separated and draws the typed line; a field marked with none
draws the schema-driven browser. The line has to know before the first answer arrives, and the mark
is the kind saying so in its own schema, so a third filesystem-like kind gets the tree by marking
its fields and with no shell edit. **The template form follows the same mark**, with no forecast and
no greyed continuation — a pattern names no one note to read either off. The caret starts in the
form's name, and neither control takes it. The line settles `create-or-append` where that
capability's place field is marked. A field with no hierarchy in it draws no tree, and keeps the
schema-driven browser — but **that browser is a line too**: one field with what the destination
offers under it, **narrowed to what is typed**, `⇥` completing, `↑↓` walking and `⏎` taking the one
walked to or, where the walk has not moved, settling what was typed into the field — never
committing. `⌘/ctrl+⏎` settles it and routes. The same gestures the typed line has, without the
segments: there is one value rather than a path, so the whole field is the filter. What it keeps
that the line has no use for is **descent** — **Back** to the scope before and **Use …**, with its
name, to take the scope stood in, as boxes beneath the line, and a × at the top that clears it —
since an entry may be somewhere to look rather than something to hold, and this is the only control
that can go there.

**A field whose answer depends on another waits for it**
([ADR 62](../../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md)). A field
marking `x-notemap-candidates-given` asks with those fields as the form holds them, and asks nothing
while one of them is empty. Until then the browser is a line to type into. `under` is the first:
once the line names a note, it lists that note's headings, labelled with their `#`s, and taking one
fills the field with the heading's own words. Changing the note asks again, and what the browser
keeps between asks is keyed on what it was given, so one note's headings are never drawn for
another's. A destination that cannot answer leaves the field typed, as any browse does. Such a field
never takes the caret when it is drawn: the field it depends on comes first and is where the caret
belongs. **Its list is drawn as soon as there is an answer**, the note's headings in view without a
press, since an empty line under the place reads as nothing to choose from. The line is a field
drawn as the place's is, with a placeholder (`Under a heading (optional)`, or the schema's own), a
× that clears what was typed, and **Back** and **Use …** as boxes beneath it while a level is
browsed into. The template form does the same.

**First or last is drawn beside the heading**, as a two-part toggle, `first` and `last` — in the wide
route form as the question after it, `lands` — wherever the
heading is drawn and the capability publishes `at`. The page knows the argument by its name, as it
knows `path` and `heading`. It is not asked under how. **A route of one's own starts where the last
one into the same note and heading went**, by any capability the destination has that publishes
`at`. Once the line names a note, and again as the heading changes, the page asks the pool what
`at` the records for that note and heading last held, an empty heading asking about the whole note.
A record holding no `at` went where the schema's default puts it, `last`, and counts as that. It is
found by asking for `path` given `at` empty. Nothing remembered starts it on the default.
Pressing either side settles it for that route, and no answer arriving after replaces it. A taken
template keeps what it saved, and nothing is asked. The template form draws `at` as it draws any
enum.

**A shape is chosen under how**
([ADR 61](../../adr/0061-a-conversion-is-a-named-argument-a-kind-publishes.md)). The markdown kinds'
`conversion` — drawn as **shape**, `raw`, `list` or `task` — is an enum and is chosen like one.
`frontmatter` is offered only while the shape is `raw`, and a hidden field comes out as nothing when
a later condition is judged, so `trigger tags` is not offered through a frontmatter setting nobody
can see.

**Matching is one rule, wherever a line narrows a list.** Case is ignored, and a name is found by its
head first, by anything whole in it second, and by its letters in the order typed third, gaps
between them allowed: what is typed at the start of a name lists ahead of what falls in the middle
of one, so completing a name still finds it at the top, a channel is found by a word in its title,
and `prid` finds `project-ideas`. Within each band the list keeps the order it came in. The tag
chooser, the filter's tags, the place line's segments, the where line and its bands narrow by the
same rule, and so does the command line's capture box: the rule lives in `@notemap/text`, so there
is one thing to learn and one place it changes.

**`⇥` completes from the head matches alone.** A name that holds the line anywhere else has a head
the person never typed, so it cannot continue what they wrote; several head matches complete as far
as they agree, and a lone match of any kind completes outright, as does a lone head match among
others. Committing a line resolves the whole of a title. **The head of a title resolves only on a
field marked `x-notemap-offered-only`**: there the head of one that no other begins with is the one
meant, and anywhere else a line that is not the whole of a title is a value of its own, so `Note` in
`under` files under a new heading rather than under `## Notes`. Never a title that merely holds the
line, since what was typed may be a slug for a channel the page did not list.

Matching is over **both the label and the value**, and `⇥` completes to the **value**. The two need
not be the same string — an are.na channel is browsed by its title and filed under its slug — so
completing to the label would leave the field holding something that cannot be delivered, and
matching the label alone would empty the list the moment `⇥` resolved one to the other. A person
types the title they know and the field ends up holding the slug it will be sent with, which is also
what shows them what they picked.

**Pressed again, `⇥` walks what still matches.** Completion stops where the answers stop agreeing,
which for a list of channels is usually after a word or two — and a name that shares its first
letters with four others is the ordinary case rather than the awkward one. So the second press takes
the first answer still matching, the third the next, and the last wraps to the first. The walk is
against **what was typed**, held aside for as long as it lasts: the field is where the walk puts its
answers, so matching against the field would be matching against its own last answer and find one
thing. Typing again ends the walk and the field is the filter once more. `↑↓` still walk the list
drawn beneath, and neither key learns the other's job.

**A title resolves to the value it names**, at the two moments the line is done being typed:
committing from it, and leaving it. The whole of a title, or enough of one that a single answer is
still matching — the same reach `⇥` has, and safe here for the reason it is not safe on a keystroke,
there being no half-written word left to take out of somebody's mouth. Never on an ambiguous title.
Anything it does not recognise is **left exactly as written and still routes**: an answer is one
page of what a destination holds, so not being in it is not being wrong. A group channel, a numeric
are.na channel ID and a vault folder that does not exist yet are the same case, and the page refuses
none of them.

**Which of a candidate's two names is taken is the surface's own.** Where a destination answers a
`durable` form beside the value, the route page takes the value and the **template form takes the
durable one** — a decision made now wants a name that reads, and one that fires for months wants a
name that cannot rot. Matching and completion consider every name an entry has, so a title, a slug
and an ID all find the same channel and the row still marks as taken whichever form the field ended
up holding.

**Every surface that draws a decision draws the name.** A template's line is where one is chosen; a
template list, a routing record and a row's routing line are where one is read back, and those three
ask no destination anything — they draw pool state, and are read while a destination is asleep as
often as not. So what any of them learns about a value is **remembered in the browser**, keyed by
destination, capability, field and value, and every one of them reads it.

It is a cache and never a record. Nothing in the pool carries it, it may be months out of date, and
losing it costs an ask. That is the trade taken on purpose: where a decision is being _authored_ the
name is asked for now, because a form is where a mistake gets saved; where one is being _read back_
a stale title still says which channel, and an id says nothing at all. What fills it is, in order:
what is remembered, then one browse — a page names most of an account in a single request — then an
ask per value for whatever is left.

**A name the page did not carry is asked for.** Reading a value back off the browse's own answer
works exactly as far as that answer reaches, and it is one page — are.na's is one on purpose. So
where nothing on the page answers for what the field holds, the destination is asked what that value
is called, through `/named`. Only then: a channel the browse already listed costs no request at all.
What comes back with no name is left exactly as it stands, which is what a place typed by hand looks
like.

**A typed name settles to the form the field keeps, wherever the channel is.** Typing a title or a
slug for a channel the page carries lands on that form. For one it does not carry, the same ask
settles it, so in the template form a slug pasted out of a channel's URL becomes the id that
survives a rename. What nothing answers for still stands exactly as typed.

**In the template form, a field that holds only what was offered is typed in names.** Where the
schema says `x-notemap-offered-only`, the line reads the entry's label and the field keeps the value
underneath it — the one case the two come apart, and it is the case where the value is an id nobody
picked and nobody can read. What is typed narrows the list as it always does, and settles the same
two moments a title does; anything no entry answers for is kept exactly as written, a numeric ID
typed by hand included. Everywhere else the line **is** the value, which is what makes a path a
path.

**What narrows the list is what was typed, never what is read.** The two are one string most of the
time and the difference only shows where they come apart: `⇥` walking writes an answer into the
field while the typed stem goes on filtering, and a line reading a name has had nothing typed into
it at all. Narrowing by what is read would leave the list holding the one thing already held — and
the keyboard would walk a list the eye cannot see, which is the one thing the drawn list and the
walked list being one list exists to prevent.

**A long answer is drawn as a handful**, eight of it, with the rest a press away and typing the way
through it. An account of two hundred channels is a wall of names nobody reads; the field above it
is the control, and the list is a sample of what is there rather than the whole of it. What the walk
reaches is what is drawn — a row the eye cannot see is nowhere to go. The destination having held
back more than it answered is its own limit and said separately.

**What a destination last answered is drawn while it answers again.** Kept for the life of the page
and never instead of asking, so a list is stale only for as long as the round trip it fills — which
is what the second visit to the page spends staring at the asking mark otherwise. A browse that
fails with something held says so and keeps drawing it, the field being typed either way.

**A capability nothing can be chosen among is not asked.** Where a destination declares exactly one,
it is settled the moment the description lands and how draws no action: a choice whose every path
is the same is one press spent saying yes. Two or more and it is asked under how, its capabilities
being its own and nothing here able to pick among them. This is the same reasoning the typed line
settles `create-or-append` by, arrived at from the other side.

Both settle **only where nothing else has**. A template carries a capability and applies it in the
step the description lands in, so a template saved as `create` on a vault keeps `create` and draws
that capability's form rather than the line. Left as the template set it, the record names the template, and an
`establish` template learns its folder is there.

**Attachments only**
([ADR 57](../../adr/0057-a-capture-can-be-routed-as-its-attachments-alone.md)). Where the chosen
destination settles a capability and also declares one that carries a capture's assets alone, and
the item has attachments, how draws an **output** row with two options: Everything, taken by
default, and Attachments only. On a phone it comes before the place because it decides what the place
is; the wide form asks it last, with the other choices, and the place then holds the folder. Two
options rather than one: a lone option that is not taken reads as plain text. Taking Attachments
only takes that capability, found by its annotation and never by its name, and opens the place: the
line gives way to the folder the files go in, drawn as any field marked `folders` is and holding the
folder the line had typed. Taking Everything gives back what was held before, the capability and its
place, in the folder as it now stands — a template's own capability, not the settled one — or the
settled capability where nothing was. The folder mode goes across both ways. **While it is taken,
Edit is not drawn** and `e` says why: the delivery carries no words for a rewrite to replace. A
rewrite made before, however Attachments only was reached, is neither drawn nor sent, and comes back
with Everything. The preview is drawn as it is for any destination, the attachments around what
would be written, which here is the paths the files would land at — `library/paper-1.pdf` where
`paper.pdf` already holds something else — with a note naming those already there. A record of one
names the folder. A template carries the capability as it carries any, and taken, draws Attachments
only taken. A kind that settles nothing offers the capability among the others under action, with no
output — and **not at all where the item has no attachments**, which is the condition output is
drawn under: a capability that carries the attachments alone has nothing to carry there, and
delivery would reject it. Reached by the arena kind declaring one
([ADR 59](../../adr/0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md)), which
is also what makes the action a question on a board at all. One already taken stays offered, a
template having taken it. **The template form draws the same `output` row after `destination`**
wherever the destination declares such a capability, whatever item it will meet, and leaves that
capability out of `action`; while `attachments only` is taken, `action` is not drawn, there being
nothing else it could be, and `everything` gives back the action held before.

**The words a route carries are edited beside the preview**
([ADR 45](../../adr/0045-a-delivery-may-carry-its-own-content.md)), so rewriting and previewing are
one loop: the preview is asked again as the words change.

**Restore is the way back, and words nobody changed carry nothing.** Opening the box is not a
decision — a person who opens it, reads what is there and types nothing has rewritten nothing, so a
request whose words still say what the capture says carries no `content` at all. The presence of
content on a record is the claim that somebody rewrote it, and it is a claim this page only makes
where it is true.

**The words survive a change of destination, where the arguments are cleared.** A place in one vault
means nothing in another; words are not about the destination at all, and clearing them would make
somebody re-type a typo fix for picking a different board. They are kept for the next route made on
the page, Route it somewhere else too among them; the page opened again starts from the capture.
Wanting the fix everywhere is wanting the item's Edit. An empty rewrite is whatever the payload's own
schema allows — a capture carrying assets and no text is already legitimate, so no rule is invented
here.

**A preview says what this destination would write now**, not a promise about what will be written.
The delivery converts again when it runs
([ADR 33](../../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)), and
where the two differ that is a fact about the destination rather than a fault. A kind that offers no
preview, and a destination that could not be reached to give one, say so in plain ink — the same
idiom the typed line uses for a vault it cannot list — and neither ever blocks Route. A delivery the
destination says it would refuse is drawn as that, `This would be refused: …` in red, and where a
kind can say so it is the case a preview is worth most in — the refusal arriving before the decision
rather than after it. **Not every kind can.** A refusal a delivery only discovers by attempting the
write is one its preview cannot forecast without a request the delivery itself never makes; the
webdav kind's conditional `PUT` is exactly that, so it shows the note and the delivery that follows
is what refuses. A preview is indicative about refusals as it is about bytes.

**Not built**: a place on the route page for a decision that arrives **pre-filled with an
attribution**, which is the one shape a routing rule, a capture template and an enrichment
suggestion all produce.

---

## Prior decisions

- **Processing is a quick sheet and a route in steps**
  ([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)). The quick case
  stays two presses, a swipe and a template, with its question in the same sheet; a route by hand
  asks one thing per screen and ends on a check that shows what will land. On the page a wide window
  draws the item beside the route
  ([ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)), so
  the note stays in sight throughout.
- **A wide window routes by one form in two places, walked by the keys**
  ([ADR 90](../../adr/0090-a-wide-window-routes-by-one-form-in-two-places-walked-by-the-keys.md)). One
  set of keys and one drawing of a template's questions, at the cost of a press more for a template
  that asks nothing, and of the whole decision no longer being on the page at once.

---

## Acceptance criteria

- On a phone, routing an item by a template that asks nothing is a swipe left and a press on the
  template, and the sheet names the item it is about by its first words. When wide it is `r`, the
  template and Route.
- When wide, an item is routed by a template with a question, to a new note in a folder, under a heading
  placed first, to an are.na channel, and as its attachments only, each from a row and on the page
  without the pointer.
- A route begun with the pointer is finished with the keys.
- An answer opened and left, by `esc` or by walking on, is what it was.
- The route page is left with `esc` alone, asking first where a decision was begun, as every other
  way off it does; `esc` in a field
  leaves the field, and a phone's place line steps back one segment on it without leaving the page.
- Taking a template draws what it resolved to on the check, or in the form's locked lines, a place it fixed changeable there for
  this route, and commits as the template where nothing it fixed was changed and as a plain decision
  where something was.
- A template whose destination was deleted is drawn in where with that as its reason, not removed.
- A disabled destination is not offered on the route page; a template filing to one is drawn with
  `its destination is disabled`.
- When wide, the route page says where an item has gone already on one line beside its stamp, and the
  route's tags can be added to without pressing anything first.
- A change to a settled decision marks the preview as awaited before the next preview is asked.
- On a phone a destination that refuses to describe itself, or a template that cannot apply, leaves
  the page at where with the reason on its row, never on a step with nothing on it.
- A destination that refused is taken with **Check again** on or beside its row, without leaving the page
  or the box, and by `⏎` when wide, and so is a template it refused; one of a kind nothing here speaks offers none.
- On the route page, choosing a destination describes that destination and no other.
- With the pool out of reach the route page opens, Discard works from it, and its destinations,
  templates and Manual read as unavailable rather than as broken.
