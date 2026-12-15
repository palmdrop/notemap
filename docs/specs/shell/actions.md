# Spec: The web shell — actions and batch

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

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
([below](../shell.md#the-status-line)), held while somebody is at them, since the way back is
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
steps back a segment first, [the place is one line you type](routing.md#the-place-is-one-line-you-type)) —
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
that does, routing, is the process surface's ([above](routing.md#the-process-surface)), which is where `process`
goes. *Amended 2026-09-14*: it opened a modal composer before that.

**`edit copy open` do not fold in.** None of them is a way out of the queue, and putting them
behind `process` would make the word mean *do something with this*, which is not a decision anybody
makes.

**`unarchive` stays a bare action beside the decisions**, on the discarded rows only the feed has.
Processing is what sends an item away; unarchiving brings it back, and a door that means both means
neither.

**An item may still be processed more than once.** An item both carried onward by hand and then
discarded is two visits — which is what it is, two decisions. The pool refuses neither
([http-v1.md](../http-v1.md#marking-an-item-processed)).

### Marking rows for a batch

*Amended 2026-11-13 ([ADR 72](../../adr/0072-processing-is-a-quick-sheet-and-a-route-in-steps.md)).*
The shell says **selected** for marked ([CONTEXT.md](../../../CONTEXT.md)). **On a phone, holding a row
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


*Added 2026-10-30* ([plan](../../plans/batch-processing.md)). On the queue and the feed, many rows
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
reach ([client.md](../client.md#the-outbox)), drawn on the rows as each row's own operation would
be.

**The status line says a batch once.** Its reservations count down as one line, `routing 4 notes
with Todo`, with one `cancel` that calls them all off in one request. The panel still lists each
item, with its own cancel. Once every item has settled, one notice counts the notes it changed,
and under that what came of the rest: `3 notes routed, Todo` with `1 refused`, or `1 note
untagged, abc` with `2 not tagged`. The notice is in the accent where anything failed or was
refused. Nothing is said item by item. **The notice opens the log read by that batch** *(added
2026-11-12, [plan](../../plans/done/batch-in-the-log.md))*, where what it counts is named
([the log](log.md#the-log)).
