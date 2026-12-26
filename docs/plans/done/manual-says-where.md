# Manual says where it went

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/mirror.md`,
`docs/specs/shell/routing.md`, `docs/specs/shell/row.md`, `docs/specs/shell/actions.md`,
`docs/specs/shell/log.md`, `CONTEXT.md`
**Closed**: 2026-12-26

---

## Goal

Marking an item Manual opens the quick route sheet in Manual mode. You say where the item went
(a configured destination, words of your own, or by hand) and add an optional note. The record
keeps both and the row shows them. They can be changed afterwards without losing what they said
before, and a batch of marked rows can be given one Manual.

---

## Decided

- **The words.** A Manual mark's **place** is where it went: a destination, words of your own, or
  by hand. Changing a mark afterwards **amends** it. `CONTEXT.md` widens both terms. Place is
  where an item went, a spot in a destination or a Manual mark's answer. Amend covers a Manual
  record as well as a capture.
- **The sheet.** `m` and every Manual button open the quick route sheet in a Manual mode. Its
  first field is where the item went. It suggests configured destinations first, then the words
  earlier marks used, most used first.
- **Keys.** `⏎` or `⇥` takes the marked suggestion, or the typed words as words of your own, and
  moves to the note. On an empty field, either one takes **by hand**. `⏎` in the note commits.
  `Ctrl+⏎` commits from either field; with nothing typed, the mark is by hand, which is today's
  mark.
- **A destination named by hand counts as gone there.** The destination filter and the routing
  summary include it. A destination's remembered values do not, since no arguments were given.
- **The row line** is the check icon, then where it went, then the note: `✓ vault  margins of
  p.12`. It says `Manual` only for by hand.
- **Changing it afterwards.** Where the mark went and its note can be changed later. The record
  shows the new values, and the log gets an entry with the old ones. Undo (cancel) still works.
- **Batch.** The batch header gains Manual, which opens a sheet like Tag's with the same two
  fields and marks every row it holds.
- **A destination that a mark names can't be deleted**, only retired, as for any record that names
  one (`DELETE /v1/destinations/{id}`).

---

## To design with the developer

The record's shape and the words for it are interface decisions, so they are settled before phase
1 is built:

- **The target.** One candidate is `{ kind: "user", place?: { destination } | { words }, note? }`,
  with `place` absent meaning by hand. `note` already exists end to end, and no shell writes it yet.
- **The route** for changing a mark afterwards: `POST /v1/routing/{record}/amend`, beside
  `withdraw` and `cancel`.
- **The read** that suggests earlier words: a list of the words earlier marks used, ordered by
  frecency like the other lists you pick from.
- **Frecency.** Does a mark to `vault` count as a use of `vault` when the destination list is
  ordered? Recommended: yes, since it is a pick of that destination.

---

## Tasks

### Phase 0: branch

- [x] Branch `agent/manual-says-where`

### Phase 1: the record (no dependencies)

- [x] The target shape decided above, in `core/src/types/domain/routing.ts`. `markProcessed`
      takes it, and a destination that doesn't exist, or is retired, is refused.
- [x] A migration in `store-sqlite`: two nullable columns on `routing_records` for a
      destination and for words, both `CHECK`ed to a `user` target. Every record already stored
      reads back as by hand. Existing rows are left alone.
- [x] The destination filter and the routing summary (`RoutedTo`) count a mark that names a
      destination. `remembered` keeps reading only `target_kind = 'destination'`.
- [x] The mirror's item carries the new fields. The field is additive, so a mirror file written
      before stays valid as it stands.
- [x] Commit

Verify: `pnpm --filter @notemap/core test`, `pnpm --filter @notemap/store-sqlite test`. A
migrated pool at the previous version keeps every manual mark, by hand.

### Phase 2: over `/v1` (depends on 1)

- [x] `mark-processed` takes the new body, and the route definition and its schema follow.
- [x] The read of earlier words.
- [x] Amend: core method, route, and its log entry (`mark-amended`) carrying what the mark said
      before. Only a Manual record (a `user` target) can be amended; a delivery is refused.
- [x] `@notemap/client`: `markProcessed` and `amend` through the outbox. An operation queued by
      an older build, with no new fields, still sends as by hand. *Landed as direct calls, as every
      routing call is: `markProcessed` was never an outbox operation, so no older build queued one.*
- [x] Commit

Verify: `pnpm check`, then `pnpm test:stack`.

### Phase 3: the sheet (depends on 2)

- [x] The quick route sheet's Manual mode (`ui/src/lib/routing/quick.ts` and the sheet). The
      destination line suggests destinations, then earlier words. The keys are as decided.
- [x] `m`, the item bar's Manual and the route page's Manual open it. The held row's Undo is
      unchanged.
- [x] The row's record line, the record page (`components/record/Record.svelte`) and the log
      draw the mark's place and the amend entry.
- [x] Changing a mark afterwards, from the record page.
- [x] Commit

Verify: `pnpm check`; stage the branch and mark one item each way: by hand, to a destination, to
words of your own, with and without a note, and with `Ctrl+⏎`.

### Phase 4: batch (depends on 3)

- [x] Manual in `components/batch/Marked.svelte`, opening a sheet beside `BatchTags.svelte` with
      the two fields. Every marked row is marked. What it says after, and its undo, follow batch
      Discard.
- [x] Commit

Verify: `pnpm --filter ui test`; on the stage, mark three rows by batch and undo them.

### Phase 5: docs

- [x] `CONTEXT.md`: **Place** and **Amend** widened as decided; **Processed** and **Routing
      record** mention a Manual mark's place.
- [x] Every spec listed above. Remove the item from `docs/todo.md`.
- [x] Commit

---

## Unknowns

- **Whether the quick route sheet can take a mode** without forking the sheet. If it can't, the
  Manual sheet reuses `DestinationLine.svelte` inside its own sheet.
- **A migration on `routing_records`.** `ALTER TABLE ADD COLUMN` takes a `CHECK` and a
  `REFERENCES` that defaults to null. If a constraint needs more than that, the table is rebuilt
  in the migration, copying every row, and the PR says so.
- **Words of your own that match a destination's name exactly but weren't taken.** The sheet
  marks the destination first, so `⏎` takes it. Typed words are only kept as words when nothing
  is marked.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
