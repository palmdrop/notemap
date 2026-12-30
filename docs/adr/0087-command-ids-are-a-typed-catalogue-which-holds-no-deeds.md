# 87. Command ids are a typed catalogue, which holds no deeds

**Date**: 2026-12-30
**Status**: Accepted
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

[ADR 47](0047-a-command-is-published-by-the-surface-and-a-binding-names-its-key.md) made a deed, its
key and its refusal one definition, published by the surface that holds what the deed needs. An id
was a plain string, and a flat table gave some ids a chord. Three gaps showed once more was asked of
it than a keyboard.

- Many deeds had no command: a batch's, a record's, everything in settings. Their buttons were
  wired by hand, and several tooltips spelled a key by hand too.
- One id meant two deeds. `edit` was a capture's edit and the capture box's field, and `open` was an
  item and its History. Other ids were one deed under several names: `close`, `deselect` and two
  `back`s.
- A command did not say what it acted on, so a list of commands could not either.

ADR 47 claimed that a settings page or a palette needs no new seam. **That was wrong.** The stack
says what can be done here and now, and a page for rebinding keys has to list every command,
including those of surfaces that are not mounted. Its own "Bad" under the chosen option, that what
exists is answerable only while something is mounted to ask, was the missing seam.

What has to be known about a command when nothing publishes it, and where is that held?

---

## Decision drivers

- **A list of every command**, with a name and a heading, without mounting anything.
- **Deeds stay where their state is.** ADR 47's reason for publishing still holds: the interesting
  commands close over the selected row.
- **A mistyped or forgotten id is found by a machine**, not by a key that does nothing.
- **One key means one deed to a person**, wherever they are and however many things it is done to.

---

## Considered options

1. **Keep the bindings table and string ids**, and add a table of names beside it.
2. **A registry of whole commands**, the deeds included, with surfaces switching them on.
3. **A static catalogue of ids**, each with a name, a heading and a default chord. Surfaces publish
   the deeds, and an id outside the catalogue does not compile.
4. **Option 3, with contexts**: each entry also names where it is live, so that two commands on one
   chord can be refused where their contexts meet.

---

## Decision outcome

Chosen: **Option 3**. ADR 47 stands with these additions.

**The catalogue replaces the bindings table.** Per id it holds a name, a heading for people, a
default chord where there is one, and two flags: `motion`, for what only moves through a surface or
marks rows, and `fixed`, for a chord that is never rebound. It holds no closures. The name is the
word a button carries unless the surface gives another.

**`back` and `commit` are one command each**, on `esc` and `mod+⏎`, both fixed. Every surface has a
way out and many have a thing to send, and a person changing keys should not meet five entries for
one gesture. The surface labels its own: Cancel, Close, Save, Capture, Route.

**An id is one deed.** Going into the capture box's field is `write`, and an item's History is
`history`. Each keeps the key it had, so `e` and `o` are the two keys shared on purpose.

**A batch's deed is the same deed.** It has the id and the key one row's has. While rows are marked
one row's commands are not published, so `D` cannot mean the cursor's row. What asks still asks.

**A command says what it acts on**, `on`: a capture, a batch, or a named record, destination,
template or account. A command about the surface has none.

**Two commands may share a chord.** The innermost live one wins, as before, and nothing declares
which contexts meet.

### Consequences

- **Good**: a settings page can list every command and its key from the catalogue alone, and a
  palette can say what each live command acts on.
- **Good**: a wrong id is a type error, a test fails on an entry nothing publishes, and a tooltip
  cannot disagree with its key.
- **Bad**: a new command is two edits, one in the catalogue and one where it is published.
- **Bad**: nothing warns when a rebound key hides another command on some surface. A page for
  rebinding has to say it, or accept it.
- **Neutral**: finding every publisher is a search of the source for ids, not a mounted check. It
  shows that something builds a command, not that a person can reach it.

---

## Pros and cons of the options

### Option 1

- **Good**: the smallest change.
- **Bad**: two tables to keep in step, and a mistyped id is still a dead key.

### Option 2

- **Good**: one place to read everything.
- **Bad**: selection, open edits and form state would have to be hoisted out of the surfaces that
  own them. ADR 47 refused this for that reason, and nothing has changed.

### Option 3

- **Good**: what is static is in one place, and what is live stays on the surface.
- **Bad**: the catalogue cannot say where a command is live.

### Option 4

- **Good**: a clash can be found before it is met.
- **Bad**: contexts have to be declared and kept true for every surface, to guard two pairs that are
  shared on purpose.

---

## More information

The plan was [commands everywhere](../plans/done/commands-everywhere.md). The
[command palette](../plans/done/command-palette.md) is built on this.
