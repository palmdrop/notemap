# Spec: The web shell — tagging

**Status**: Implemented
**Last updated**: 2026-12-31

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Tagging

Tagging is a **chooser over known names with free entry**, not a bare text field. It replays from
the outbox, so it works with the pool out of reach, and it is worth doing while scanning, without
opening anything.

**The chooser is one control, wherever it is drawn**: on the row, on the item, in the capture box
and on the capture page, on the route page's check, and in the batch's Tag sheet. What the item
carries is a row of tags, each a small box of the box grey. **A carried tag is marked `#`**: in one
face at one size, beside prose, a bare word does not read as a tag. The mark is drawn, not part of
the name — a tag is named, filtered and read without it. **A trigger tag is the route icon and its
name after `route/`**, with no `#`, wherever a tag is drawn: the namespace is not a decision. A tag
the surface is filtered by is ruled in ink.

**Where a tag can be changed, each carries its `×`**, which takes it off in one press; elsewhere
tags are words, and pressing one is pressing what it sits on. The tags a row carries are drawn on
every row, but the `+ tag` that opens the chooser and the `×` beside each tag are **the selected
row's**, and, when wide, the row's under the pointer — not a mark on every line of a list meant to
read as a timeline. The item draws them unless it is discarded.

`+ tag` is a dashed box in muted ink. **It holds the line's place**: at least the room the line
opens at, so where that room is not left on the row the `+ tag` is drawn on a row of its own before
anything is opened, and opening the line moves nothing — the line is drawn out across room already
held, rather than widening into it and wrapping when it is done.

**When wide, `+ tag` opens a line where it stood**, a box of a tag's size ruled in ink, taking what
is left of that row, and the offer opens downward from it. **A tag taken leaves the line open**,
emptied and with the caret in it, nothing marked in the offer, so several are added one after
another: by `⏎`, by pressing an offered row, by the last answer to what a trigger tag asks, and by
the name of a tag already carried, which adds nothing. `⏎` on an empty line, `esc` and leaving the
line put it away, and so does a dialog that comes up over it, such as the question a batch or an
unsaved edit asks. **`mod+⏎` on an empty line with nothing marked puts it away and is the surface's
press**, so a capture is sent, an edit saved and a route made without leaving the line first; where
there is nothing to commit it only puts the line away. With something typed or marked it takes the
tag, as `⏎` does. **A row whose line is opened is selected**, as one whose Manual is, so it is held
while the line is open, and a trigger tag that routes it does not take it from under the caret.
**The tagging key, `t` unless it was [changed](settings.md#settings), opens the line of the tags the
focus is on**, the `+ tag` or a tag's `×`, whether or not their row is the selected one, and the
selected row's otherwise; while rows are marked it is the batch's. A `×` that takes its tag off
leaves the focus on the `+ tag` beside it, so the key is still for those tags. On `⏎` or `space` it
leaves a focused button its press. **On a phone `+ tag` opens a sheet instead**: titled `tags`, held
to what the keyboard leaves of the view, it is the set as a field — the line on top taking the
caret, what is carried beneath it with each `×`, the offer beneath that — and Done at its foot, or
in its head beside the `×` while the keyboard is up. **While the keyboard is up, what is carried is
one row that scrolls sideways**, a tag's height even with none, so the offer stands at the same
height however many tags there are. A tag taken is scrolled into view as it lands, along the row and
nothing else; a press on a tag keeps the caret in the line, so the keyboard stays up. With the
keyboard down the row wraps, and it is scrolled back to where it stood when the keyboard comes up. A
tag taken lands at once and the line empties for the next; Done, `×`, `esc` on an empty line or the
veil put the sheet away. A press in the sheet is the sheet's, never the row it was opened from.

**The offer is a ruled box of 44px rows.** A tag is its name after the `#`; a trigger tag is the
route icon and its name, with its template's name muted at the right; a typed name no offer holds
reads `+ ` before it and `new` at the right. While the line is empty it holds the first eight in the
pool's order, and once the line is typed into, the whole list the line narrows to — minus what the
item carries either way. The order is **frecency**, the pool's and not the shell's
([ADR 78](../../adr/0078-the-pool-orders-what-a-person-picks-from-by-frecency.md)). **While the line
is empty, the trigger tags are apart**: every one beneath the eight, ruled off from them by a band,
since a tag that files the item is not read among the ones that say what it is. They come in the
pool's order too, and a declared trigger tag nothing carries yet comes last. Typed into, the rule
goes and each match takes its place by how it matched. The rule is not a row: the walk passes it as
though it were not there.

**A match is banded by how closely it answers**: what begins with the line, then what holds it
whole, then what holds its letters in order, then what holds every word of it in any order, each
band in the order the list came in. The line and a name are compared folded, as a search folds
them: case and accents set aside, and a space, `-` and `_` one separator, while `/` and `.` stay what
they are. A separator typed asks for one in the name, and one in the name that was not typed is
passed over. So `to watch` and `To-Watch` begin `to-watch`, `andso` begins `and-so`, `cafe` begins
`café`, and `watch to` finds `to-watch` after every match in order. A line of nothing but `-` and
`_` matches nothing. Every picker in the web shell, and the CLI's, narrows by this rule: tags,
destinations, templates, headings and a path's segments.

**When wide, the offer is anchored to the line**, so it follows the line as tags taken beside it
push the line along or onto a row of its own, and where it would run off the side it ends where the
line does. **Going away it stays put**, pinned where it stood as it slides shut, whatever the line
does meanwhile — and hung from the line's place rather than the line itself, which is gone the
moment it closes. Where a browser cannot anchor, it hangs from the start of the tags' own row, which
never moves under it.

The known names are the **tags in use**, read from `GET /v1/tags` whenever the pool comes into
reach with the door open — on start, on signing in, on coming back — whenever classification drains
([client.md](../client.md#the-outbox)), and as the filter opens, and filtered locally as the person
types. The client holds the whole set. They are an offer and never a limit: a name that is on no
list is written by typing it, and the chooser stays useful once the pool goes out of reach.

**An open offer keeps the order it opened with.** The pool's tags are read again as classification
drains, and a list reordered under the pointer takes the row that moved there rather than the row
that was aimed at. While the line, the sheet or the filter panel is open, what it offered stays
where it was, a tag that arrives is added at the end, and one that has gone is dropped. Closed and
opened again, it takes the order as it stands. The Quick route, the batch route and the route page's
choice of template or destination keep theirs on the same terms, for as long as the sheet or the
item is open. **Settings lists templates and destinations by name**, since a list a person manages
stays where they left it.

**The first match is marked as soon as the line is typed into, and stays marked as it narrows**, so
`⏎` on a half-typed name takes the match rather than making a second, unrelated tag: `qu` then `⏎`
takes `quote`. Nothing is marked while the line is empty: a reflex `⏎` after `+ tag` puts the line
away rather than classifying the item with whatever is offered first. `⇥` completes what was typed
as far as the offer agrees, compared folded and completed to the names as they are spelled — `to w`
completes to `to-watch` — and once there is nothing left to complete **turns the line through the
offer**: the first press writes the marked row's name into the line, and each press after it the
next row's, moving the mark with it and wrapping, the row for a fresh name giving back what was
typed. The offer stays narrowed by what was typed while it turns, and typing anything else narrows
it afresh. So `andso`, with `and-so` and `and so` offered, gives `and-so`, then `and so`, then
`andso`. `↑↓` and the pointer walk the offer without writing in the line or moving the caret out of
it, and the walk goes on from wherever the mark is — there is no dead press. A row the offer moves
under a pointer at rest is not walked to, and the pool's tags read again leave the mark on the row
walked to. A row the mark moves to by a key is brought into view, the offer scrolling and, where the
offer runs past the window, the page with it; one the pointer is on already is. `⏎` takes the marked
row. A name no offer holds has a row of its own — how a fresh tag is made — **after what begins with
or holds the line and ahead of what only holds its letters in order or its words out of order**, so
it is the first row, and the one marked, exactly where nothing begins with or holds what was typed:
`cat` then `⏎` makes `cat` rather than taking `chart`. A name that only nearly matches one offered
is still a name of its own: `To watch` beside `to-watch` marks `to-watch`, and `andso` beside
`and-so` marks `and-so`, each with the row that makes the typed name beneath it. An asked field's
typed value is placed the same way. When wide, `esc` or leaving the line puts it away and takes
nothing: a name half-typed is not a decision, and an offered row is taken without the line ever
losing focus.

**The route page's check carries the chooser too**, in its `tags` band, and the wide route form in its
`tags` line, which `t` opens as it does a row's, because classifying and
filing are one thought and making the person close one surface to finish the other splits it. A
change there is a change to the item, said under it. It is an outbox gesture like the row's, drawn
whatever the pool is doing — a person discarding an item offline may say what it was on the way. It
reads the client's held copy of the item, which is where a tag taken through the outbox lands first,
so it draws taken at once. A tag taken there is the same outbox operation the row makes, and it
lands whatever becomes of the route beside it — a route that fails leaves the tags applied, which is
the honest outcome: the person said what the item was, and that was true independently of where it
was going.

**The batch's Tag sheet** holds the tags the selected rows carry, the most carried first, in the
order it opened with. A tag taken goes on every selected row; its `×` takes it off every one. A tag
on only some of them is drawn dashed and says how many (`2/5`), and pressing it puts it on the rest.
No tag under `route/` is drawn or offered there, claimed by a template or not: the batch's Route
is where trigger tags are.

**A trigger tag that filed an item cannot be taken off** while what it filed still stands
([core.md](../core.md#classification)). The chooser draws it so: `RoutingSummary.templates` names,
per item, the distinct templates whose records still stand, so a carried tag whose template is among
them is ruled in ink with a lock where its `×` would be, and a `title` saying the routing has to be
cancelled to take it off. It is read from what the item's own summary says, so it costs no ask per
tag. The way back is cancelling the routing, which gives the tag with it.

**A trigger tag is marked as one, everywhere a tag is offered.** A tag a routing template declared
**files the item** when it is applied ([core.md](../core.md#classification)), and a chooser that
drew it like any other name is how somebody sends a note to a vault by pressing the wrong row. The
route icon marks it on every carried tag and in the offer, and the offer **names the template**
beside it, rather than only saying there is one, because `route/` is a namespace and a namespace is
not a decision: a tag under it that no template claims does nothing, is drawn like any other, and
marking it would be a warning about nothing. The mark is quiet, never the accent: this is a fact
about the tag, not something wrong.

**A declared trigger tag is offered before it has ever filed anything.** The chooser completes from
the tags **in use**, which is what the pool has seen on an item — and a template set up this morning
has never been applied, so its tag would be missing from the one list that exists to save somebody
typing it, on exactly the day nobody has typed it yet. So the tags a template declares are offered
beside those in use, marked as what they are. The route page's chooser offers none, routing being
decided there already; one typed in there is marked all the same, and taking it takes its template
into the decision being made rather than putting the tag on the item.

**The mark is what the pool says, and it goes when the pool says so.** It is read from the templates
the client holds, so a chooser opened offline marks what it last knew — and a trigger tag declared
on another device since is drawn unmarked until the templates are read again. Drawing a tag as inert
that turns out to file something is the wrong direction to be wrong in, and the honest fix is
reading the list rather than guessing; nothing here pretends to know more than it read.

**A trigger tag whose template asks for something asks before it lands**
([ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)). Taking it
does not put it on the item. **The question is the quick route's shape**: a sheet across a phone's
foot, a dialog when wide, over a veil, titled by the route icon and the tag, naming the template and
then the field being asked, by its label and its default. **The question has a field of its own**
under what it asks, which takes the caret, with the default as its placeholder, since the tag line
it was typed into is behind the veil. Each asked field is asked in turn. What it offers is the
field's own: the values a fixed field allows, and nothing else; for a field the destination can
list, what it lists — a note's headings, asked with the note an earlier step gave, else the
template's own — and, typed into, the typed words as a `+` row of their own, so a heading that is
not there yet is taken knowingly; for any other field, nothing, the field being typed. Words typed as
a listed row reads or as its value are that row, not a `+` one. An entry that is only somewhere to
look further, a folder, is not offered, and **a place is typed**, since a list one level deep is no
way to walk it. Where the field the list depends on holds a pattern there is no one note to ask
about, and the field is typed. Its answers are rows with a chevron; `↑↓` walk them from the field
and `⏎` takes the walked row, else what was typed — for a fixed field, only one of its values — else
the default on an empty field; with no default an empty field stays and asks again. `esc` steps back
a field, then back to the tags. The `×`, the veil and the system's back put the question away and
leave the tag off. **The tag lands with its values once the last is given**, as one operation, which
is the same whether it drains now or tomorrow. On a phone the sheet slides back down to the foot as
it closes, its veil fading, whether it was answered, closed, or the veil pressed. **A sheet stands
on the keyboard**: held to the part of the page that can be seen, it rises with the keyboard and
stays put while the browser pans the page under it.

**The question opens as the tag is taken**, naming the template and saying it is asking until the
destination's description is in, its field already taking the caret: what is typed meanwhile is the
first answer, and `⏎`, `⇥` and `↑↓` do nothing until it asks. Put away meanwhile, it stays away. The
destination is asked to describe itself for at most two seconds first, and one that does not answer
leaves every field typed. Describing reaches nothing past the daemon, so opening the tag line asks
every destination a trigger tag would ask about to describe itself, and by the time one is taken the
answer is usually there.

**A trigger tag carried with values is drawn as the tag alone**, in the capture box, on a row whose
edit holds it until the save, and on an item. What it was given is the routing record's to say,
with every argument the delivery took; the routing line says where it filed.

---

## Acceptance criteria

- A tag a template declared is drawn as the route icon and its name wherever it is drawn, with the
  template's name beside it in the offer; a tag under `route/` that no template claims is drawn like
  any other, except in the batch's Tag sheet, which draws none.
- A trigger tag whose template cannot route reaches the person as a refusal, and the item is left
  carrying neither the tag nor a pending record.
- The tag field offers what the pool already carries, offers a tag used a moment ago without a
  reload, and still accepts one that is on no list.
