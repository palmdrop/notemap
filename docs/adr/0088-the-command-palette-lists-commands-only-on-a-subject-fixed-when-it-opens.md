# 88. The command palette lists commands only, on a subject fixed when it opens

**Date**: 2026-12-30
**Status**: Accepted
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

[ADR 87](0087-command-ids-are-a-typed-catalogue-which-holds-no-deeds.md) made every deed on one clear
subject a command that says what it acts on, so a list of them can be drawn. Three things were left
open by it:

- whether such a box finds commands alone, or captures and places in the pool as well;
- what its rows act on, when a surface republishes its commands each time the selection moves, an
  item leaves the queue or a delivery lands, and all of those can happen while the box is open;
- how it reaches a deed on one of several things, as revoking one access token is, which ADR 87 left
  without a command.

---

## Decision drivers

- **Nothing is done to a capture other than the one the person read.** Discard is one of the rows.
- **What is listed is what can be done here and now**, so the box holds no table of its own.
- **Short enough to read** before anything is typed.
- **One definition per deed.** A button and a row in the box cannot differ in what they do or ask.

---

## Considered options

For what is listed:

1. **Commands only.**
2. **Commands and captures**, searched by the same line.

For what the rows act on:

1. **The live selection**, whatever it is when `⏎` is pressed.
2. **The subject when the box opened**, its commands leaving with it.
3. **A copy of the commands** as they were when the box opened.

For a deed on one of several things:

1. **An entry for each thing**: "Revoke laptop", "Revoke phone".
2. **One entry and a second step**, which lists the things.
3. **Leave them out**, as ADR 87 did.

---

## Decision outcome

**Commands only.** Places are among them, as "Go to: Feed". Finding a capture is the search each list
already has, which reads the pool, pages and can fail; a line that does both has to say which it is
doing.

**The subject is fixed when the box opens.** It is named in a heading. The commands themselves are
read live, so a refusal that comes or goes is drawn, but one on a subject that was not there when the
box opened is never listed. When the subject goes its commands go. They are looked up once more after
the box has closed, since giving the caret back can move the selection.

**A second step.** A command offers one of three things: a deed, a place, or **choices**. Choices are
one of several things, or one of several values: a theme, an order, a view of the log. Taking the
command lists them. With nothing to choose the command is not listed, unless it is refused, and with
one it still asks which, so a person sees what is about to be acted on.

### Consequences

- **Good**: `mod+k`, `dis`, `⏎` cannot discard a row that arrived under the box.
- **Good**: the list stays as long as the catalogue, however many tokens or records there are.
- **Good**: a choice of a value is reached by keyboard without a key of its own.
- **Bad**: one more press for a deed on one of several things.
- **Bad**: typing a token's name into the first step finds nothing. The name is only known to the
  second.
- **Neutral**: a subject that leaves while the box is open takes its heading with it, and the box
  shrinks under the person.

---

## Pros and cons of the options

### Commands and captures

- **Good**: one box finds everything.
- **Bad**: results that arrive late, from a pool that may be out of reach, move the rows a person is
  about to press `⏎` on.

### The live selection

- **Good**: nothing to hold.
- **Bad**: the row read and the row acted on can be two captures.

### A copy of the commands

- **Good**: the list never changes while it is read.
- **Bad**: a command closes over its surface's state. A kept one can act on a surface that has gone,
  or past a refusal that has come since.

### An entry for each thing

- **Good**: one step.
- **Bad**: a feed with a long record list, or ten tokens, buries what the page itself offers.

---

## More information

The plan was [the command palette](../plans/done/command-palette.md). How it behaves is in
[the shell's spec](../specs/shell/actions.md#the-command-palette).
