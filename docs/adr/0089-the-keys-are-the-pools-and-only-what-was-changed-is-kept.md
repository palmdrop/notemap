# 89. The keys are the pool's, and only what was changed is kept

**Date**: 2026-12-31
**Status**: Accepted — amends
[ADR 47](0047-a-command-is-published-by-the-surface-and-a-binding-names-its-key.md),
[ADR 50](0050-pool-settings-are-pool-state.md) and
[ADR 87](0087-command-ids-are-a-typed-catalogue-which-holds-no-deeds.md)
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

[ADR 87](0087-command-ids-are-a-typed-catalogue-which-holds-no-deeds.md) gave every command an id and
a default key, held where a page can list them all. A person can now be given a way to change the
keys. That left open whose the changed keys are, what is stored of them, how two devices changing
them at once do not lose one another's, and what happens where two commands end up on one key.

---

## Decision drivers

- **One answer wherever a person sits down.** A key learned on one device should work on another.
- **A default improved in a later release reaches** whoever never changed it.
- **What a person chose is kept** through every upgrade
  ([ADR 81](0081-a-live-pool-changes-only-by-migration.md)).
- **Core stays free of the shell**: which commands exist is the shell's to know.

---

## Considered options

1. **Keys per device**, in the browser's own storage, as the theme is.
2. **Keys per device, held by the pool**, copied from one device to another.
3. **Keys of the pool**: one set, as a pool setting, stored whole.
4. **Option 3, storing only what was changed**, and changed one command at a time.

---

## Decision outcome

Chosen: **Option 4**.

**The keys are a pool setting, `keys`, of a second type.** ADR 50 knew booleans alone. The value is a
map of command id to key, `null` meaning no key, and its default is empty. The settings column holds
any setting's value as JSON, by a migration that carries over what was there.

**A change names one command**: `{ "command": "discard", "key": "x" }`, or `"reset": true` in place of
a key, which removes the entry. The pool merges it into what it holds, so two devices changing two
keys keep both. The log says that command and its key, never the map.

**Core checks the shape and not the words.** An id and a key are strings of at most 64 characters, and
at most 500 commands are held. A map with an id the running shell does not know is kept, and that
id ignored. A renamed id carries its key over by a table in the shell, and a test holds every id
there has been.

**A key somebody chose wins over the default, except on `back` and `commit`**, which are fixed
whatever the pool holds.

**A client that has not read the pool uses the defaults.** This is the one place a pool setting does
not fail closed: no keys at all would be worse, and a default key asks nothing of anybody.

**A person reads "keyboard shortcut"** for what the pool and the code call a key: a **binding** in
the glossary.

**Sharing a key is allowed, and said.** The page asks before a key is taken from another command, and
says on both rows where one is shared. It cannot say where one hides the other, since nothing
declares where a command is live.

**A key a field takes for itself never fires while the field has the caret**: a character, or a key
that writes, deletes or moves the caret. ADR 47 let a command ask to fire from a field, which was
safe while its key was `mod+k`. On a `p` it would fire at every `p` typed.

### Consequences

- **Good**: a key changed on one device is changed on all of them, and an untouched command follows
  its default.
- **Good**: a third type of pool setting costs a case, not a column.
- **Bad**: keys can be changed only while the pool answers.
- **Bad**: a key chosen on one keyboard may not be typable on another, and the shell cannot tell.
- **Bad**: an id in the catalogue is now stored data. Renaming one takes an entry in the table.
- **Neutral**: a device may be given its own key for a command later, on top of the pool's, without
  changing what is stored.

---

## Pros and cons of the options

### Option 1

- **Good**: nothing changes in the pool, and it works out of reach.
- **Bad**: every device is set up by hand, and an installed shell and a tab may differ.

### Option 2

- **Good**: a phone and a desk may differ.
- **Bad**: devices have to be named and listed, and copies go stale.

### Option 3

- **Good**: the simplest value to read.
- **Bad**: two devices changing two keys lose one, and every default is frozen on the day the first
  key is changed.

### Option 4

- **Good**: merges by itself, and stores nothing nobody chose.
- **Bad**: a change has a shape of its own, unlike the value it changes.

---

## More information

The plan was [rebinding keys](../plans/done/rebinding-keys.md).
