# Spec: The web shell — capture

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Capture is the head of the queue

Capture has two forms, chosen by width
([ADR 71](../../adr/0071-the-shell-is-drawn-for-a-phone-first-in-blocks-on-three-surfaces.md),
[ADR 76](../../adr/0076-a-wide-window-draws-the-same-views-with-a-wide-form-of-each-piece.md)): a
phone writes on a page of its own, and a wide window writes in a box at the top of the queue.

**Below 900px, the + and the capture page.** A round + floats at the queue's lower right — lower
left for a left hand, chosen under Appearance — a few pixels clear of the queue's foot, and
lifted above the status line while one is drawn. While rows are selected for a batch the foot
is the batch's, and the + is not drawn. It opens **`/capture`**, a page titled `capture` in the
header: the field fills it and takes the caret as the page opens, with **no placeholder and no
clock**, since the capture is stamped when it is sent. Pictures are above the field and other files
under it, then its tags, and at its foot a docked bar: **Attach**, **Camera** and **Save**.
**Camera** takes a picture with the device's camera; Tag is the `+ tag` among the tags. **Save
stays dashed until there is something to send**, and pressed then says what is missing on the line
over the bar — `Nothing to capture yet: write something, or attach a file.` — rather than doing
nothing. Saving goes back to the queue. **The page is closed by ×**, which goes back, and keeps the
draft. **A draft kept by closing the page says so** when the page opens again — `Draft kept from
last time.` — with **Clear**, which starts over. The draft is the same one the box holds. **The page
is the view's height and no more**: the header and the bar hold still, the field gives up height to
its tags and files, and what does not fit scrolls between them. Signed out, and given what another
app shares, the page behaves as [Installed on a phone](../shell.md#installed-on-a-phone) says.

**At 900px and wider, the box at the top of the queue**, running the width of the list's pane:
the field, `Write, or attach…`, then Attach, the tags, `Ctrl+Enter`, and a filled **Capture**, the
field and the controls on the rows' words column (`--spacing-words`), and **in the time column the
time it would be stamped with now**, so the box reads as the row it is about to be. `mod+⏎`
captures from the field. Capture with nothing to send says what is missing on the box's own line,
in the page's words: `Nothing to capture yet: write something, or attach a file.`

**At every width, a capture says where it landed**, since the queue reads oldest first by default
and a new one lands out of sight: `Captured, at the end of the queue` (or `at the top`, read
newest first) on the status line, with **Show**, which brings its row into view.

**A trigger tag added while writing** asks what its template asks, and the tag is put on only once
it is answered; closing the question leaves the tag off. Once it is on, a line under the tags says
what will happen when the capture is sent: `Routes by **Todo**, list Next once it is sent`. The
question is asked in the quick route's shape, here and on the item: a sheet at the foot on a phone,
or a dialog in the middle of a wide window, over a veil. It is headed with the route icon and the
trigger's name, and a close that leaves the tag off; then the template's name and what is asked,
with its default; a field for a typed answer; then the answers, ruled, each with a chevron. Taking
an answer moves on to the next question, and taking the last puts the tag on. The question's own
field keeps the tag line's keys: `↑↓` walk the answers and `⏎` takes one.

A capture asks nothing — text, any number of attachments, send. Nothing waits on the pool: the
client mints the asset id and holds the bytes, which go up with the capture when it drains
([client.md](../client.md#an-attachment-made-offline)), so a file is captured in the turn the button
is pressed whether or not the daemon is there — and the box attaches and captures in one gesture,
bytes with no capture behind them being bytes nothing will claim.

The queue is therefore where notemap opens: the surface you are meant to empty, with the way to add
to it at its head. **On the queue, the field takes the caret only when it is pressed**, or reached
by `k` from the first row. The header's search, filter and notices are icons with keys, and a caret
taken on arrival would type `f`, `n` and `j` into the box instead of doing what their tooltips say.

**The box is selected the way a row is**. It is the head of the queue, and one thing is selected at
a time, the box or a row: anything in the box taking the focus selects it and lets go of the
selected row, which slides out if it was held. **Nothing marks it selected**: the caret in the field
says where the keys go. `esc` in the field leaves the field and
keeps the box selected, so the keys reach it: `t` opens its tag chooser, `enter` or `e` goes back
into the field, `mod+⏎` commits it, `j` goes down to the first row, and `esc` again lets go of it.
`k` on the first row comes back up into the field. So the box is walked as the row above the first,
and `esc` backs out of it as it backs out of everything else rather than going down into the list.
Attach is a command beside these, with no key. **On the capture page the same commands are live for
as long as it is open**, with Clear while its button is drawn, and `esc` out of the field is its ×.

**`mod+⏎` commits it**, from inside the field it is written in or with the box selected — the same
chord that routes on the route page, and the one most editors commit on. `⏎` there is a new line,
which prose wants, and so is `⇧⏎`, a line break nearly everywhere else.

**A capture is classified where it is written**. The tags carry the chooser the row and the route
page draw ([Tagging](tagging.md#tagging)), labelled `Tag the capture` so a page holding both has
two names for two controls. The tags chosen go **on the envelope** rather than as operations after
it, with the answers a trigger tag was given: the item arrives carrying them, so a trigger tag among
them fires its template as the capture lands, exactly as one arriving from any other source would,
and the status line says so with the Cancel a trigger tag put on a row earns. Committing clears them
with the text.

**What is typed is not lost before the button**. The box keeps a **draft** of its words, its tags
and the answers its trigger tags were given in the browser's own storage, written as they change
and cleared when a capture commits, so a reload, a crash, a closed tab or a visit to the feed and
back finds the box as it was left. A capture that fails keeps it. The attachments are held in
memory rather than written: they survive the box being drawn again — the feed and back, or the
capture page closed and opened — and not the page, so a draft restored after a reload comes back
with its words and no attachments, which are picked again. A file shared from another app is the
exception, kept on the device as [Installed on a phone](../shell.md#installed-on-a-phone) says. One
draft per origin — two tabs share it, and the last write wins; it is never sent and the pool never
sees it.

**What is attached is drawn before it is committed**, where a capture is read with it
([Content](../shell.md#content)): **every picture above the field**, as a thumbnail beside its
line, and **every other file under the field** — each with the line a captured attachment is read
as, whole rather than cut, and a `×` that removes it. Every picture is a thumbnail here, not only
the first two a capture draws, since it is looked at to decide whether it goes. **Past three
pictures, and past five other files, each list scrolls**, showing a sliver of the next so it reads
as more, and is scrolled to its end as a file arrives, so many files never push the field out of
sight and the newest is always seen. **A list is ruled off from the field only while files lie
scrolled past the edge they share** — the pictures' bottom, the other files' top — the rule fading
in once a few pixels are hidden there and out again when none are. Attach picks one file or
several, and pressing it again adds to what is there; a file **dropped** on the page, or a picture
pasted, is added the same way ([Dropping and pasting](#dropping-and-pasting-files)). Each slides in
and out, fading, and each list opens with its first file and shuts with its last. The bytes go up
with the capture and cannot be taken back once they have, so the one moment to look at what was
picked is before the button, not afterwards in the feed. **A file larger than the pool takes is
refused when it is picked**, on the box's own line or the one over the page's bar, naming each file
it refuses, in the pool's words, and is not attached: the box would otherwise take it and the drain
refuse it, possibly days later. It is asked again at the button, since the limit may have been
learned since a file was picked, or a refused capture put back with the file that was refused.
Where the shell has not yet reached the pool to learn the limit, the drain's refusal is what says
so. **Files are attached as the capture is made, and a capture that fails lets go of every file it
had attached** — the box keeps them, to be sent again — since bytes held for a capture never made
are bytes nothing would claim.

**Every capture is a `note`** — prose, attachments, or both — because there is one payload type,
and **every capture the shell makes is stamped `web`**, whatever it carries: with any file
attachable, a source split by what a capture holds would name no difference anyone sets policy on
([ADR 38](../../adr/0038-text-and-image-collapse-into-one-payload-type.md)). Items an older
release stamped `web-manual` or `web-image` keep those sources. The shell decides how
to draw an attachment by its **media type**, never by the payload's ([Content](../shell.md#content)).

### Dropping and pasting files

**A file dropped anywhere on the page is attached**, and so is a picture pasted. What takes it is
**the open edit**, on whichever surface draws it, and otherwise **the capture**: the box on a wide
queue, the capture page on a phone. One edit is open at a time, and it outranks the box the queue
draws beside it. A surface with neither — the queue on a phone, the feed with no edit open, the
log, settings — takes nothing, and **still keeps the drop from the browser**, which would open the
file in place of the app and take with it whatever the box holds in memory.

**The whole viewport is the target**, and it says so while a file is held over it: an overlay,
ruled and inset from the window's edge, reading `attach to the capture`, or `attach to` and the
capture being edited, named as the leaving dialog names it. It is raised only by a drag that
carries files — dragged text, a link or anything on the page raises nothing and is left to do what
it does — and only where something would take them. While what would take them is being sent, the
overlay says so instead (`the capture is being sent`, or the edit `is being saved`) and a drop
attaches nothing. A drag that starts on the page — one of its own thumbnails — is not a file
arriving, though a browser marks a dragged picture as carrying files. **A link dragged out of
another tab is not taken**: it arrives as an address rather than bytes, and the page may not fetch
them; a picture dragged out of one is taken only where the browser hands its bytes over as a file.
The overlay goes when the drag leaves the page, or once it has gone quiet for a second, since a
drag over the page is heard several times a second and a leave can be lost with the element it
was leaving. **While a dialog is open nothing arrives** — the leaving dialog, or the one asking
about files below — and no overlay is raised, as no key reaches past one either.

**A paste attaches only what the clipboard holds as files, and only where it holds no plain text.**
A copy out of a word processor or a spreadsheet carries a picture of the text beside the text, and
is pasted as the text. **A paste goes to the field it lands in**: in the capture's field it attaches
to the capture, in an edit's to the edit, and with the caret in no field to what a drop would go to.
A paste into any other field that takes text — a tag chooser, a destination form — is that field's.

**A dropped folder is read through**, its own folders with it, and each file in it becomes an
attachment of its own, named by its filename alone — two files of one name from two folders arrive
as two attachments of one name. What is **hidden** inside a folder (a name starting `.`) is left
out, a hidden folder counting once; a hidden file or folder dropped by name is taken. While the
walk runs the overlay says `reading` and the folder's name. **A walk stops at 500 files** and
attaches nothing, saying so in a notice, so a folder dropped by accident is never read,
nor even listed, whole. A file that cannot be read is named in a notice, and nothing of
that drop is attached. **The capture page has no status line**, so what a drop on it comes to —
too many files, one unreadable, hidden ones left out — is said on the line over its bar as well as
kept in the notices. It stays until the next drop or paste begins, the words are written in, an
attachment is taken off, Clear, or Save.

**What is many or large asks first.** Up to three files, together under 25 MB, attach at once; any
more, or more bytes, open a dialog — the one dialog every question is asked in — titled *Attach
these files?*, saying how many files, how much in all and to what, the first five by name and size,
how many more, and how many hidden ones were left out. The count, the size and each name are bold,
and nothing else is, so `and 12 more` never reads as a file; a capture being edited is named in
quotes. Its ways are **Cancel** and **Attach**, **Cancel** taking the focus, since what is asked
about may have arrived by accident. `esc`, the backdrop and **Cancel** attach nothing. A paste is
asked about the same way. One arrival is settled at a time: a drop made while a folder is being
read waits its turn. Where what would take the files closed while they were asked about, nothing is
attached and a notice says so. Where nothing is asked, the hidden files a folder left out are
said in a notice.

What arrives goes the way Attach goes: each file the pool would refuse is refused by name in the
same place, and the rest slide in where Attach would have put them. **The box is brought into
view** once it has grown, since a drop can come from far down the queue; an edit's row already is
([The row](row.md#the-row)).

---

## Acceptance criteria

- On the queue at 900px and wider, the capture box is selected whenever its field has the caret
  and never together with a row; `esc` then `t` opens its tag chooser, `j` selects the first row,
  and `k` there returns the caret to the field.
