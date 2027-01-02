# Spec: The web shell — actions and batch

**Status**: Implemented
**Last updated**: 2026-12-31

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Actions

**A click or a tap on a row selects it**, and **one on the selected row opens its item**; ctrl or
cmd and shift select for a batch ([below](#marking-rows-for-a-batch)), and when wide the row's time
selects it in place. When wide the selection is where the keys reach; on a phone it is where the
row's `+` is, so a tag goes on without opening the item and coming back. A row draws no actions
of its own, selected or not: what an item offers is drawn by the item's own surface, offered on a
row under the pointer when wide, uncovered by a swipe on a phone, and reached by a key on the
selected row.

What an item offers falls in two groups.

**The decisions**: **Route**, **Manual** and **Discard**. Route opens the quick route
([routing](routing.md#the-quick-route)), which leads on to the route page. Manual asks
where the item went: when wide on a row and on the item in place, where its record line will
stand, and elsewhere in the same sheet's Manual mode ([routing](routing.md#manual)). Discard needs no destination and acts at once. **Undiscard** is offered on a discarded item instead:
not processing — it puts the item back rather than sending it away.

**Working with the item**: **Edit**, **Copy**, **Follow link**, and **Open** on a row or
**History** on the item's own surface. None of them is a way out of the queue.

Where each is drawn:

- **On the item's own surface** the bar docked at its foot holds Discard, Manual and Route, at
  every width. A routed or discarded item is past Manual and Discard, and its bar holds Route alone,
  as **Route again** on a routed one. A discarded item says `Discarded` in a box over the bar, with
  **Undiscard**; a manual mark says `Manual: processed by hand`, with **Undo**, and its record page
offers **Change**, which opens the Manual sheet on what the mark says. The header's ⋯ menu
  holds Edit, Copy and History, each where the item offers it. Manual and Discard taken here move
  on to the next item in its list, and the line over the next item's bar says what was just done,
  with Undo. When wide, Manual and `m` open the Manual fields in place under the records box;
  on a phone, the sheet.
- **On a queue row under the pointer, when wide**, Copy, Manual and Discard are icons named on
  hover beside **Route**, which carries its word. The column beside the words is held wide enough
  for all of them on every row, so a hover moves nothing. Manual opens its fields in place on the
  row, selecting it, while Discard acts without selecting. **A feed row under the pointer offers
  Copy** alone, in a column one box wide held on every row, words or none. Neither is offered while
  the row is being edited, while its Manual fields are open, or while rows are being marked. **A hover is offered only while the pointer is
  what is being used.** From a key until the pointer is pressed or moves, a row under it is drawn as
  one with no pointer over it: no hover tint, no icons, no circle, no `+ tag`. Moving is the pointer
  reaching other coordinates on the screen; a row the layout carries under a still pointer, as the
  list closes over a routed row, is not moving. Once it moves, the row it rests on offers its hover
  again without being left and entered.
- **On a phone**, a swipe left on a queue or feed row opens the quick route, and a swipe right on a
  queue row stands it open on Manual and Discard ([The quick route](routing.md#the-quick-route)).
- **On the selected row of the queue or the feed**, every command is reached by its key
  ([below](#a-command-is-what-a-key-and-a-button-both-reach)), and the row draws nothing for them.

**Manual calls the pool once its fields are answered**, and the status line says so with `undo`,
which cancels the record the mark made.
**Discard calls the pool at once too**, and the status line says so with `undo`, which
unarchives. **Neither notice is an alarm, and neither stands**: both linger as a confirmation that
offers something does ([the status line](../shell.md#the-status-line)), held while somebody is at
them, since the way back is also on the item. On the queue both leave the row held in place, so
the decision can be looked at after it is made. Manual cannot be taken while the pool is out of
reach or where the item is already marked, and Discard where the item is already discarded; each
is then drawn disabled, saying why in its title.

**Edit** is offered on an unprocessed item, and on a processed one only where a surface revises:
the item's own and the feed, never the queue. **A sealed item is edited as a revision**: the bar's
line says `Sealed: saving makes a revision, and what was routed stays as it was.`, and the pool
makes the revision a capture of its own. A discarded item is undiscarded first. On a phone the
words are edited on the item's own surface, never in a row. **Open** goes to the item's own
surface, and is last, so the gesture that selects a row in place is never the one that leaves it;
on the item's own surface the same command is History, the log read for that item.

**Copy is the one action that has to say so.** It takes the capture's text, and everything else
here either changes the row or takes you somewhere — this puts nothing on the screen at all. So it
speaks in the status line, naming what it took rather than saying *copied* into the air. It uses
`navigator.clipboard` and nothing else, which needs a secure context: HTTPS, or `localhost`.
**Where that is missing the action is not drawn**: reached over plain HTTP at a LAN address — a
plausible way to reach a self-hosted daemon from a phone — the browser hands over no clipboard at
all, and a control that can only fail is worse than an absent one. **Nor is it drawn where there is
nothing to take**: a note captured with a picture and no prose says nothing, and copying it would
put an empty string on the clipboard and then claim in the status line to have taken something.

#### A command is what a key and a button both reach

Every deed above is a **command**: an id, the deed itself, what it acts on, and why it cannot be
taken where it cannot. So is every other deed the shell offers on one clear subject: a batch's, a
routing record's, a destination's, a template's, an account's, and those of the capture box, the
notices and a form. A button for one is drawn from the command, and its key takes the same command,
so the two can never learn different answers about what a person may do. **What refuses a command
greys its button**, saying why.

**The ids are a closed list, the catalogue** (`lib/command/catalogue.ts`): each has a name, the
heading it is listed under, and its key where it has one. An id outside it does not compile. The
name is the word a person reads unless a surface gives another, as Save is Capture in the capture
box and Route on the route page. The catalogue holds no deeds. An entry is marked a **motion** where
it only moves through a surface or marks rows, and **fixed** where its key is never to be changed.

**A command says what it acts on**: a capture, a batch, or a named record, destination, template or
account. One about the surface itself, as Filter is, says nothing.

**A surface publishes what it offers, and only while it is on screen.** A command closes over the
row that is selected, so no table of deeds exists anywhere:

- **The queue and the feed** publish a register's four, the selected row's or, while rows are
  marked, the batch's, marking's, and their own filter, search and view, with clearing the filters
  while anything narrows the list. The queue adds the capture box's while the box is selected.
- **The capture box and the capture page** publish the tags, the field, the commit and Attach, and the
  page Clear while it says a draft was kept.
- **The item's own surface** publishes one item's, with Undo on a standing manual mark, and its
  header back, previous and next.
- **The route page** publishes Route, Edit, back, previous and next, with Discard and Manual until
  the item is routed there and Cancel while that route can be called off. Once it is routed there, it
  publishes what may follow: routing it again, saving it as a template, opening the item. When wide,
  [the route form](routing.md#the-route-form-when-wide) publishes its walk and Tag (`t`), on the page and
  in the quick route's box.
- **A row of the queue in its window** publishes Cancel (`x`).
- **A record's page** publishes what its bar and its band draw: the item, Save as template, Cancel,
  Change, Undo, Withdraw, Reinstate, opening it at the destination, and Copy path, each where the
  record allows it.
- **The log** publishes its filter, its views and order, and Everything while it is read by a view.
- **The status line** publishes `notices`, and its panel, while open, publishes clearing them and
  `back` over every surface.
- **Settings** publish each section's add, an open destination's, template's or account's ways, the
  server's check, the reclaim, Sign out, and a form's Save.
- **A page that draws its own head** publishes that head's way out as `back`.

- **The frame round every page** publishes the command palette's own command, the theme, and the
  places it leads to: the queue, the feed, the log, settings and each of its sections; and New
  capture, which on a wide window goes to the queue with the caret in its capture box, and on a
  narrow one to the capture page. Signed out it publishes nothing.

**A command may offer choices rather than a deed**, for one of several things on screen or one of
several values. They are picked from in [the command palette](#the-command-palette), and a key on
such a command would open it there. Each choice is the same deed its own button takes, asking what
that button asks:

- **The queue** offers Copy, Edit and Delete on the captures the pool refused. Delete asks on the
  capture's own row, brought into view with the focus on Keep.
- **The item's own surface** offers taking back one of its routing records, by whichever way that
  record allows: Cancel, Undo, Withdraw, or Reinstate for one withdrawn since the page was opened.
  Withdraw asks in the dialog the record's page asks in. Out of reach the records are not read, so
  there is nothing to pick and it is not listed, unless a route is still in flight.
- **A list** offers its order, and the feed the time it is read by; **the log** offers its views;
  **Access** offers revoking a token.
- **The frame** offers the theme.

A chord reaches the most deeply nested surface that published one, so the same key means the nearest
thing: `esc` deselects a row on the queue and leaves the surface on the route page, and neither has
to know about the other. Between two surfaces neither of which is inside the other, the one drawn
most recently has it — which is what a page arriving over the one it replaces wants.

**A key is spelled the way it is pressed.** A printable character *is* the binding — `D`, `+`, `[`
— and shift is never named beside it, nor the AltGr or the Mac's Option that typed it; only a named key takes a prefix, as `mod+enter`, where `mod`
is ⌘ or ctrl depending on the keyboard. **A command with a refusal has no key**, the same refusal
that greys its button.

**`esc` is always `back`, and `mod+⏎` always `commit`.** Leaving a page, closing a panel or an edit
and letting a row go are one command; so are saving an edit or a form, capturing, and routing. Each
surface gives it the word it draws. These two keys are the fixed ones. **Three pairs share a key on
purpose**: `e` edits a capture and goes into the capture box's field, `o` opens an item from a
row and its History on its own surface, and `l` follows a link and goes into a folder.

**An editable shape publishes its own way out.** A capture being edited publishes Attach, `back` as
Cancel and `commit` as Save for as long as it is drawn — so the shape is what `esc` leaves, wherever
it was opened, and asking first where it holds changes. `commit` fires from inside the field too,
the capture box's own chord, and `⏎` and `⇧⏎` stay new lines. While it is drawn the item's own
commands are its tags alone, its foot drawing no decision. Being drawn inside that surface is what
puts it first. Once it is left the next press is the surface's own: deselecting on a register, and
leaving the item on the item's own surface.

**A press while a dialog is open is the dialog's**: no chord reaches past it, wherever the focus
is, so its `esc` stays its own. **A dialog may publish commands of its own**, as the quick route's box
does: while it is the innermost one open, those and no others are live. A question asked in place, which holds the focus as a dialog does, is
one too.

**Whatever has the press keeps it.** No chord fires while a field has the caret unless its command
says otherwise, and none the field takes for itself does then whatever its command says: a character,
or a key that writes, deletes or moves the caret, `mod+⌫` and the like included. `esc` in a field leaves the field rather than reaching anything (the place line
steps back a segment first, [the place is one line you type](routing.md#the-place-is-one-line-you-type)),
so `esc` is the way from writing to working. The same rule covers a control reached by tab: a
field that kept the press, or a button the browser is about to click, has answered for the press,
and a command taking it too would act twice on one of them.

**What a command could not do at once is said in the status line**, never under the row. A deed a
key took may have no row on screen to draw a failure beneath, which is why discarding speaks there,
and why a failed `copy` and a failed `undiscard` do too. Fields a command opened are another
matter: they are on screen and hold the caret, so what they could not do is said beside them, as
Manual's fields say a refused mark ([routing](routing.md#manual)).

**Every key but the two fixed ones can be changed**, under
[Keyboard shortcuts in settings](settings.md#settings), for the
whole pool ([ADR 89](../../adr/0089-the-keys-are-the-pools-and-only-what-was-changed-is-kept.md)). A
command answers to the key chosen for it, or to none where its key was taken away, and otherwise to
the catalogue's. A device that has not read the pool, or has just signed in again, uses the
catalogue's until it has. One out of reach goes on with those it last read. A key held for a command
this shell does not have is ignored. An id is never dropped from the shell without saying what it
became, so a chosen key outlives a rename.

**Keys are printed in a wide window's tooltips**, beside the button that has one, and in the capture
box as `Ctrl+Enter`. The command palette shows them beside each command, at any width. Each says the
key that holds now, and follows a change at once.

#### The command palette

([ADR 88](../../adr/0088-the-command-palette-lists-commands-only-on-a-subject-fixed-when-it-opens.md).)

**`mod+k` opens a box that lists every command that can be reached where the person is**, narrows
them as they type, and runs the one they take. It opens at any width and while a field has the caret,
and `mod+k` closes it. It does not open over a sheet or a dialog, nor signed out, and no button opens
it. It lists commands alone: a capture is found by its list's own search.

**The commands are in two groups**, each under a band drawn as a day's is on a list, which holds at
the top while its rows scroll. The first is the **subject**'s, headed by what the capture is about, by
how many are selected, or by the thing's name, and only what acts on that subject stands there. Under
**commands** is the rest: the surface's own, then what every page has, then the places. A row there
says what it belongs to before its name: `List: Filter`, `New capture: Tag`,
`Settings: Add a destination`, `Go to: Settings → Appearance`. What belongs to nothing narrower, such
as the notices, says its name alone, and a command on something other than the subject says what it
is on. Each row shows its key where it has one, and `…` where it offers choices.

**A command that cannot be taken is listed**, greyed, last in its group, with why. `⏎` on it does
nothing. Previous and next at a list's ends are such rows. Left out are the motions, `back`, the
command palette's own command, and one whose choices are none, unless it says why they cannot be read:
out of reach, taking back a routing record is listed greyed on an item that was routed.

**Typing keeps the groups whole**: a group that holds a match stays, the one whose first row is the
closest match first, one with nothing that can be taken last, and the others go. The first row is
the one marked, so `⏎` takes the closest match that can be taken. A command is found by its name
and by what it belongs to before it. `↑` and `↓` walk the rows, round the ends, and a pointer that
moves marks the one it is over. Recent use orders nothing.

**A command with choices opens a second step**, which lists them under the command's name, even where
there is only one, and is narrowed by a line of its own. A value that is on now is ticked. `esc`, or
backspace on an empty line, goes back to the commands with what was typed still there; from there
`esc` closes the box, as a press outside it does at either step.

**The subject is fixed when the box opens.** If the capture leaves the surface, or the selection
moves, while the box is open, its commands go from the list, and none is offered for another capture.

**The box closes before the command runs**, and the focus and the caret are back where they were, so
a command that takes the caret keeps it. The command is looked for once more then, and nothing is
done where it has gone or is refused by now. Fields open in place on a row stay open under the box.

It is a combobox over a list of options in named groups, so a screen reader hears each command, what
heads it, and why it is refused. The box is near the top of the window at every width, over the same
veil as a sheet.

#### One way out of the queue

**Route, Manual and Discard are the one group of decisions.** What a person has is one question
with several answers: *this item is finished with, and here is what became of it*. The answers
that need no destination, Manual and Discard, are taken at once; the one that does, routing, is
the quick route's and the route page's ([routing](routing.md#the-process-surface)).
Where an unprocessed item's actions are drawn in full — the item's bar, and the queue row's
hover — the three are drawn together.

**Edit, Copy and Open do not fold in.** None of them is a way out of the queue. On the item's own surface they are in the ⋯ menu, apart from the bar.

**Undiscard stays apart from the decisions**, in the discarded item's own box and on `u`, and in a batch's bar beside Discard, Tag
and Route.
Processing is what sends an item away; undiscarding brings it back, and a door that means both
means neither.

**An item may still be processed more than once.** An item both carried onward by hand and then
discarded is two visits — which is what it is, two decisions. A routed item offers Route again. The
pool refuses neither ([http-v1.md](../http-v1.md#marking-an-item-processed)).

### Marking rows for a batch

On the queue and the feed, many rows can be tagged, untagged, discarded or undiscarded at once, and
routed by a template with a trigger tag. The shell says **selected** for marked
([CONTEXT.md](../../../CONTEXT.md)).

**Marking is a mode, on for as long as anything is marked.**

- **On a phone, holding a row selects it** and starts selecting, and a tap then selects more; a
  tap that ends a hold is not a second press. **A hold marks the row held and nothing else**, the
  row selected before it included. **An index line takes the same hold**, so a batch
  starts from the index as it does from the rows. **Holding selects at any width** for a finger or a
  pen, a tablet held wide having no ctrl and no hover. Until a row has first been held on this
  device, the queue on a phone says `Hold a row to select several.` over its rows, and over the
  skeleton too while the first page is read, so the rows do not land under it.
- **When wide**, a round circle shows under a row's time on hover, and a press on it marks that
  row alone, as a hold does. A click with `mod` held marks a row, or unmarks it; when it starts
  marking, the row already selected is marked with it, the person having been pointing at it.
- A click with `shift` held marks every row from the selected one, or from the cursor, to the row
  clicked, and selects no text on the way.
- **At most 500 rows are marked**, the most one batch takes. Past that nothing more is marked, and
  the header says so.
- `space` marks or unmarks the cursor's row. `J` and `K` walk the list as `j` and `k` do, and mark
  both the row they leave and the row they reach.
- Entering the mode by a click with `mod` held, with a row already selected, marks that row as
  well. The person was already pointing at it. A hold or the circle marks only the row it is on.
- While the mode is on, a plain click or tap, or `⏎`, marks or unmarks a row without letting go of
  the others.
- The mode ends when the last row is unmarked, leaving nothing selected; and on `esc` and on the
  header's ×, leaving the cursor's row selected.
- `⌘space` is not bound: macOS keeps it for itself.

**In the mode there is no selected row, only a cursor.** `j`, `k` and the arrows move it, and it
is not part of the batch unless it is marked itself. What one row is given — its decisions, Edit,
Copy, Open, a swipe, the hovered icons — is neither drawn nor reached by a key, and a double tap
opens nothing.

**The keys one row's decisions have are the batch's**: `r` Route, `m` Manual, `D` Discard, `u`
Undiscard and `t` Tag act on every marked row, wherever the cursor stands. Each does what its button
in the header does, and asks what the button asks.

**The row says what is marked.** While the mode is on every row shows a round check in its time
column, ticked when marked. A row's tints: under the pointer the lightest, selected for the keys
the box grey, marked the strongest, with its tick and nothing more; the pointer's tint only while
the pointer is what is being used. The cursor is an outline round the whole row, drawn only while
the keys are: from a key until the pointer is pressed or moves. A marked row's stamp is bold, and
every other row's is not, even where the day's heading makes every time bold out of the mode. **An
index line** is tinted and outlined the same way, with no check, and is marked by a hold, by a
click with `mod` or `shift` held and by the keys.

**Every row is at least `--spacing-row` tall**, a time of one line and its circle. **When wide a
row holds its circle's room whether or not it is drawn**, so the circle showing on hover moves
nothing, a row whose stamp says its day over its time included. **Every row keeps its tag line's height when wide**, tags or none, so the
`+ tag` a hovered row offers moves nothing. **On a phone a row with no tags draws no tag line**
until it is selected and draws its `+`: nothing hovers there. **The view, rows or index, is one
choice** for the queue and the feed.

**A marked row's tags are every marked row's.** A tag added on one goes on every marked row that
lacks it. One taken off comes off every marked row that has it, and leaves the rest as they are. A
trigger tag asks what its template asks, once, and every row gets the same values. That is how a
batch is filed into one note, or under one heading. A marked row offers its `+` where the pointer
is over it, or where it is the cursor's, and a press opens it there; `t` opens the tag sheet. While the mode is on, an unmarked
row's tags are drawn but are not controls.

**While rows are marked the header is the batch's**, in place of the title, search and filter: ×
to end the mode, `n selected`, **All** (the command Select all, with no key), which marks every row the surface holds, up to 500 — what
it has read, not what the pool holds — and, once 500 are marked, that this is the most one batch
takes. Beside them are the batch's actions: **Discard**, where something marked is not discarded;
**Undiscard**, where something is; **Tag**; **Manual**; and **Route**. When wide they sit in the header beside
the count; on a phone they dock at the foot, and the + stands aside.

A row that leaves the surface, because a filter took it off or the queue let it go, is unmarked.

**Tag** opens a sheet with **a field at its head**, `Add a tag`, drawn as the place field is, the
caret in it; under it the tags the rows carry, and the offer always beneath those. The tags keep
the order the sheet opened with, the most carried first, and a tag put on since goes at the end;
on a phone, with the keyboard up, they are one row that scrolls sideways, as the phone's tag sheet
has them. A press on a tag keeps the caret in the field, so the tags stay where they were pressed;
leaving the field moves nothing, but on a phone the keyboard going down lets the row wrap. `esc`
empties the field, and on an empty one closes the sheet. The offer keeps the order it opened in,
and a tag taken off stays in it to be put back: a tag typed or picked goes on every row at once,
and its × takes it off every one, as a row's own tags do. A tag on only some of the rows is drawn
dashed with how many (`2/5`), and a press puts it on the rest. Trigger tags are left to Route.
**Done** closes the sheet.

**Manual** opens a sheet titled with how many, `manual · 3 items`, holding the Manual sheet's two
fields, where it went and a note ([routing](routing.md#manual)). Marking sends one batch that marks
every marked row with the same place and note, and leaves the mode; the sheet is what was asked,
so no question follows. A row already marked Manual is skipped, which the sheet says under its title
where any marked row is one, `1 already manual, left as it is` or `2 already manual, left as they
are`, and says nothing otherwise. Where every marked row is one, **Mark** is drawn disabled, since
it would mark nothing. The rows leave the queue once the
pool answers, since the place it names can be refused. The status line says it once,
`3 items marked`, **Apple Notes**, with `undo`, which cancels every mark the batch made in one
`POST /v1/routing/cancel` and says `manual mark undone`, **3 items**.

**Route** offers only templates with a trigger tag, each with where it files. One that asks asks
once, for every item, its answers moving on as they are tapped and a typed one taken by Next.
Routing a batch is applying that template's trigger tag to every marked row.

**Only what processes is asked first**: a discard, and a trigger tag. A batch of marks was asked in
its sheet. The question is asked in the
dialog every other question is asked in, its focus starting on **Back**. It counts the items, names
the template, and says what its values put them under. Under the question it says what will not
go as asked, counted from the rows this shell holds:

- how many the template already filed, or that are already discarded, which are left as they are;
- how many are already processed, which a template files again.

Back sends nothing and keeps the marks. **Route**, or **Discard**, sends and leaves the mode. An ordinary tag, an untag and an
undiscard are sent at once, since each is undone the way it was done.

**A batch is one operation**, so it waits in the outbox like any other while the pool is out of
reach ([client.md](../client.md#the-outbox)), drawn on the rows as each row's own operation would
be.

**The status line says a batch once.** Its routes in their windows count down as one line,
`Routing 4 items by **Todo**`, with one Cancel that calls them all off in one
`POST /v1/routing/cancel`. The panel still lists each item, with its own cancel. Once every item
has settled, one notice counts the items it changed, and under that what came of the rest:
`3 items routed`, by Todo, with `1 refused`, or `1 item untagged`, abc, with `2 not tagged`. The
notice is in the accent where anything failed or was refused. Nothing is said item by item. **The
notice opens the log read by that batch**, where what it counts is named
([the log](log.md#the-log)). **A batch of marks and a batch Discard each offer `undo`.** A mark's
cancels every mark the batch made. Discard's sends one batch of undiscards for the items the batch
discarded, leaving alone any it skipped; that batch says itself once, as any batch does.

---

## Acceptance criteria

- Discarding a queued item is one press, says so in the status line, and is put back by one press
  on what the line says — and the line holds one such offer however many rows were discarded.
- `manual` is taken once: an item whose routing summary names the person draws Manual disabled,
  with the reason it cannot be taken, wherever a row offers it, and its own bar does not draw it.
- With three rows marked and the cursor on a fourth, `D` asks `Discard 3 items?`, and Back keeps the
  marks; `r`, `m` and `t` open the batch's sheets, and nothing is done to the cursor's row.
- A button and the key beside its word in a tooltip come from one entry: changing it changes both.
- A batch Discard's notice offers `undo`, which sends one batch of undiscards for the items that
  batch discarded and none it skipped.
