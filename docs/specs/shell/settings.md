# Spec: The web shell — settings

**Status**: Implemented
**Last updated**: 2026-12-15

Part of [the web shell](../shell.md), which holds what every surface shares.

---

## Behavior

### Settings

*(2026-11-19)* The open section is marked square, its tint running to the column's edges. **Storage
draws its stats and its paths always**, under quiet labels and in the small size, apart from the
sizes above them.

*Amended 2026-11-23.* **A settings page's head says where it is.** When wide, the levels above
it lead its title as links, each followed by a chevron: `settings › destinations › Vault`, and a
form's `settings › destinations › Vault › edit destination`. On a phone the head stays a back
arrow and the title alone, since a whole trail does not fit.

*Amended 2026-11-18, after the review, and again the same day by the developer.* **Settings read
as a phone's settings do**: one list, each group under a quiet label (Routing, The pool, This
device) rather than a band, each section a row with its icon, what is worth knowing and a
chevron. On a phone the list is the page and a section is pushed over it; **when wide, at every
width, the list is a column of its own** beside the section, the open one marked. *(Nesting the
sections in the app's menu at full width, tried first, drew settings two ways at two widths.)* **A form's
Cancel and Save dock at the foot of the section's pane** at every width *(amended 2026-11-24, to
say what was built on 2026-11-19: they were at its head when wide)*. A field is labelled in the route's words — place, shape, if missing — or in lowercase
words (`base URL`), never by its schema name. **A template's asked field** says what it is asked
as and its default, each a field of its own, and what a place can be named from is offered in
words (date, month, week, the item's words, source) that put their pattern in. A place drawn in a
list leaves out anything still to be filled from the item.

*Amended 2026-11-13 ([ADR 75](../../adr/0075-a-setting-left-unset-is-drawn-as-its-default.md)).*
**The menu of sections** is a list of rows, each leading to its section with a chevron on a phone,
the current one on the band; **when wide** it is a column beside the section, which keeps a readable
column. **A choice left unset is drawn with the kind's default as picked**; there is no `default
(x)` option. The field stays unset — nothing is sent for it — until another value is picked; picking
the default again after that pins it. **Save is "Save"**, and until there is something to save the
line over it says what is missing: `Name it to save.`, `Pick a kind to save.`, `Fill in root to
save.`, `Pick a destination to save.`, `Give it a secret to save.` **A pool with no password** says so in Access, and how to set one where the daemon
runs: nothing sets a password over HTTP. **Sign in** is a page of its own under the header `sign
in`: a name and a password in ruled boxes, and **Sign in** as the main action, dashed until a
password is typed; a password that is not accepted is said in red above it.

*Amended 2026-11-16.* **The menu is in bands**, routing (Destinations, Templates, Accounts), the
pool (Pool settings, Access, Server, Storage) and this device (Appearance), each row saying the one
thing worth knowing before it is opened. **A section is a page** with its name in the header and,
on a phone, back to the menu. **A destination and a template each have a page of their own**, at
`?open={id}` on their section: where it stands in a box (`Available. Checked 2 min ago.` in green,
`Unavailable:` or `Unusable:` with the destination's reason in red, `Stranded.` for a template
whose destination was deleted), its facts in ruled rows in the one vocabulary, and **Disable**
and **Delete…** in a band of their own, Delete asking in a dialog. Its bar is **Check again** and
**Edit**. Lists are rows with an icon by kind, a line saying where or what, the state at the right
(`available`, `unavailable`, `unusable`, `disabled`) and a chevron; a template's row carries its
trigger tag, and says in red what its report found wrong. **A form is a page too** (`?new`, or
`?open={id}&edit`), headed `new destination` or `edit template` with a close: bands for its parts,
plain labels for single fields, a short choice a segmented row and a long one radio rows, a field's
description under it. Leaving it with changes, by its Cancel or the system's back, asks **lose
your changes?** — Keep editing or Lose changes. **Access** draws the session's line, `Signed in.
This browser holds a session.`, with **Sign out** in it, and each token with **Revoke** inline in
red. A page's bar is docked at the foot of the section's pane at every width *(amended
2026-11-19)*. **When wide the section runs to the window's edge**, its rules full width as the
log's are, and what is in each row kept to a readable measure, the bar's actions with it: Save
ends where the fields do *(2026-11-24; it stood at the window's edge)*. **The menu of sections has
a foot when wide**, empty, ruled and the foot's height, so the app menu's foot, it and the
section's bar are one line across the window *(2026-11-24)*. **Settings head their groups with
quiet labels** — small, grey, under a rule — rather than the grey band, which is the lists' day
heading. The app's menu marks the current surface in the `picked` tint, so the grey band means only
a heading. *(Amended 2026-11-18.)* **A section's add is a row at the end of its list** — Add a
destination, Add a template, Add an account, Add a token — with the plus icon, held with its reason
where it cannot be taken. *(A page's toolbar at its head when wide, drawn without the bar's beige,
went with the head on 2026-11-19.)*
**Server shows its sources** without being asked. What follows is the register this replaced, kept
where it still holds.

Settings is the register's own grid *(redrawn 2026-09-16, [shell-redesign](../../plans/done/shell-redesign.md)
phase 6)*: the menu sits on the rail, ruled at its right, and one section sits beside it at
`--spacing-read`. **Each section is a route**, `/settings/{destinations | accounts | templates |
access | server | storage | appearance | pool}`; `/settings` itself redirects to `destinations` from
`--breakpoint-wide` up.
Below it there is no rail beside a section to draw, so the menu becomes the phone's own landing page
at `/settings` — each item 44px tall, ruled between — and a section carries `← settings` above its
head instead. One component draws both; there is no second design for the phone. It has no lede and
no tally in any head *(2026-08-24, widened 2026-09-16)*: the sections and their rows say what is on
the page. A section's heading is bold capitals over a rule; a sub-head, for each kind under
accounts, **access tokens** under access and **sources** under server, is the same, lower down.

**A row's facts are the process surface's grid** — `9rem` uppercase labels beside their values,
stacked below `--breakpoint-wide` — so a destination, a template and a field read the same way
this shell already reads a decision being made. **No mark is drawn except `+` on an add and `↗` on a
link that leaves the app.** `●/○` for offered and retired, `✓/⚠` for reached and refused, `↻` for
asking, `✎` and `×` for edit and delete are all words now, at the row's right; only what a person has
to act on is in alarm.

**The shell's words are not the pool's** *(2026-09-16)*. `retired` reads **`disabled`**, and `retire`
/ `unretire` read `disable` / `enable` — the wire and [CONTEXT.md](../../../CONTEXT.md)'s term are
untouched, this shell alone says it differently, on the same terms `archive` is presented as
`discard`. `reached` reads **`available`**, `unreachable` reads **`unavailable`**, and `unusable`
stays, being the bigger fact and already in alarm. A template's `fits` reads **`ok`**; `stranded`
reads `destination deleted`; `destination-retired` reads `destination disabled`. `mint` reads `+ add
a token` and then `create`. The pool setting `unfurl` reads **`show link previews`** *(2026-09-24)*;
a pool setting this shell has no words for is shown by its name. An open edit's changes read
**`unsaved changes`** *(2026-09-27)*: nothing is kept of them, so they are not a draft, the
glossary's word for what the capture box keeps.

**Destinations** lists what the pool holds, one line per destination: its name, its kind, and what
it last answered — `available`, a refusal, or, where the kind cannot be probed, nothing at all, as
before. **A disabled destination is hidden** from the ordinary list; under it, `+ add a destination`
at the left and, where any are disabled, `show N disabled` at the right, `hide N disabled` once
shown.
Opening a row adds its facts — `ACTIONS`, `STATUS` with when it was last checked, then one fact per
setting its kind asked for, **no id among them** — and the actions line: `check again`, `edit` and
`disable`, with `delete` at the right, `enable` on a disabled one. **The opened row is a box** *(2026-09-16, the
drawing had it plain)*, drawn as the queue draws its selected row, so that among rows ruled only
between them the one that is open is the one with edges; whatever the row holds — facts, actions,
the ask, the form — is inside it. A row with its form or its ask open **does not close on a click
inside it**: it closes through `cancel`, `save` or `keep`, or when another row is opened, and
never by a click on a label or a gap that throws away what was typed.

Asking what a destination can do and whether it is really there **as the page draws**, per row and
without being told to, is unchanged from 2026-09-02: a settled answer — `ready`, `rejected`, or a
kind that cannot be asked — is not asked again, and only one that could not be reached is asked
again once the pool comes back into reach. So is choosing a settings field the kind published values
for over typing it, blank leading the list where nothing is held (2026-09-02, widened 2026-09-08),
now drawn as a row of options with the chosen one bold rather than a `<select>`. **The blank option
is named as what it comes out as** *(2026-09-16)*: `default (none)`, read off the schema's own
`default`, since an unset setting is the kind's default and `—` said nothing about which. A field's
`description` is not drawn *(2026-09-16)*, on the same terms as the process surface's — a word,
never a sentence; what a field means is its label and its control. **A typed field shows an example
while it is empty** *(2026-11-12)*: the schema's `x-notemap-placeholder`, drawn as the box's
placeholder. The placeholder itself is never sent; what a blank field sends is unchanged.

**Deleting is the one thing here that cannot be undone, so it is the one thing that asks — in the
actions line itself, in alarm, with no sentence**: `Delete Obsidian vault?`, `delete`, `keep`.
Where the pool refuses because a record names it, the refusal *is* the line, with `disable instead`
beside it — only the pool knows whether a record has ever named a destination, so its refusal is the
answer, and it lands where the alternative it leaves is already on screen. There is no modal; a
destination being deleted is a state of its own row rather than a veil over the page.

**Editing draws the form in place**, under the row's line, in the facts' own column — `NAME`, then
the kind's fields, an enum as a row of options and a boolean as two *(2026-09-21)* — with `cancel`
left and an inverted `save` right on a
rule; the row's own actions wait until it closes, unchanged from 2026-09-07. Adding draws the same
form under the list, in place of the add line. The unfamiliar-root warning is a line under the field
and the button reads `use it anyway`, both unchanged from when they were drawn as sentences instead
of a grid.

**Templates** sits under Destinations, unchanged in what it draws and how it asks: one line per
template — name, destination, its trigger tag as the queue draws one (the route icon and the name
after `route/` since 2026-11-13; bold small-caps of it before), the place it files to — kept to one line by cutting its folders, never its name or the destination's *(2026-11-30)* — and what it last answered — and, opened, the facts `TAG`,
`DESTINATION`, `ACTION` and `PLACE` — `OUTPUT attachments only` in place of `ACTION` for a template that
places the attachments alone *(2026-10-08)* — then **one fact per setting the template takes for its deliveries**
— `FRONTMATTER none` on its own line rather than after the place *(2026-10-01)* — then `IF MISSING` and
`USED` *(the folder mode, retitled from `FOLDER` 2026-10-08, which read the same as a folder
field)*, `used` naming the count and when it last fired. The place leaves those settings out, on the
line and opened alike. A
stranded template — one whose destination was deleted — still leads with that and is repointed by an
ordinary edit of its destination field; the actions are `check again` and `edit`, with `delete` at the right.

**The form says what it is missing** *(2026-11-03)*. While the name is blank, `save` is disabled and
the line under the field says `a template needs a name`. The trigger tag may be left blank, which
is a template with no tag, applied by hand.

**A template may be saved from a routing record** *(2026-11-01, [features from the mobile
rethink](../../plans/done/features-from-the-mobile-rethink.md))*. `/settings/templates?item=<id>&record=<id>`
reads the item and its records and opens the form at the top of the section, holding the record's
destination, capability and arguments, and its folder mode as `if missing`. Nothing is asked and no
trigger tag is set; the caret is in the name, and saving creates. A note's name that is the one the
item was given, or a free one beside it, is left off, so the place names a folder and each item gets
its own note; a name somebody typed stays. A record that went with words of its own says under the
fields that the rewrite stays with its item, since a template files each item's own words. A record
that cannot be found, or is not one to save, is said in one line, and the section draws as usual.
Saved or cancelled, the address lets go of the record.

**A template may ask for a field each time it is applied** *(2026-10-19,
[ADR 63](../../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*. In the form,
every field that holds text ends in an `ask` option; taken, the field's label turns into a line to
rename it by, blank meaning the field's own title, held where the label was as whatever the field
lists opens below, and whatever the field holds becomes the default, which may be left empty. An
asked field with none says `no default` under its value; a destination's own setting is not one.
The line names an asked field nowhere in the place and ends `asks each time` instead; opened, each asked field is a fact of its own under its label, reading `asked each time` and the
default or `no default`.

**Accounts** sits under Destinations *(2026-09-23)*: the logins the daemon holds on other systems,
under a sub-head per kind. Each is one row: its name, then its fields in bold, then `secret set` or `no secret`
and where it came from — `stored <date>` or `config` — plain *(2026-10-01; `·` between each
before)*. `edit` sits at the row's right, and `remove`
too for a stored one. A config account a stored one replaces is drawn faded, reading `config —
ignored, a stored one replaces it`, with no actions. `+ add an account` opens a form built from the
kind's `accountSchema`, as the destination form is built from `settingsSchema` and with its
placeholders, with a `secret`
field that is a password input and is never filled from the daemon. On an edit of a stored account,
leaving it blank keeps the secret held. Editing a config account seeds the form from its fields and
requires a secret; once saved, its row says the config entry is ignored.

**Access** *(was Account, renamed 2026-09-23 so the word keeps its one meaning)* is one row — `SIGNED IN this browser holds a session`, with `sign out` at the row's
right — or, on a daemon nobody has set a password on, `OPEN no password is set…`, naming the
command that closes the door. Under it, **access tokens**, drawn only for a session, as before: one
row per token with when it was made and last used and `revoke` at its right, the once-shown minted
string boxed in alarm with `copy` and `done`, and `+ add a token` opening a name field and `create`
in its place. The action sits at the right *(2026-09-16)* so it reads as a control and not as the
end of the sentence beside it.

**Server** replaces Daemon, its facts drawn rather than a first row about *now* beside two links:
`ADDRESS`, **`VERSION`** — the daemon's own, from `/v1/health`, which the client now carries beside
`at` and `ms` on every mark — `STATUS **available** checked <when>[, in <ms> ms]` with `check again`
out of the probe's own turn, and `API reference ↗`. Nothing is pressed to find out whether the
daemon answers, unchanged from 2026-09-02: the client probes on its own and every answered request
settles the same mark. `daemon` is not said anywhere; `log` is not offered here either — the bar
already carries it. **Sources**, folded under its sub-head with `show`/`hide` until 2026-11-18 and
always shown since, is otherwise unchanged: one row per source, how many it captured and how long ago, read fresh each time the pool
comes back into reach and held nowhere.

**Storage** sits under Server *(added 2026-10-12,
[what-notemap-takes-on-disk](../../plans/done/what-notemap-takes-on-disk.md))*: what notemap has taken on
the machine, in the same voice as Server's own rows. **One figure per row, and the sizes
share a column** *(redesigned 2026-10-13)*. A row per root — `POOL`, `ASSETS`, `MIRROR`, `AUTH` —
its size bold, right-aligned and in tabular figures under a single `SIZE` head, since that column is
the one thing here that is read downwards. **What a size is made of takes a line of its own**
beneath it: `142 assets in 140 files`, `1,204 records in 2,408 files`. The pool and the daemon's
database say nothing there, holding bytes and nothing else, and no filler is invented to square
them.

**A figure beside its row rather than under it was tried first and does not survive a narrow
window.** A third column for it is squeezed to nothing well before the shell's own `wide` breaks,
because settings draws into a column the menu has already taken from — so these are two facts in
sequence, not two columns to compare down. **Nothing separates two figures on a line**, because no
line carries two: `in` joins them where both belong to one row, and the `·` the first attempt
reached for is gone with the column that needed it.

**`TOTAL` and `FREE` sit together under a space**, not under a rule: what notemap has taken and what
is left where it took it are the two figures a person reads as a pair, and a rule would have ruled
them off from the rows they are a sum of. The total counts the daemon's own database, because what
notemap has taken on this machine is what the section's name asks.

**The paths folded away behind `PATHS show`** until 2026-11-19, when they came to be always shown,
on `sources`' own terms — they are reference material a
person wants once, not a figure anyone scans, and four absolute paths at full width were most of
what the section looked like. **`FREE` is said once per figure, not once per root**: the three roots
default to siblings under one volume, and repeating `52 GB` three times says nothing three times. A
single row is every root there is and says no more than its figure; a second row appears only where
config has put one on a mount of its own, and then each says which roots it covers — `where the pool
and the assets live`. A root the daemon could not answer for is left out rather than guessed at.

**`ASSETS` rather than `BLOBS`, and `files` for what it holds** *(2026-10-13)*. A blob is
"named for a machine" by [CONTEXT.md](../../../CONTEXT.md)'s own entry for it, and a person reading a
settings screen has never met one; `attachment` is the gesture rather than the thing, which that
glossary is equally clear about. So the row takes the name of the root it is — the assets — and what
lies in it is counted in **files**, the one honest unit for all three rows that have one.

`DEPLOYMENT` is drawn **only where the daemon says**. Where the daemon also says it is contained, the
line adds that the paths above are inside a container rather than on the machine a person is reading
from — **and only then** *(2026-10-12)*: the deployment's name is whatever an image declared, so
drawing that sentence beside any name would tell an operator who labelled a bare-metal daemon
something untrue about their own paths.

**The database's free pages are not drawn** *(2026-10-12)*. `GET /v1/storage` answers them, and they
do explain why a pool that lost items did not shrink — but nothing a person can press returns them
to the disk, and a figure nobody can act on sitting beside one they can is read as a second thing to
reclaim. *Slack*, *unused* and *free* were each tried as its word; the figure was the problem rather
than the word. The blobs row says how many assets the pool holds beside the blobs they are stored
as, and `SAVED` says what holding identical bytes once saved, where that is anything — **the
registry's own figure** *(2026-10-12)*, so it is drawn with the cheap read rather than waiting out
the walk, and never the difference between the two totals: the store also holds what deliveries
wrote. The mirror row says `1,204 records / 2,408 files` — the pair per item, so any other ratio is
a rendering that never landed.

**`RECLAIMABLE` carries what a reclaim would take now** — its bytes in the size column, `2 files
left behind` under them and `reclaim now` on the line below. The action is drawn
either way and **inert where there is nothing to take**, so a person meets it before the day the
figure is large rather than only on it. At zero the figure says it alone and no sentence is written
beside it. **`reclaimable` is the shell's word, and is the word on the button** *(2026-10-13)*: it
reverses `unused`, which read as a second kind of `FREE` two rows above it and said nothing about
bytes being held for no reason. A label that names the action it sits beside cannot be read as
anything else, and *nothing names it* is the pool's own reading of the rule and says nothing to a
person. It says what it took when it has run, arriving with the figures
that reclaim produced rather than ahead of them, and **a later look drops the line** *(2026-10-12)*,
by which point it would be about blobs nobody is being shown; the blob figures are stale until the
section asks again, which it does immediately.

**The expensive half is asked for as the section opens, and nowhere else.** The daemon walks the
blob store and the mirror on request and remembers what it found, so the section reads the live
facts and asks for a measurement in the same moment, drawing the remembered figures under the asking
mark until the fresh ones land — never a layout shift, and never a figure where nothing is held. The
asking mark takes the size cell of each row the walk answers for, and the line under `TOTAL` where a
second walk is running over figures already drawn. **`TOTAL` waits for the walk** rather than
totalling the cheap half *(2026-10-13)*: the blobs and the mirror are the two largest figures in it,
and a sum missing them would be the largest number on the screen and wrong.
Unavailable rather than guessing while the pool is out of reach, on Pool settings' own terms: a cold
client has no measurement to draw and says so.

**Appearance** is `THEME` with `auto`, `light` and `dark` on the facts grid — the same three-way choice, moved
under a section of its own rather than a row of buttons alone. *Added 2026-09-29*: `ROWS` with `auto`, `by
day` and `rail` under it, the same control ([Rows by day](row.md#rows-by-day)). *Added 2026-11-25*: `HAND`
with `right` and `left`, kept on this device: the side the + stands on, on a phone. Nothing else
follows it — swipes, bars and sheets stay where they are.

**Pool settings** is the last section *(added 2026-09-24,
[a-pool-holds-settings](../../plans/done/a-pool-holds-settings.md))*, one row per setting on the facts
grid — its label in the shell's words, and a boolean as two options, `yes` and `no`, the chosen one bold, on the same
control every boolean in this shell draws with. It is not a sub-head of Appearance, which is the
reader's and lives on the device, and not of Server, which is what the daemon is rather than what
the pool holds: the heading is what makes the two-word term carry itself, so a person meets **pool
setting** exactly where they meet the control. Unavailable rather than guessing while the pool is
out of reach, on Destinations' own terms: read but not changed while offline, drawn as unavailable
where a cold client has nothing cached to show. A cold client draws a setting as unread rather than
as on, never guessing from its own default. The shell reads pool settings, beside destinations,
templates and the tags in use, whenever the pool comes into reach with the door open, and the section reads them again whenever it opens or the pool comes
back into reach, so what it draws is the pool's current answer rather than whatever this device
last heard. Choosing the option already chosen sends nothing.
