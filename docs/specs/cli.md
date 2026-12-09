# Spec: The command line

**Status**: Draft
**Last updated**: 2026-12-06
**Shipped**:

- 2026-12-06 — **The capture box finds a tag by its letters in order**, as the web shell does:
  `prid` offers `project-ideas`. The rule is shared, in `@notemap/text`.
- 2026-12-05 — **`notemap tags` and the capture box draw the pool's frecency order**, and
  `tags --by name` prints them by name. The offer is shared with the Raycast extension.
  ([plan](../plans/frecency-ordering.md))
- 2026-12-03 — **A command line and a capture box that never wait on the network.** `notemap
  capture` and the box `notemap` opens hold a capture in the outbox and are gone; `drain --watch`
  sends it, at once where the pool answers and on a pause doubling to a minute where it does not.
  Packaged as a flake with a home-manager module that runs the drain as a user service. Not yet
  tried on the NixOS laptop it was built for. ([plan](../plans/cli-tui.md))
- 2026-12-03 — **The editor, a picker of one's own, and attachments in the draft.** `Ctrl+E` in the
  box and `capture -e` write the note in `$EDITOR`; `picker` sets what `Ctrl+O` opens, a terminal
  file manager among them; the draft keeps what was attached. ([plan](../plans/cli-tui.md))
- 2026-12-04 — **What the review of the branch found.** A stopped drain stops, and one never misses
  a capture made while it runs; refusals are said; the store moves apart from a daemon's; the
  flake is checked in CI. ([review](../reviews/cli-tui-2026-12-04.md))

---

## Outcome

On a Linux or macOS machine, a capture is one command or one keystroke away and never waits on the
network. `notemap capture` and the capture box `notemap` opens hold what was captured in an outbox on
disk and are gone; a drain running as a user service sends it once the pool can be reached, however
long that takes.

---

## Scope

### In scope

- `notemap`, one binary: `capture`, `drain`, `outbox`, `dismiss`, `tags`, `completion`, and the
  capture box when run with no command.
- Its configuration, its store, and the draft the capture box keeps.
- A flake carrying the package and a home-manager module that runs `notemap drain --watch` as a
  user service.

### Out of scope

- Reading the pool: no feed, no queue, no item. The command line captures and sends; the web shell
  reads and processes.
- Routing and processing. A shell that cannot reach the pool cannot route, and this one is built to
  be used without it.
- Signing in. The command line carries an access token and nothing else.
- Windows, and Intel Macs, which nixpkgs no longer builds for.
- Its own file picker, clipboard reader or fuzzy finder. Each of those is a tool the machine already
  has, named under [Constraints](#constraints).

---

## Behavior

### Capturing

- `notemap capture [WORDS…] [-t TAG]… [-f FILE]… [-c] [-a TAG.FIELD=VALUE]… [-e] [--wait]`.
- The words are the arguments joined by spaces. `-` as the only word reads the words from standard
  input, and so does giving nothing at all — no words, no file, no clipboard — with standard input
  not a terminal. Given a file or the clipboard, standard input is left alone: a launcher's can be a
  pipe that never closes.
- `-t` takes one tag or several separated by commas, and may be given any number of times. Repeats
  are dropped.
- `-f` attaches a file, in the order given. Its media type is read from its suffix.
- `-c` attaches the image on the clipboard.
- `-a` supplies what a trigger tag's template asks for: the tag, a dot, the field, `=`, the value.
  The last dot before the `=` is the one that divides tag from field. A tag not given with `-t` is
  used wrongly, rather than its argument dropped.
- `-e` opens the words in the editor — `$VISUAL`, then `$EDITOR`, then `vi` — starting from any
  given, and captures what the editor leaves. An editor that exits failing, as `:cq` does, captures
  nothing. It draws on the terminal, never on standard output, and needs one: `-e` with standard
  input not a terminal is used wrongly. An editor that is not installed, or cannot be run, is said
  by name, and is not a configuration error.
- Words, a file or the clipboard: one of them must be there, or nothing is captured.
- Tags and asked arguments travel with the capture, as one outbox operation, so a capture is held
  whole or not at all.
- The capture is held in the outbox and the command exits. It sends nothing it waits for: whatever
  the client starts sending as it closes is abandoned and written back, and the drain sends it.
- What it prints on standard output is the item's id, and nothing else. What a person reads goes to
  standard error.
- `--wait` waits, up to thirty seconds, for the capture to reach the pool. With no `url` it holds
  nothing and exits 2.

### The capture box

- `notemap` on a terminal opens it. Keys reach it before anything is read from the pool.
- It holds the words, the tags, the attachments and, under a trigger tag that asks for something, a
  field for each thing it asks.
- Tags are offered from the cache — every tag in use the pool last reported, and every trigger tag
  the cached templates declare — and a tag not among them can be typed. What is typed narrows them
  by the web shell's rule, from `@notemap/text`: what starts with it, then what holds it, then what
  holds its letters in order.
- An asked field offers the values its schema fixes, starting on the template's default where it has
  one. The values a destination holds are asked for once the tag is chosen and offered if the pool
  answers; a value it does not hold can still be typed. Where the default is not among what is
  offered, nothing is highlighted, and moving on leaves the field to the default.
- `↑` and `↓`, or `Ctrl+P` and `Ctrl+N`, move through what the tags or a field offer: every tag in
  use, on one line that scrolls to keep the highlighted one in view. Nothing is highlighted until
  something is typed or a step is taken, and typing highlights what was typed where it is offered
  whole, otherwise the first offer only where it starts with or holds what was typed: one that only
  holds its letters in order is reached by a step, so `Enter` keeps a new name rather than trading
  it for one that shares its letters. `Enter` takes what is highlighted, or what was typed where
  nothing is; with neither, it moves on.
- `Ctrl+V`, and `Ctrl+Shift+V`, paste what the clipboard holds: its picture is attached, paths that
  name files and nothing else are attached, and any other words are pasted where the focus is. A
  terminal that pastes the clipboard itself sends nothing for a picture; an empty paste is taken
  as `Ctrl+V`. The box titles its window `notemap`, so a terminal's key mappings can leave it
  those keys.
- Attachments come from a fuzzy finder over the files under the home directory, from the picker
  the configuration names, from the clipboard's image, and from paths pasted or dropped into the
  box. A paste that names files and nothing else attaches them; any other paste is text.
- The picker is the system's file dialog, or a file manager — ranger, yazi, lf or nnn — run in the
  terminal where the box was opened, starting in the directory it was opened in.
- The note can be written in the editor, as `capture -e` writes it. The box steps aside while the
  editor runs and takes back what it leaves; an editor that exits failing leaves the note as it was.
- The picker is read from the configuration apart from the token, so it opens with no token at
  hand.
- A `Ctrl+C` while a picker or the editor holds the terminal is theirs, and does not close the box.
- Capturing holds the capture as `capture` does and closes the box at once; its process ends with
  it, leaving whatever it was asking the pool unanswered. Leaving without
  capturing keeps the words, the tags and the attachments as the draft for the next time the box
  opens. A capture clears the draft.
- The box can be cleared — the words, the tags, what was asked and the attachments — and the draft
  with it. The key that clears does so when pressed twice in a row, saying after the first what the
  second will do.
- The draft keeps an attached file as the path it was attached from, and the clipboard's picture as
  a file written beside the draft. A file gone by the time the box opens is dropped from it, and the
  box says which.
- A field the template asks for and gives no default for is required: the box says which, and does
  not capture until it is given.
- Where the pool has refused a capture, the box says how many on opening, and points to
  `notemap outbox`.

### Draining

- `notemap drain` sends what waits and says how much is left, and how many captures the pool refused.
  It exits 0 when nothing waits and nothing was refused.
- `notemap drain --watch` runs until stopped. It drains when it starts, whenever an operation
  arrives in the outbox, and, while anything waits, again after a pause that doubles from two
  seconds to a minute and starts over once something is sent. An operation that arrives while a
  drain is under way is drained after it.
- Stopped, it lets go of the drain under way, which the next drain takes up, and starts no other.
  Where the outbox can no longer be watched, it says so and exits 1, for its service to restart it.
- After a drain that left nothing waiting, and at most every five minutes, it reads the tags in use
  and the templates into the cache, so the capture box offers what the pool holds now.
- Two drains over one store never send the same operation together: each takes a lease on what it
  sends.

### The outbox

- `notemap outbox` lists what waits, oldest first: its state, when it was made, what it does, what
  it is about, and why the pool refused it where it did. Its id first, for `dismiss`.
- `notemap dismiss ID` lets go of one operation. A refused capture waits until it is dismissed.

### Tags

- `notemap tags` prints the cached tags, one per line, in the pool's order — by frecency — followed
  by the trigger tags no item carries yet *(2026-12-05; it was most used first)*. `--by name` prints
  the same tags by name, folded as the pool folds them. It reads the store alone and answers whether or not the pool
  is reachable. The capture box offers the tags in the same order.
- `notemap completion bash|zsh|fish` prints a completion script that completes commands, flags and,
  after `-t`, tags.

### Configuration

- `$XDG_CONFIG_HOME/notemap/cli.json` (`~/.config` where unset, on macOS as on Linux) holds `url`,
  where the daemon answers, and `tokenFile`, a file holding an access token. A leading `~/` is the
  home directory.
- `picker` names what the capture box opens to attach files: `dialog`, where unset, or `ranger`,
  `yazi`, `lf` or `nnn`. One it does not know is said, as a file that is not JSON is.
- `NOTEMAP_URL` and `NOTEMAP_TOKEN` are read before the file.
- A command that needs the pool and is given no `url` says so and exits 2. `capture` and `tags` do
  not need it.
- The store is `$XDG_DATA_HOME/notemap/cli` (`~/.local/share/notemap/cli` where unset) on Linux and
  `~/Library/Application Support/notemap/cli` on macOS, or `NOTEMAP_DATA` where set. It is apart from
  `notemap` itself, which a daemon run on the same machine keeps as its own.

### Exit codes

- `0` — done: held, drained, listed.
- `1` — nothing was held: no words or files, a file that cannot be read, a capture the client
  refused.
- `2` — the command was used wrongly, or is not configured.
- `3` — held, but not sent: `--wait` ran out, or `drain` left something waiting or refused.

---

## Constraints

- Bun, compiled to one binary per platform with `bun build --compile`. Everything but the capture
  box's drawing runs on Node too, which is what the tests run on.
- The capture box draws with OpenTUI's core renderables.
- Tools named rather than built, each looked for on the `PATH` when it is used and said to be
  missing when it is not there:
  - fuzzy finding: `fzf`, walking with `fd` where it is installed;
  - the file dialog: `zenity` or `kdialog` on Linux, `osascript` on macOS;
  - the clipboard's image: `wl-paste` on Wayland, or `xclip` through XWayland where it is not
    installed; `xclip` on X11; `osascript` on macOS;
  - a terminal file manager, where `picker` names one: its own flag for writing out what was chosen;
  - the editor, run through `sh`, so `$EDITOR` can carry flags.
- The client and its filesystem store, unchanged: the outbox, its leases and the cache are theirs.
- Capturing, attaching a file read from a path, and what a trigger tag asks are shared with the
  Raycast extension through `@notemap/capture`, not copied.

---

## Prior decisions

- **Bun and OpenTUI for the command line** —
  [ADR 77](../adr/0077-the-command-line-runs-on-bun-and-draws-with-opentui.md).
- **Capture never waits on the network.** A capture box exists to be quick; the drain is where
  waiting belongs, and it is not in front of anybody.
- **One source, `cli`,** for the command and the capture box: nothing yet wants them told apart.

---

## Open questions

- [ ] 2026-12-03 — Whether `drain --watch` should wake on the network coming back rather than on its
      pause. A minute is the most a capture waits now; nothing portable says the network changed.

---

## Acceptance criteria

- With the daemon unreachable, `notemap capture hello -t a -f pic.png` exits 0 within a fraction of
  a second, prints an id, and leaves one operation and the picture in the store.
- With `drain --watch` running and the daemon reachable, that capture reaches the pool within a
  second of the command exiting.
- With the daemon unreachable while `drain --watch` runs, a capture reaches the pool within a minute
  of the daemon coming back.
- `notemap tags` answers with the daemon stopped.
- `notemap capture -t todo -a todo.heading=Inbox x` captures with the argument supplied to the
  `todo` template.
- The capture box takes keys before the pool has answered, keeps its words, tags and attachments
  when left with Escape, and attaches a file chosen through fzf, the picker, a pasted path and the
  clipboard's image.
- `id=$(notemap capture -e)` draws the editor on the terminal and leaves only the id in `id`.
- The home-manager module, enabled with a `url` and a `tokenFile`, starts the drain as a user service
  that survives a log-out and log-in.
