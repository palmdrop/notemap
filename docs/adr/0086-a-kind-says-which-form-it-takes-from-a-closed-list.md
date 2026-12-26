# 86. A kind says which form it takes, from a closed list

**Date**: 2026-12-26
**Status**: Accepted
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

The web shell knew every destination kind by name. A table gave each kind its label, another
gave the withdraw question its unit, and a switch picked its icon. A new kind needed a change in
`apps/ui` before it was drawn as anything but a file. Its label and unit are words, so the kind
can serve them as they are. An icon is not a word. How does a kind tell a shell how to draw it?

---

## Decision drivers

- **A new kind needs no change in a shell** to be named and counted.
- **Core holds nothing visual.** An icon is one shell's choice: the terminal draws none, and the
  web shell's icon set is its own.
- **A shell can draw every value it can be sent.** A value it has no drawing for falls back to a
  generic icon and looks broken.
- **A kind is offline-readable.** The client caches the kinds, so whatever a kind says is drawn
  with the daemon stopped.

---

## Considered options

1. **The shell keeps a table by kind name**, as it did.
2. **The kind names its icon**, from the web shell's icon set, or sends the drawing.
3. **The kind names its form as free text**, and each shell maps the forms it knows.
4. **The kind names its form from a closed list in core**: `folder`, `remote-folder`, `board`,
   `bookmarks`. Each shell maps every form to its own drawing.

---

## Decision outcome

Chosen: **Option 4**. The list is a type in core, and every kind declares one of its values. A
new kind either takes a form already on the list, or adds one to core and to every shell's map in
the same change. The type makes a shell's map from form to icon fail to compile where it misses a
form.

### Consequences

- **Good**: `apps/ui` names no kind. The labels, the units and the forms all come from
  `/v1/destination-kinds`.
- **Good**: a form says what a kind is like, so a shell may draw it however suits the shell.
- **Bad**: a kind of a new shape still needs a change in core and in the shell. That change is
  one entry in each, where the change it replaced touched three tables.
- **Neutral**: a shell still has a fallback, for a kind it has not read yet and for a kind the
  cache does not hold.

---

## Pros and cons of the options

### Option 1

- **Good**: nothing to serve.
- **Bad**: every kind is named in the shell, three times over.

### Option 2

- **Good**: a new kind needs no change anywhere else.
- **Bad**: core and every adapter learn the web shell's icon names, or carry drawings. A shell
  with another icon set cannot use them.

### Option 3

- **Good**: a new kind needs no change in core.
- **Bad**: a shell cannot know it has a drawing for every form. A typo is a kind drawn as a file,
  and nothing fails.

### Option 4

- **Good**: the type checker finds a form a shell does not draw.
- **Bad**: adding a form is a change in core.

---

## More information

The plan was [kinds say what they are](../plans/done/kinds-say-what-they-are.md). Revisit if
kinds start arriving from outside this repository, where a change to core would no longer come with
the kind.
