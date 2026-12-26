# Review: Manual says where it went

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/HEAD...HEAD` on `agent/manual-says-where`, PR #188
**Plan**: `docs/plans/done/manual-says-where.md`
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/mirror.md`,
`docs/specs/shell/routing.md`, `docs/specs/shell/row.md`, `docs/specs/shell/actions.md`,
`docs/specs/shell/log.md`, `CONTEXT.md`

---

## Overall

The plan is built as decided. The record shape, the migration (two nullable columns, existing rows
untouched, a test at 39 → latest), the filter, summary and frecency counting, `amend`,
`/v1/marks/words`, the sheet's Manual mode and the batch are all there, and `pnpm check` is green.
The finding that matters is batch idempotency. Commit 4631b0a2 replaced the log read with "an item
already holding a mark is skipped", so a batch the outbox sends again answers `skipped` for the
marks it made the first time. That loses the batch's undo and misreports what it did. The specs the
plan lists describe what landed. Two specs outside that list, `client.md` and `shell.md`, now
contradict the code.

---

## Bugs

### 1. A batch of marks sent again loses its undo and says it marked nothing

`packages/core/src/pool/batch.ts:160` — `marked` skips any item that already holds a Manual mark.
The mark record does not carry the batch: `markProcessed` puts `batch` only on the `routed` log
entry (`routing/records.ts:57`), and `routingRecordParams` writes the `batch` column only from
`record.applied?.batch`. So the pool cannot tell "this batch's mark" from "some earlier mark".

```
batch reaches the daemon, marks A B C → answer lost (timeout / drop)
→ outbox treats it as unreachable and resends with the same batch id
→ byHand(A|B|C) is true → every outcome is `skipped`, with no record
→ undoingMarks (apps/ui/src/lib/batch/undoing.ts:11) finds no `marked` → no undo offered
→ status line: "0 items marked, 3 already manual"
```

The marks are real and can only be undone one by one from each record's page. The spec states
this behaviour (`core.md:446`, `http-v1.md` "and so does a mark the batch made the first time"),
but it contradicts the same section's "Sending a batch again is safe. What landed answers as it
stands." A tag's reservation answers `reserved` again on a resend because the record keeps its
batch. A mark should get the same treatment.

Fix: write the batch on the mark's own record (the `batch` column is free for a `user` target, so
no migration). Then `marked` answers `marked` with the standing record whose batch matches, as
`reservedBy` does for a tag, and skips only marks this batch didn't make.

---

## Design

### 2. "An item is marked once" holds for a batch only

`docs/specs/core.md:446` justifies the skip with "since an item is marked once". The single route
says the opposite, in `http-v1.md:980` and in the route description at
`apps/daemon/src/routes/definitions/routing.ts:37`: "Marking an item processed twice appends two
records and is not refused." Only the shells enforce once-only, by drawing Manual unavailable. The
pool now has two rules for the same act, depending on whether it came through `batch`. Either
`markProcessed` refuses a second mark, or the batch's reason for skipping is "this batch's own mark"
(finding 1), not "marked once". The spec should say one thing.

### 3. `client.md` and `shell.md` no longer describe the code

These two aren't in the plan's spec list, but this branch changes the behaviour they describe:

- `docs/specs/client.md:419`: the routing kinds list stops at `delivery-reinstated`. The code adds
  `mark-amended` (`packages/client/src/actions/kinds.ts`), and `catching-up.ts` re-reads an item on
  it, which the "watcher reads the item again" list (`client.md:371`) doesn't mention.
- `docs/specs/client.md:529` and `:538`: a batch is "one tag, untag, archive or unarchive", "drawn
  as each item's own operation would be". The code adds `mark`, which is deliberately not drawn
  until answered (`outbox/kinds/batch.ts`).
- `docs/specs/shell.md:479`: "Seven kinds are said out loud and no others". `mark-amended` now has
  `notice: true` (`apps/ui/src/lib/log/kinds.ts`), making eight.
- `core.md` doesn't say that a mark's `routed` entry now carries `place` and `note`.
  `shell/log.md` depends on that ("as the entry left them").

---

## Minor

### 4. `byHand` names a check for any Manual mark

`packages/core/src/pool/batch.ts:52`, `:77`. In `CONTEXT.md`, "by hand" is a mark with no place.
This step is true for a mark naming a destination or words too. A name like `alreadyMarked` would
fit. If finding 1 is fixed as suggested, the step changes shape anyway.

### 5. The skip check and the mark are two transactions

`batch.ts:166`. `byHand` reads `store.routingRecords` outside the transaction that
`markProcessed` opens, so two overlapping batches on one item can both pass the check and mark it
twice. That's unlikely with one person, and moving the check inside the transaction closes it.

### 6. Words matching a destination compare by `toLowerCase`, not by the fold

`apps/ui/src/lib/routing/manual.ts:20`. The rest of the picker narrows with `@notemap/text`'s
folding. So `eclair` written as words is still offered beside a destination named `Éclair`, and a
typed `Éclair` gets a `+ Éclair` fresh row next to the destination.

### 7. Change on a by-hand mark puts the caret on the line, not the note

`apps/ui/src/components/quick/ManualFields.svelte:59`. `shell/routing.md` says Change opens "the
caret in the note". With no initial place, the line is focused instead. That's arguably the better
behaviour, but the spec and the code should agree.

### 8. The marked suggestion jumps back to the top when earlier words arrive

`ManualFields.svelte:74`. The effect resets `at` on every change to `rows`, and `rows` changes when
`markWords` answers after mount. If someone types and arrows down before the answer arrives, the
marked row goes back to 0, and `⏎` takes a different place than the one highlighted a moment
before.

### 9. Words of only whitespace pass the daemon

`apps/daemon/src/schemas/routing.ts`: `words: z.string().min(1)`. The UI trims, but `/v1` accepts
`{ "words": "  " }`, and that then shows up in `/v1/marks/words`.

---

## Non-issues

- **A batch of marks isn't drawn optimistically**: the pool can refuse the place it names, as
  `actions.md` states.
- **`amendMark` keeps a retired destination the mark already named**: specified, and otherwise a
  note on such a mark could never be changed.
- **`/v1/marks/words` groups by the words as typed**: specified, two spellings are two entries.
- **`LogRow` draws a mark from the entry, not the held record**: deliberate, so an amended mark's
  older entries keep saying what they said.
- **`markProcessed` is a direct call, not an outbox operation**: noted in the plan, since no older
  build ever queued one.
- **`ADD COLUMN ... REFERENCES ... CHECK` with no table rebuild**: valid in SQLite with a null
  default, and existing rows pass both checks. No operator action at upgrade.
- **The mark's summary entry key is `user:<destination>` in the store and matched by `destination`
  in the client**: both keep one by-hand entry plus one per destination named, in order.

---

## Resolution

1. Fixed in 16dd663d. A batch's mark keeps the batch in the record's `batch` column, which a
   Manual mark didn't use, so no migration. A resend answers `marked` with the same record.
   `markInBatch` does the check and the mark in one transaction.
2. Fixed in 16dd663d. `core.md` says a batch never marks an item twice. A single `markProcessed`
   is still not refused, as before, since the shells never offer it twice. Superseded: a single
   `markProcessed` now refuses `already-marked` too.
3. Fixed in 16dd663d. `client.md`'s routing kinds, the watcher's re-read list and the batch kinds
   now include the mark. `shell.md` says eight kinds. `core.md` says a mark's `routed` entry
   carries its place and note.
4. Fixed in 16dd663d. `byHand` is gone; the check moved into `markInBatch`.
5. Fixed in 16dd663d, with 1.
6. Fixed in 16dd663d. The same-words check folds. The picker's own `search` in this base folds
   case only, so a typed `eclair` still doesn't narrow to `Éclair`. That is left to the picker.
7. Fixed in 16dd663d, in the spec. The caret goes in the note where the mark said a place, and on
   the line where it was by hand.
8. Fixed in 16dd663d. The walked suggestion is held by what it is, not its index.
9. Fixed in 16dd663d. `words` must hold something other than whitespace.
