# The client says how an operation drained

**Date**: 2026-12-23
**Status**: Done <!-- Todo | In progress | Done -->
**Spec**: `docs/specs/client.md`, `docs/specs/cli.md`, `docs/specs/shell/row.md`
**Closed**: 2026-12-23

---

## Goal

A shell learns how its own capture left the outbox (landed, refused or dropped) from
`client.drained(operation)` and reads how long each item's work has waited from `client.undrained`.
Nothing in the CLI, `@notemap/capture`, Raycast or the UI scans the outbox to answer either
question.

---

## Decisions

From card H of the 2026-12-23 architecture review, settled in a grilling on the same day:

- `capture()` answers `{ item, operation }`, the same way `tag()` already answers its operation.
- `drained(operation)` answers `{ kind: "landed" } | { kind: "refused"; failure? } |
  { kind: "dropped" }`. Dropped means it was recalled, dismissed, or cancelled by an opposing
  operation, and never sent. The outbox records the exit when it takes it, so the answer never
  rests on absence alone. The client remembers every exit for as long as it runs, so an operation
  that left before `drained` was called still gets its real answer. An id the client never held
  rejects.
- An operation another process over the same store took out of it answers `landed`. The store
  does not say how that process ended it. Recall is the only way a non-refused operation leaves
  without landing, and it is by tag and per process. The spec says exactly this, and no comment
  claims more.
- `undrained` becomes `Observable<ReadonlyMap<ItemId, Timestamp>>`. For each item the value is the
  `at` of its earliest undrained operation. `undrained-since.ts` goes away. After a reload a row's
  waiting dot shows the work's real age, which is how `waited()` already counts it.
- Each shell keeps its own deadline: the CLI's `--wait` and Raycast's `settleMs`. A deadline that
  passes reads as waiting.
- Out of scope: `refused.ts` and the Bell (listing refused captures is a different job), and the
  `subscribe().unsubscribe()` snapshot idiom (the deferred `get()` question).

Nothing stored changes shape. The exits live in memory, `undrained` is derived, and
`PendingOperation` and the store's rows stay as they are.

---

## Tasks

### Phase 1: `drained` says how, and `capture` answers its operation (no dependencies)

- [x] Create branch `agent/capture-says-how-it-drained`
- [x] Outbox: record each exit as it is taken. `landedHere` records landed, including when the
      store fails to remove the entry. `drop` from recall, dismiss and an opposing enqueue records
      dropped. An operation gone from the store under another process records landed.
- [x] `drained` answers the exit, or refused with its `failure` while a refused entry stays, and
      rejects an id this client never held. Its type is exported from `@notemap/client`.
- [x] `capture` answers `{ item, operation }`. Update `Capture.svelte` and
      `@notemap/capture`'s `capturing`, so that `capturing` returns the operation beside the item.
- [x] Client tests: landed, refused with failure, dropped by recall, dropped by an opposing
      operation, dropped by dismiss, already left before the call, never held, gone under another
      process. Each one checked against a revert.
- [x] `docs/specs/client.md`: the paragraph "One operation can be waited for", and `capture`'s
      answer. CONTEXT.md: the Outbox entry names the three ends.
- [x] `git commit`

**Verify**: `pnpm check` exits 0.

### Phase 2: `undrained` carries since (depends on nothing in phase 1)

- [x] `undrained` answers a map from item to the earliest `at` of its undrained operations. Its
      comparison changes from ids to ids and times.
- [x] Delete `apps/ui/src/lib/client/undrained-since.ts`. `Row.svelte` and `Item.svelte` read
      since from the map. `firing.ts`'s `landed(item)` keeps working through `.has`.
- [x] Tests: the client's undrained answers the earliest `at` across two operations on an item, and
      a batch's `at` for each item it names. A UI test: a row restored with old work draws its
      real age.
- [x] `docs/specs/client.md` "What is undrained is answered both ways", `docs/specs/shell/row.md`
      on the waiting dot, and CONTEXT.md's Pending entry.
- [x] `git commit`

**Verify**: `pnpm check` exits 0, and `grep -rn undrainedSince apps` finds nothing.

### Phase 3: the shells read the answer (depends on phase 1)

- [x] CLI `landed.ts`: keep the drain on a tempo, since the client's own redrain comes at the
      probe's tempo. Race `drained(operation)` against the deadline, and stop scanning the
      outbox. `capture.ts` handles dropped: it says so and exits 1, since nothing is held once an
      operation is dropped. The wait loop moves to `@notemap/capture` as `landingWithin`, shared
      with Raycast, and `landed.ts` goes.
- [x] `@notemap/capture`: `landing(client)` is replaced by waiting on the capture's own operation.
      Raycast's `submitting` gains a refused line, `Refused — <failure>`, and stops reading
      `Captured` for a capture the pool refused, or `Waiting to send` for one that landed while
      something else waits.
- [x] `firing.ts`: stops unless the tag landed. A recalled tag fired nothing, and a refused one
      did not reach the pool either, so in both cases looking up a firing would only find an
      older one.
- [x] Tests in each shell for each of the three ends. The Raycast refused case is the bug fixed,
      checked against a revert. In the CLI, dropped can only come from another process, so that
      end is tested in `landingWithin`.
- [x] `docs/specs/cli.md` `--wait`: what it says and the exit code for each end.
- [x] `git commit`

**Verify**: `pnpm check` exits 0. `pnpm test:stack` passes, since this crosses the client's public
shape.

---

## Unknowns

- **How Raycast says a refused capture.** The form has already let go of the words by the time
  the answer comes, and the outbox command shows the refused entry. If staying on the form reads
  better, that is a separate decision to bring back. Resolved for now: it leaves with
  `Refused — <why>`.
- **The exit map grows for the life of a client.** A web shell holds one client for a whole page
  session. One small entry per operation is cheap, and nothing else bounds it. If a test or a
  review shows it to matter, forget an exit once the operation's id has been answered.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
