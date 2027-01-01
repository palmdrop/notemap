# Rebinding keys

**Date**: 2026-12-30
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/settings.md`
**Closed**: 2026-12-31

---

## Goal

A **Keys** section in settings lists every command with its key, and a person can give a command
another key, take its key away, or put the default back. The keys are the pool's, so every device
follows. The key, the tooltips and the command palette follow at once on the device that changed it.

Independent of keyboard routing (the plan `keyboard-routing`, delivered on its own branch),
and best landed first: what that plan adds to the catalogue then turns up here by itself.

---

## Decided with the developer

- **Keys are global**: one set for the pool, whichever device it is used from. That makes them a
  **pool setting** ([ADR 50](../../adr/0050-pool-settings-are-pool-state.md)), and the change to the
  pool that takes is agreed. Keys per device, copied from one to another, would be held in the pool all
  the same, need devices to be named and listed, and go stale. A device overriding single keys on top of
  the pool's can be added later without changing what is stored, and is not part of this plan.
- **One setting, `keys`, holding only what was changed**: a command's id with its key, or marked as
  having none. A default changed in a later release then reaches every command left alone.
- **A change names one command**, and the pool merges it into what it holds. Sent whole, two devices
  changing two keys would lose one of them. Putting a default back removes the entry.
- **A key of one character never fires while a field has the caret**, whatever its command says. The
  command palette's own command fires in fields, so on a plain `p` it would open at every `p` typed.
  This becomes a rule of the dispatcher rather than a refusal on the page, and the row says the key
  will not work while typing.
- **`esc` and `mod+⏎` cannot be changed.** They are listed with their key.
- **A key already taken is asked about on the row, before anything is saved**: `D is Discard's`, with
  **Take it**, which leaves the other with no key, **Use for both**, and **Cancel**. The two pairs
  shared by default (`e`, `o`) ask nothing while they stand as they are.

What follows from global keys:

- **The pool can only hold yes or no today.** The type, `/v1/settings`, the client's cache and the
  `pool_settings` column, which is checked to be 0 or 1, are all boolean. So this is a change through
  every layer, with a migration that keeps what is stored. It runs by itself at upgrade.
- **Keys can only be changed while the pool answers**, as with every pool setting. Out of reach the
  section is read, and the keys last read go on working.
- **A device that has never read the pool uses the defaults** until its first answer, and so does one
  that has signed out and in again, since that drops the cache. It is the one place a pool setting
  falls back to a default rather than to off: no keys at all would be worse.
- **Every change is an entry in the log** and a write to the mirror.

Confirmed on top:

- **The value is a map of command id to key**, `null` meaning no key: `{"discard": "x", "copy": null}`. A
  change over `/v1` names one command and its key, or resets it, which removes the entry.
- **Core checks the shape and not the words**: ids and keys are strings to it, of a bounded number and
  length. The catalogue is the shell's, and core does not learn it.
- **A chosen key survives a release** ([ADR 81](../../adr/0081-a-live-pool-changes-only-by-migration.md)).
  An id the running shell does not know is kept and ignored, and renaming an id carries its key over.
- **Everything in the catalogue is listed**, motions, places and commands with no default key
  included, under the catalogue's own headings.
- **Two commands on one key say so on both rows.** The page cannot say where one hides the other,
  since the catalogue does not hold where a command is live
  ([ADR 87](../../adr/0087-command-ids-are-a-typed-catalogue-which-holds-no-deeds.md)). It says `the
  nearer one answers where both can be reached`.
- **One press, not a sequence.** `gg` stays in `docs/todo.md`.
- **Keys inside a control are not commands and are not listed**: the arrows, `⇥`, `⏎` and `⌫` of a
  line and its offer.

---

## Tasks

### Phase 1: the pool holds the keys (no dependencies)

- [x] Branch `agent/rebinding-keys` from `main`
- [x] Core: a second type of pool setting beside boolean, the `keys` setting, its default of nothing
      changed, the merge, and what refuses a malformed one
- [x] The store: the column holds any setting's value, by a migration that carries over what is there
- [x] `/v1/settings` reads and changes it; the generated client types; the client's cache
- [x] The mirror's record and the log's entry carry the new value. The log says which command and which
      key, not the whole set
- [x] Pool settings, the section, goes on drawing yes and no settings alone
- [x] Tests: the migration over a pool with `unfurl` stored on, off and not at all; two changes to two
      commands both kept; an entry removed; each refusal; a mirror record of each type read back
- [x] Commit

Verify: `pnpm check` and `pnpm test:stack` pass. A copy of a pool made by the last release opens with its
link preview setting as it was.

### Phase 2: a chosen key wins (depends on 1)

- [x] `chordFor` answers the chosen key, then the default. The catalogue stays a plain table of
      defaults, and its callers move to the answer that reacts
- [x] The dispatcher's rule for a one-character key in a field, tested for an input, a textarea, a select
      and an editable element, with a command that fires while writing
- [x] A test that holds every id released so far, failing when one is gone without a rename
- [x] Tests: chosen, taken away, reset, unknown id ignored, never read, read once and then out of reach;
      `back` and `commit` not overridden by a stored value; a tooltip and a command palette row redrawn
      on a change
- [x] Commit

Verify: `pnpm --filter ui test` passes. With Discard's key changed over `/v1`, a reload discards on that
key, no longer on `D`, and Discard's tooltip names it.

### Phase 3: which presses can be a key (depends on 2)

- [x] One function that takes a press and answers the chord, or why it cannot be one: `esc` and
      `mod+⏎`, `⇥`, a modifier alone, a dead key, a composition under way, what the browser never gives
      a page (`mod+w`, `mod+t`, `mod+n`), and what editing needs (`mod+a`, `c`, `v`, `x`, `z`)
- [x] Settle AltGr and Option (see Unknowns), in `chord` itself
- [x] Tests for each refusal, and for `[` typed the way Swedish keyboards type it
- [x] Commit

Verify: `pnpm --filter ui test` passes, and `[` and `]` step between items on a Swedish layout on Linux.

### Phase 4: the section (depends on 1, 2, 3)

- [x] **Keys**, under `the pool` in settings, and its `Go to` entry in the catalogue
- [x] The list by heading, with a line that narrows it by name and by key
- [x] A row pressed waits for a key and says so. The press goes no further, `esc` cancels, and leaving
      the row cancels
- [x] The question where the key is taken; `Clear` on a row that has a key, `Reset` on a changed one, and
      `Reset all`, which asks first
- [x] Out of reach, a change under way and a change refused, each said as Pool settings says them
- [x] Usable by keyboard alone, and what changed is announced to a screen reader
- [x] Tests: each way a row changes, each answer to the question, fixed rows inert, a press while
      waiting reaching no command
- [x] Commit

Verify: `pnpm check` passes. On a stage: give Discard `x`, see it on the row's hover icon and in the
command palette, and discard with it. In a second browser, reload, and it is `x` there too. Reset all, and
`D` is back.

### Phase 5: docs (lands with the rest)

- [x] ADR: keys are the pool's, only changes stored and merged one at a time, a second type of pool
      setting, and that sharing a key is allowed and said. A row in the ADR README, and its number
      against ADR 47, 50 and 87
- [x] `core.md`, `http-v1.md` and `client.md`: a pool setting is no longer always yes or no; `actions.md` no longer says the keys are not configurable; `settings.md` describes the section
- [x] `CONTEXT.md`: **Binding** is the default, or the key a person chose
- [x] `docs/todo.md`: rebinding ticked
- [x] Status, `docs/plans/done/`, links; commit

Verify: `pnpm lint` passes.

---

## Unknowns

- **One set of keys, several keyboards.** A key chosen on one layout may not be typable on another. The
  shell cannot tell. The section shows it, and it can be changed from either.
- **A shell older than its daemon**, installed and not yet reloaded, reads a setting of a type it does not
  know. Expected to be ignored, since it asks for settings by name, except in its Pool settings section.
  Fallback: the daemon answers the new setting apart from the old list.
- **`[` and `]` may already be dead on some keyboards.** `chord` reads a press with Alt held as
  `alt+[`. A Mac's Swedish layout types `[` with Option, and Windows reports AltGr as Ctrl with Alt.
  Read from the code, not tried. Expected fix: a character that Alt or AltGr was used to type is that
  character. Fallback, where a browser cannot tell typing from a shortcut: leave it, and the page lets
  the person choose another key.
- **What Firefox and Safari keep for themselves** differs from Chromium. Fallback: refuse only what all
  three keep, and say on the row that the browser may take the rest.
- **A phone.** The section is useless without a keyboard, but a tablet may have one. Drawn at every
  width unless the developer would rather hide it.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A new test must fail with its fix reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
