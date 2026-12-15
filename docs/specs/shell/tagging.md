# Spec: The web shell — tagging

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Tagging

*Amended 2026-11-18, after the review.* **The chooser is drawn in the blocks register**: where a
tag can be changed each carries its × — no press to select it first — and elsewhere tags are
words. The offer is a ruled box of 44px rows; a trigger tag is the route icon and its name, with
its template's name muted at the right, and a typed name no offer holds says `new`. **When wide the offer
opens downward from the line. On a phone `+ tag` opens a sheet instead** *(2026-11-25)*: titled
`tags`, held to what the keyboard leaves of the view, it is the set as a field — the line on top
taking the caret, what is carried beneath it with each ×, the offer beneath that, as the sheet that
tags selected rows has it — and Done at its foot. **While the keyboard is up, what is carried is one
row that scrolls sideways**, a tag's height even with none, so the offer stands at the same height
however many tags there are. A tag taken is scrolled into view as it lands, along the row and
nothing else; a press on a tag keeps the caret in the line, so the keyboard stays up. With the
keyboard down the row wraps, and it is scrolled back to where it stood when the keyboard comes up.
*(2026-12-09. The carried tags stood under the offer before, where the keyboard covered them and
taking a tag showed nothing.)* A tag taken lands at once and the line empties for the next; Done,
×, `esc` or the veil put the sheet away. A press in the sheet is the sheet's,
never the row it was opened from. *(It opened downward at every width before, the line first
scrolled to the top of the view, which on a device took the line out of view under the keyboard;
anchored to the line's roomier side it opened over the words. Before 2026-11-24 it opened upward
always, over the words the tag was for. A sheet covers the words too, but says it does.)* **A trigger tag's question is the quick route's shape**: a
sheet across a phone's foot, a dialog when wide, its answers rows with a chevron. *(2026-11-24.)*
**The question has a field of its own** under what it asks, which takes the caret, since the tag
line it was typed into is behind the veil; `↑↓` walk the answers from it and `⏎` takes one. The
sheet slides back down to the foot as it closes, its veil fading, whether it was answered, closed,
or the veil pressed. **A sheet stands on the keyboard**: held to the part of the page that can be
seen, it rises with the keyboard and stays put while the browser pans the page under it.
*(2026-11-23; it was an underline across the row.)* **The line `+ tag` opens is a box of a tag's
size**, ruled in ink, where the `+ tag` stood.

Tagging is a **chooser over known names with free entry**, not a bare text field. It sits on the
row, because it replays from the outbox and is therefore the one processing gesture that survives
an unreachable pool. *Amended 2026-09-14*: the tags a row carries are on every row and taken off
from any of them, but the `+` that opens the chooser is **the selected row's alone** — one press
away, and not a mark on every line of a list meant to read as a timeline. Where this section says
*the collapsed row's chooser*, read *the selected row's*; where it says *the composer*, read *the
process surface*, whose `tags` section is the same chooser.

**A carried tag is marked `#`** *(added 2026-09-29)*: in one face at one size, beside prose, a
bare word did not read as a tag. The mark is drawn, not part of the name — a tag is still named,
filtered and read without it. A trigger tag keeps its small caps after the mark. A trigger tag is
already bold, so selecting one shows only its `×`.

The known names are the **tags in use**, read from `GET /v1/tags` whenever the pool comes into
reach with the door open — on start, on signing in, on coming back — and again whenever
classification drains ([client.md](../client.md#the-outbox)), and filtered locally as the
person types. They are an offer and never a limit: a name that is on no list is written by typing
it, and the chooser stays useful once the pool goes out of reach, which is the whole reason tagging
sits on the collapsed row.

**The chooser is one control, wherever it is drawn** *(added 2026-09-11)*. What the item carries
is a row of pressed words, a trigger tag marked with the template it applies, each pressed to
select it — **bold**, holding its width so nothing beside it moves *(amended 2026-09-29; it was
ruled round from 2026-09-25, and drawn inverted, ink behind it, before that; before 2026-09-18 a
selected tag looked like every other)* — and taken off on the `×` that then appears beside it *(amended 2026-09-15; a single
press used to remove it outright)*. **The `×` takes no room of its own** *(2026-10-01; it used to
slide in after the word and push every tag after it along)*: every carried tag holds a little room
on both sides, selected or not, and selected, the word steps left into its own and the `×` fades
in across the two on its right. The tags read a little further apart for it. `esc`, opening the line, pressing another tag, or the row
losing its selection clears the selection without taking anything off. `+` opens a line **where
the `+` stood, one line tall, taking what is left of that line** *(2026-09-25; it was a fixed width
and a little taller, and wrapped under the tags)*. **The `+` holds the line's place**
*(2026-10-01)*: at least the room the line opens at, so where that room is not left on the row the
`+` is drawn on a row of its own before anything is opened, and opening the line moves nothing —
the line is drawn out across room already held, rather than widening into it and wrapping when it
is done. Beneath it is an **absolute panel** —
*amended 2026-09-15: it used to sit in the flow, which shifted whatever was below the row; an
absolute panel still extends the process surface's scrolling middle, so it stays reachable there
too* — holding the pool's offer: the first eight in the pool's order while the line is empty, the
whole list the line narrows to once it is typed into, minus what the item carries either way. The
order is **frecency**, the pool's and not the shell's *(2026-12-05; it was most used first)*.
**While the line is empty, the trigger tags are apart** *(2026-10-01; they were mixed in among the
rest by use)*: every one beneath the eight, ruled off from them, since a tag that files the item is
not read among the ones that say what it is. They come in the pool's order too, and a declared
trigger tag nothing carries yet comes last *(2026-12-05; it came first)*. Typed into, the rule
goes and each match takes its place by how it matched. The rule is not a row: the walk passes it as though it were not there. **Opened near the
end of a line, the panel is drawn back to end where the line does** *(added 2026-09-29; below
`wide` by day, the tags follow the capture across the body, and a panel hung from a `+` near its
end ran off the side of the screen)*. *Amended 2026-10-01*: the browser holds it there. It is
**anchored to the line**, so it follows the line as tags taken beside it push the line along or
onto a row of its own, rather than being measured once and left where the line used to be; and
where it would run off the side it ends where the line does. **Going away it stays put**, pinned
where it stood as it slides shut, whatever the line does meanwhile — and hung from the line's
place rather than the line itself, which is gone the moment it closes *(2026-10-01; pinned against
a line already gone, it jumped to the corner of the tags while it closed)*. Where a browser cannot anchor,
it hangs from the start of the tags' own row, which never moves under it.

**An open offer keeps the order it opened with** *(2026-12-05)*. The pool's tags are read again as
classification drains, and a list reordered under the pointer takes the row that moved there
rather than the row that was aimed at. While the line, the sheet or the filter panel is open, what
it offered stays where it was, a tag that arrives is added at the end, and one that has gone is
dropped. Closed and opened again, it takes the order as it stands. The Quick route, the batch route
and the route page's choice of template or destination keep theirs on the same terms, for as long
as the sheet or the item is open. **Settings lists templates and destinations by name**, since a
list a person manages stays where they left it.

**The first match is marked as soon as the line is typed into, and stays marked as it narrows**
*(amended 2026-09-15; the match `⏎` was about to take used to be unmarked, so `⏎` on a half-typed
name that matched one created a second, unrelated tag instead of taking the match — `qu` then `⏎`
made `qu` over `quote`)*. Nothing is marked while the line is empty: a reflex `⏎` after `+` puts
the line away rather than classifying the item with whatever is offered first. `⇥` completes what was
typed as far as the offer agrees, and once there is nothing left to complete walks the offer,
moving the mark; `↑↓` and the pointer walk it too, without moving the caret out of the line, and
the walk goes on from wherever the mark is — there is no dead press. `⏎` takes the marked row. A name no offer holds has a
row of its own, `+ <name>` — how a fresh tag is made — **after what begins with or holds the line
and ahead of what only holds its letters in order** *(amended 2026-12-06; it was the last row, and
once letters in order matched, `cat` then `⏎` took `chart`)*, so it is the first row, and the one
marked, exactly where nothing begins with or holds what was typed. An asked field's typed value is
placed the same way. `esc` or leaving the line puts it away and takes
nothing: a name half-typed is not a decision, and a panel row is taken without the line ever losing
focus. The composer's row reads the client's held copy of the item, which is where a tag taken
through the outbox lands first, so it draws taken at once and drops the account of taken-and-dropped
it used to keep beside the item it opened on.

**Tagging is offered in three places, and they are not redundant** (added 2026-09-02; the third,
the capture box, on 2026-09-18 — classifying while writing, which goes on the capture itself). The composer
offers the same chooser beside the place being routed to, because classifying and filing are one
thought and making the person close one surface to finish the other splits it. *Amended
2026-09-05*: the reason it cost nothing used to be that the composer only opened when the pool was
reachable, so its chooser existed exactly when routing did. The composer opens offline now
([above](routing.md#the-process-surface)), so the composer's chooser is an outbox gesture like the
row's, and drawn whatever the pool is doing — a person discarding an item offline may say what it
was on the way. The **collapsed row's chooser stays where it is** for the reason it was put there:
tagging is worth doing while scanning, without opening anything.

**A trigger tag that filed an item cannot be taken off** while what it filed still stands
([core.md](../core.md#classification)) *(added 2026-09-07)*. **The chooser now draws it as
unremovable** *(amended 2026-09-15; the paragraph here used to say the opposite, for the reason
given below, which the pool closed)*: `RoutingSummary.templates` names, per item, the distinct
templates whose records still stand, so a carried tag whose template is among them is drawn a
`<span>` rather than a button — the trigger style, and a `title` saying the routing has to be
cancelled to take it off. It is read from what the item's own summary says, so it costs no ask per
tag. Pressing it does nothing; the way back is still cancelling the routing, which gives the tag
with it, and the refusal that used to explain this reaches the status line only where something is asked
of the pool anyway — cancelling a routing it has already refused, say.

The two drain apart. A tag taken in the composer is the same outbox operation the row makes, and
it lands whatever becomes of the route beside it — a route that fails leaves the tags applied,
which is the honest outcome: the person said what the item was, and that was true independently of
where it was going.

**A trigger tag is marked as one, everywhere a tag is offered** *(added 2026-09-07)*. Tagging is no
longer free of consequence: a tag a routing template declared **files the item** when it is applied
([core.md](../core.md#classification)), and a chooser that drew it like any other name is how somebody
sends a note to a vault by pressing the wrong row. The mark **names the template** — `route/research
→ research` — rather than only saying there is one, because `route/` is a namespace and a namespace
is not a decision: a tag under it that no template claims does nothing, and marking it would be a
warning about nothing. It is drawn on the tags the composer's chooser carries, on the collapsed row's chooser, on the tags an
item already carries, and in the completion offered while typing. The mark is quiet, in muted ink
and never the accent: this is a fact about the tag, not something wrong.

**A declared trigger tag is offered before it has ever filed anything** *(added 2026-09-07)*. The
chooser completes from the tags **in use**, which is what the pool has seen on an item — and a
template set up this morning has never been applied, so its tag would be missing from the one list
that exists to save somebody typing it, on exactly the day nobody has typed it yet. So the tags a
template declares are offered beside those in use, marked as what they are. *Amended 2026-10-29*:
not in the composer's chooser, which offers none, though one typed in there is marked all the same.

**The mark is what the pool says, and it goes when the pool says so.** It is read from the templates
the client holds, so a chooser opened offline marks what it last knew — and a trigger tag declared
on another device since is drawn unmarked until the templates are read again. Drawing a tag as inert
that turns out to file something is the wrong direction to be wrong in, and the honest fix is
reading the list rather than guessing; nothing here pretends to know more than it read.

**A trigger tag whose template asks for something asks before it lands** *(2026-10-19,
[ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*. Taking it
does not put it on the item: the chooser's own line asks for each asked field in turn, named by its
label, with the default as the line's placeholder, and its panel is headed by the tag, the
template and the label, above the list rather than in it, the line described by it. What the panel
offers is the field's own: the values a fixed field allows, and nothing else; for a field the
destination can list, what it lists — a note's headings, asked with the note an earlier step gave,
else the template's own — and, typed into, the typed words as a `+` row of their own, so a heading
that is not there yet is taken knowingly; for any other field, nothing, the line being typed. Words
typed as a listed row reads or as its value are that row, not a `+` one. An entry that is only
somewhere to look further, a folder, is not offered, and **a place is typed**, since a list one
level deep is no way to walk it. Where the field the list depends on holds a pattern there is no
one note to ask about, and the line is typed. `⏎` takes the walked row, else what was typed, else the default on an empty
line; with no default an empty line stays and asks again. `esc` steps back a field, then back to
the tags; leaving the line takes nothing. **The tag lands with its values once the last is
given**, as one operation, which is the same whether it drains now or tomorrow. The destination is
asked to describe itself for at most two seconds first, and one that does not answer leaves every
field typed. **The question opens as the tag is taken**, naming the template and saying it is
asking until the description is in, its field already taking the caret: what is typed meanwhile is
the first answer, and `⏎`, `⇥` and `↑↓` do nothing until it asks. Put away meanwhile, it stays away. Opening the tag line asks
every destination a trigger tag would ask about to describe itself, so by the time one is taken the
answer is usually there. *(2026-12-09. Until then nothing showed for those two seconds, and the
tag read as dropped.)* **Below `wide` the panel is a sheet across the foot of the screen** while it asks.

**A trigger tag carried with values says them after it** — `route/todo` then `list Next`, label
then value, a value left out reading as the default it will take — wherever the tag has not yet
gone: in the capture box, and on a row whose edit holds it until the save. A tag already on an item
says nothing more: where it filed is on the routing line.

Describing a destination is I/O that can hang on an unmounted drive, so **only the chosen one is
ever described** — which is why a destination is settled before anything is asked of it, rather
than a flattened destination×capability list being offered up front. *(Amended 2026-12-09:
describing never leaves the daemon — it answers from a declared shape, and whether a destination is
really there is `probe`'s to ask (`core.md`, ADR 30) — so nothing hangs on it. The composer still
settles a destination first, and the tag line describes every destination a trigger tag would ask
about ahead of time.)*
