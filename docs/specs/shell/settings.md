# Spec: The web shell — settings

**Status**: Implemented
**Last updated**: 2026-12-31

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Settings

**Settings read as a phone's settings do**: one list of sections, each group under a quiet label —
Routing (Destinations, Templates, Accounts), The pool (Pool settings, Keyboard shortcuts, Access, Server, Storage) and
This device (Appearance) — rather than a band, each section a row with its icon and, on a phone, a
chevron. Destinations says how many destinations there are, not counting disabled ones, and
Templates how many templates; no other row says anything before it is opened. **Each section is a
route**, `/settings/{destinations | templates | accounts | pool | keys | access | server | storage |
appearance}`. On a phone the list is the page at `/settings` and a section is pushed over it, its
head a back arrow to the list and its name. **When wide, at every width, the list is a column of
its own** beside the section, `--spacing-settings` wide and ruled at its right, the open section
marked in the `picked` tint running to the column's edges; `/settings` itself lands on
Destinations. The column has a foot, empty, ruled and the foot's height, so the app menu's foot,
it and the section's bar are one line across the window. One component draws the list at both
widths; there is no second design for the phone.

**Settings head their groups with quiet labels** — small and grey — rather than the grey band,
which is the lists' day heading. The app's menu marks the current surface in the `picked` tint, so
the grey band means only a heading. **When wide the section runs to the window's edge**, its rules
full width as the log's are, and what is in each row is kept to a readable measure, the bar's
actions with it: Save ends where the fields do.

**A settings page's head says where it is.** When wide, the levels above it lead its title as
links, each followed by a chevron: `settings › destinations › Vault`, and a form's `settings ›
destinations › Vault › edit destination`. On a phone the head stays a back arrow and the title
alone, since a whole trail does not fit.

**A fact is a ruled row**: a small grey label in a `6.5rem` column beside its value. A row in a
list carries an icon — by its kind's form for a destination, the plus for an add — its name, a line under it
saying where or what, its state at the right and a chevron where it leads on; a link that leaves
the app is marked `↗`. Red is for what a person has to act on.

**A destination and a template each have a page of their own**, at `?open={id}` on their section:
where it stands in a box where there is something to say (`Available. Checked 2 min ago.` in green, `Unavailable:` or `Unusable:`
with the destination's reason in red, `Stranded.` for a template whose destination was deleted),
its facts in ruled rows in the one vocabulary, and its destructive ways in a band of their own,
each asking in a dialog. Its bar is **Check again** and **Edit**. Each of these ways is
[a command](actions.md#a-command-is-what-a-key-and-a-button-both-reach) about it, as an account's
Remove, the server's check, the reclaim, Reset all shortcuts and Sign out are; `e` is Edit's key, and the rest have none.
What cannot be taken says why: a way in the band on its line, one in the bar in its title. **A
section's add is a row at the end of its list** — Add a destination, Add a template, Add an
account, Add a token — with the plus icon, held with its reason where it cannot be taken.

**A form is a page too** (`?new`, or `?open={id}&edit`), headed `new destination` or `edit
template` with a close: bands for its parts, plain labels for single fields, a short choice a
segmented row and a long one radio rows, a field's description under it. A typed field shows an
example while it is empty, the schema's `x-notemap-placeholder` drawn as the box's placeholder; the
placeholder itself is never sent. **A form's Cancel and Save dock at the foot of the section's
pane** at every width. **Save is "Save"**, and until there is something to save the line over it
says what is missing: `Name it to save.`, `Pick a kind to save.`, `Fill in root to save.`, `Pick a
destination to save.`, `Give it a secret to save.`, `The pool is out of reach.` `mod+⏎` saves
too, from inside a field, and `esc` out of a field is Cancel. Leaving a form with
changes, by its Cancel or the system's back, asks **lose your changes?** — Keep editing or Lose
changes. A field is labelled in the route's words — place, shape, if missing — or in lowercase
words (`base URL`), never by its schema name: by its schema's title where it has one, `folder`
for a WebDAV destination's `root`, and otherwise by its name spoken. A destination's page labels its
settings the same way, and an account's form its fields.

**In a destination's form and a template's, a choice left unset is drawn with its default as
picked**
([ADR 75](../../adr/0075-a-setting-left-unset-is-drawn-as-its-default.md)). The field stays unset — nothing is sent for it — until another value is picked;
picking the default again after that pins it.

**The shell's words are not the pool's.** `retired` reads **`disabled`**, and `retire` / `unretire`
read `Disable` / `Enable` — the wire and [CONTEXT.md](../../../CONTEXT.md)'s term are untouched,
this shell alone says it differently, on the same terms `archive` is presented as `discard`. A
probe that came back `ready` reads **`available`**, `rejected` reads **`misconfigured`**, one that
did not reach the destination reads **`unavailable`**, and
`unusable` stays, being the bigger fact. A template's `fits` reads **`ok`**; `stranded` reads
`destination deleted`; `destination-retired` reads `destination disabled`. `mint` reads `Add a
token` and then `Create`. The pool setting `unfurl` reads **`show link previews`**; a pool setting
this shell has no words for is shown by its name.

**Destinations** lists every destination the pool holds, by name: its kind's icon, its kind's label on
the line under the name, and where it stands at the right — `available`, `misconfigured`,
`unavailable`, `unusable`, `disabled`, `checking` or `not checked`, the three that need acting on in
red. A disabled one is
drawn muted. Out of reach, the state adds when it was read: `available, as of 12:31`, and a line
over the list says destinations can be read but not changed; Templates and Accounts say the same
of theirs.

**A kind's label and icon come from the kind** ([core.md](../core.md)), as the client last cached
them, so they are drawn offline. The shell names no kind: each form has its icon, and a kind the
client has not read is drawn by its name with a file's icon, as is a form this shell does not draw.
The fields a form is built from are the daemon's, asked as the page opens, and never the cache's.

A destination's page draws `actions`, what its kind can do in the one vocabulary, then each setting
it holds (no id among them), then `templates`, a link to each template that files there. Its band, **disable or
delete**, holds **Disable** (**Enable** on a disabled one), saying what it does, and **Delete…** in
red, both off while the pool is out of reach. **Deleting is the one thing here that cannot be
undone**, so it asks in a dialog, `Delete Vault?`, with Keep and Delete: only while no record names
it. Where the pool refuses because a record does, the refusal is said in red under the band with
**Disable instead** beside it — only the pool knows whether a record has ever named a destination,
so its refusal is the answer, and it lands where the alternative is already on screen. Check again
is off while the pool is out of reach, while it is already asking, and on a disabled destination.

Asking what a destination can do and whether it is really there happens **as the section draws**,
per destination and without being told to: a settled answer — `ready`, `rejected`, or a kind that
cannot be asked — is not asked again, and only one that could not be reached is asked again once
the pool comes back into reach. A disabled destination is offered to nothing new, so nothing asks
it anything.

**A destination's form** holds its name, its kind as a segmented row of labels — fixed once made,
with the line that a record could not tell which destination it meant — and, under a band named
for the kind, the fields its `settingsSchema` declares. A field the kind published values for is a choice
among them; anything else is typed. A root this kind of destination has not used before is said
under the fields — `notemap has not used … before` — and Save uses it as typed.

**A save is checked.** Once the pool has kept it, the destination is asked whether it is really
there, as Check again asks. Where it answers `rejected`, the form stays open under a dialog,
`Second brain is misconfigured`, with the destination's own words and the line that it is saved
and can be routed to, but deliveries to it fail until this is put right: **Change it** goes back
to the fields, the kind now fixed, and the next Save changes what the first one made; **Keep it**
leaves as a save does. Any other answer, or none, leaves once it is in: Save stays working until
the check answers, and a form left meanwhile is not come back to when it does. Routing never waits on this
check, which is one moment: a destination that is asleep stays routable.

**Templates** lists every template by name: its icon, the place it files to and the destination's
name on the line under it (`todo.md in Vault`) — kept to one line by cutting the place's folders,
never its name or the destination's — and its trigger tag at the right as the queue draws one, the
route icon and the name after `route/`. Where its report finds something wrong, the line says that
in red instead; a stranded template — one whose destination was deleted — says so, and that it
does nothing until repointed. A place drawn in a list leaves out anything still to be filled from
the item.

A template's page draws `tag` (the trigger tag with its full `#route/` name under it, or `none:
picked when routing`), `destination`, `action` — `attachments only` for a template that places the
attachments alone — and `place`; then `at`, `first` or `last`, where the template may append; then
**each asked field**, a fact of its own under the name it is asked as, reading `asked each time` and
its default or `no default`; then **one fact per setting the template takes for its deliveries**;
then `if missing` and `used`, which names the count and when it last fired. The place leaves those
settings out, and names no asked field, ending `asks each time` instead. `at` is not drawn for a
place that names a folder, which only ever makes a new note; it is for one naming a note, which is
appended to or made as it stands at delivery, and one saying neither reads `last`, as the form draws
it. Asked each time, it is drawn as an asked field instead. A stranded template is repointed by an
ordinary edit of its destination, and draws no Check again. Its band, **delete**, holds **Delete…**,
which asks in a dialog.

**A template's form** has bands for the template (its name, and its trigger tag after `#route/`,
which may be left blank for a template picked only when routing), where (the destinations as radio
rows), how (the action, and Everything or Attachments only where the destination offers both) and
place. A field the schema fixes is a choice among its values; a path is the path line; a field the
destination can be asked about lists what it offers under it, narrowed as it is typed into; anything
else is typed. What a place can be named from is offered in words — date, month, week, the item's
words, source — that put their pattern in. Where the capability has folders, **if the folder is
missing** is radio rows, Make it, Must exist or Make it once, each with its line; a template page draws
`not established yet` or `established` and when, under `if missing`, for Make it once. While the name is blank Save is
held, saying `Name it to save.`

**A template may ask for a field each time it is applied**
([ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)). Every
field that holds text has an **Ask each time** toggle beside its label. Taken, the field says what
it is asked as and its default, each a field of its own: the question blank meaning the field's own
title, and the default, which may be left empty and then says `no default`. A destination's own
setting is not a default.

**A template may be saved from a routing record.** `/settings/templates?item=<id>&record=<id>`
reads the item and its records and opens the new template's form holding the record's destination,
capability and arguments, and its folder mode as `if missing`. Nothing is asked and no trigger tag
is set; the caret is in the name, and saving creates. A note's name that is the one the item was
given, or a free one beside it, is left off, so the place names a folder and each item gets its own
note; a name somebody typed stays. A record that went with words of its own says under the fields
that the rewrite stays with its item, since a template files each item's own words. A record that
cannot be found, or is not one to save, is said in one line, and the section draws as usual. Saved
or cancelled, the address lets go of the record.

**Accounts** are the logins the daemon holds on other systems, under a band per kind, named with the
label of the destination kind of the same name. Each is one
row: its name, then on the line under it its fields, `secret set` or `no secret` and where it came
from — `stored <date>` or `config` — and, for a config one, `config file` at the right. A config
account a stored one replaces is drawn muted and cannot be opened, reading `config — ignored, a
stored one replaces it`. **Opening an account opens its form**, built from the kind's
`accountSchema` with its placeholders, with a `secret` field that is a password input and is never
filled from the daemon; the name and the kind are fixed once made. On an edit of a stored account,
leaving the secret blank keeps the one held. Editing a config account seeds the form from its fields
and requires a secret; once saved, its row says the config entry is ignored. A stored account's
form has **Remove…** in a band of its own, asking in a dialog.

**Access** draws the session's line, `Signed in. This browser holds a session.`, with **Sign out**
in it. **A pool with no password** says so in red instead, and how to set one where the daemon
runs: nothing sets a password over HTTP. Under the session's line, **access tokens**: one row per
token with when it was made and last used, and **Revoke** inline in red; the once-shown minted
string boxed with Copy and Done; and Add a token, opening a name field and **Create** in its place.
Revoke asks first in a dialog, its focus on **Keep**, and is reached in
[the command palette](actions.md#the-command-palette) too, which asks which token.

**Sign in** is a page of its own under the header `sign in`: a name and a password in ruled boxes,
and **Sign in** as the main action, dashed until a password is typed; a password that is not
accepted is said in red above it.

**Server** draws its facts: `address`; `version`, the daemon's own, from `/v1/health`, which the
client carries beside `at` and `ms` on every mark; `status`, **available** `checked <when>, in <ms>
ms`, or unavailable with what was said; and `api`, `reference ↗`. Check again sits under them.
Nothing is pressed to find out whether the daemon answers: the client probes on its own and every
answered request settles the same mark. **Sources** follows under its band: one row per source,
how many it captured and how long ago, read fresh each time the pool comes back into reach and held
nowhere.

**Storage** is what notemap has taken on the machine. A row per root — `pool`, `assets`, `mirror`,
`auth` — its size right-aligned in tabular figures, since that column is the one thing here that
is read downwards. `total` and `free` follow, the two figures a person reads as a pair: what
notemap has taken and what is left where it took it. The total counts the daemon's own database,
because what notemap has taken on this machine is what the section's name asks.

**`free` is said once per figure, not once per root**: the three roots default to siblings under
one volume, and repeating `52 GB` three times says nothing three times. A single row is every root
there is and says no more than its figure; a second row appears only where config has put one on a
mount of its own, and then each says which roots it holds — `holding the pool and the assets`. A
root the daemon could not answer for is left out rather than guessed at.

**`assets` rather than `blobs`, and `files` for what it holds.** A blob is "named for a machine" by
[CONTEXT.md](../../../CONTEXT.md)'s own entry for it, and a person reading a settings screen has
never met one; `attachment` is the gesture rather than the thing, which that glossary is equally
clear about. So the row takes the name of the root it is — the assets — and what lies in it is
counted in **files**.

**`reclaimable` carries what a reclaim would take now** — its bytes in the size column, `2 files
left behind` under them, and **Reclaim** with the size on the line below. The action is drawn
either way and **inert where there is nothing to take**, so a person meets it before the day the
figure is large rather than only on it. At zero the figure says it alone. **`reclaimable` is the
shell's word**, naming the action it sits beside; *nothing names it* is the pool's own reading of
the rule and says nothing to a person.
Files still inside the grace window are counted beside the action. It says what it took when it
has run, arriving with the figures that reclaim produced rather than ahead of them, and **a later
look drops the line**, by which point it would be about blobs nobody is being shown; the section
asks again immediately. `saved` says what holding identical bytes once saved, where that is
anything — **the registry's own figure**, drawn with the cheap read rather than waiting out the
walk, and never the difference between the two totals: the store also holds what deliveries wrote.

**The database's free pages are not drawn.** `GET /v1/storage` answers them, and they do explain
why a pool that lost items did not shrink — but nothing a person can press returns them to the
disk, and a figure nobody can act on sitting beside one they can is read as a second thing to
reclaim.

**Storage draws its stats and its paths always**, under quiet labels and in the small size, apart
from the sizes above them. The stats say what the assets and the mirror are made of: `142 assets /
140 files (1.2 MB)`, and `1,204 records / 2,408 files` — the pair per item, so any other ratio is a
rendering that never landed. `deployment` is drawn **only where the daemon says**. Where the daemon
also says it is contained, the line adds that the paths above are inside the container rather than
on the machine a person is reading from — **and only then**: the deployment's name is whatever an
image declared, so drawing that sentence beside any name would tell an operator who labelled a
bare-metal daemon something untrue about their own paths.

**The expensive half is asked for as the section opens, and nowhere else.** The daemon walks the
blob store and the mirror on request and remembers what it found, so the section reads the live
facts and asks for a measurement in the same moment, drawing the remembered figures until the
fresh ones land — never a layout shift, and never a figure where nothing is held. The asking mark
takes the size cell of each row the walk answers for, and the line under `total` where a second
walk is running over figures already drawn. **`total` waits for the walk** rather than totalling
the cheap half: the assets and the mirror are the two largest figures in it, and a sum missing them
would be the largest number on the screen and wrong. Nothing is cached, so while the pool is out of
reach the section says it is unavailable.

**Appearance** is `theme`, `auto`, `light` or `dark`, and `hand`, `right` or `left`, each a
segmented row kept on this device. Hand is the side the + stands on, on a phone. Nothing else
follows it — swipes, bars and sheets stay where they are. The theme is also changed from any page,
in [the command palette](actions.md#the-command-palette).

**Pool settings** is one row per yes or no setting, its label in the shell's words and a
segmented row, `yes` and `no`, under a line saying the pool keeps them for every device. It is not
part of Appearance, which is the reader's and lives on the device, and not of Server, which is what
the daemon is rather than what the pool holds: the heading is what makes the two-word term carry
itself, so a person meets **pool setting** exactly where they meet the control. While the pool is
out of reach the settings are read but not changed, and a cold client draws them as unavailable
rather than as on, never guessing from its own default. The shell reads pool settings, beside
destinations, templates and the tags in use, whenever the pool comes into reach with the door open,
and the section reads them again whenever it opens or the pool comes back into reach, so what it
draws is the pool's current answer rather than whatever this device last heard. Choosing the option
already chosen sends nothing. The keys are a pool setting too, and have a section of their own.

**Keyboard shortcuts**, at `/settings/keys`, lists every command there is, each on a row of its own:
its name as [the command palette](actions.md#the-command-palette) says it, what it belongs to first
(`Capture: Discard`), and at the row's end its shortcut in a bordered chip. One with none says
`Not bound` in a muted chip of the same shape. The motions, the places and those that came with no
shortcut are listed too, in the catalogue's order, each group together and without a heading. A line
at the top narrows the list by name, what it belongs to included, and by shortcut, one character
matching only the shortcut spelled that way. The section is drawn at every width.

- **A row pressed, anywhere on it, waits for a key**, its chip saying `Press a key…` and the row
  tinted edge to edge, as it is more lightly under the pointer. The next press is its shortcut and
  reaches nothing else on the page. A modifier alone goes on waiting. `esc` cancels, as does leaving
  the row, which `⇥` does.
- **A press that cannot be a shortcut says why**, on the row beside the chip, which goes on waiting:
  `mod+⏎`, which is always Save; what is only part of typing a character, a dead key or a composition;
  what editing needs, `mod` with `a`, `c`, `v`, `x`, `y` or `z`; and what no page is handed, `mod` with
  `w`, `t` or `n`.
- **A shortcut that is taken is asked about under the row, before anything is changed**:
  `D is used by Discard.`, with **Take it**, which leaves the other not bound, **Use for both**, and
  **Cancel**, which has the focus. The question holds the press, so no key on it reaches the page. A
  pair that shares a shortcut by default is not asked about while both have it.
- **Clear** takes a row's shortcut away, and **Reset**, on a row that was changed, puts its default
  back, asking the same question where that is another's by now. Each is a small muted icon beside the
  chip, named on hover, drawn while the pointer is over the row or the focus is in it, and always
  where nothing hovers. Pressing a command's default is a reset. **Reset all** puts every default
  back, and asks in a dialog first.
- **A row says what its shortcut cannot do**, muted, before the chip: `Also used by Write`, on both
  rows that share one; `Not while typing`, on a command whose default works while typing; and
  `The browser may keep it`, on a chosen one with `mod` or `alt` or a function key. **`esc` and `mod+⏎`
  are listed**, and say `Cannot be changed`. On a phone what a row says stands under its name.

A shortcut changes once the pool has answered, and what changed is said to a screen reader. A change
that is refused is said in red on its row, and its shortcut stands. Take it gives this command the
shortcut before taking it from the other, so where the second is refused both have it. The row says
so, and pressing the key again asks again. Out of reach the shortcuts are read and not changed, which
a line over the list says.

---

## Acceptance criteria

- The Templates section draws from pool state at once, each row asking its own report; a template
  whose destination is merely unreachable draws no accent.
- A template form for a capability whose field the schema fixes offers those values to choose from
  and no box to mistype one in, while a field the schema leaves open stays typed.
- A capability that declares no folder mode is offered none, and saving against it sends `create`.
- A folder mode chosen in the form is what gets saved, and the form opened to edit a template
  starts at the mode the template holds.
- A template filing somewhere that is not a path draws its place from its arguments, with no field
  name the shell had to be taught.
- A template form for a capability the destination can be asked about offers what came back and
  fills the field with what was taken, and the field goes on accepting a pattern typed into it.
  A destination that cannot be reached leaves it typable and says so.
- A template's place holds nothing but what the destination named: a folder mode is drawn under
  `if missing` and never beside the place, and first or last under `at`.
- An unavailable destination reports its reason rather than failing silently or appearing routable.
- A destination its own check refuses reads `misconfigured`, apart from one that could not be
  reached, and a save it refuses asks before the form closes.
- Deleting a destination cannot happen in one press, and the reason the pool gives for refusing it
  is readable without dismissing anything.
- Server says available or unavailable from the client's own probe, and asks nothing of its own to
  say it.
