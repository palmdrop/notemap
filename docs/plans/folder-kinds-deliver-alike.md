# Folder kinds deliver alike

**Date**: 2026-12-17
**Status**: Todo
**Spec**: `docs/specs/core.md`
**Closed**:

---

## Goal

> destination-fs and destination-webdav deliver a note through one sequence in
> `@notemap/destination-folder`, over a port each kind implements. Each kind's own code is its
> medium only, and the contract suite states every delivery rule once, for both.

Follows [adapters-share-their-plumbing](done/adapters-share-their-plumbing.md), which took its
fallback: the two kinds share their decisions, but each runs its own delivery
([review](../reviews/done/adapters-share-their-plumbing-2026-12-17.md) #1). This plan comes before
[client-split](client-split.md).

---

## Where it stands

`@notemap/destination-folder` holds the pure decisions (targets, naming, rendering, `besideTaken`,
asset names) and the contract suite (`src/testing/contract/`). destination-fs
(`src/destination.ts`) and destination-webdav (`src/notes.ts`) each walk, write and handle
contention their own way. The six differences are tabled in the prior plan's **Design**.

---

## Decisions

Taken with the developer, 2026-12-17. Each row picks the behaviour both kinds now have. A person
using the app sees at most a different outcome on a rare race.

| Case | Both kinds now | Was |
| --- | --- | --- |
| A note written by somebody else between the read and the write | The attempt fails `unreachable`, and the runner retries it after its backoff | fs; webdav retried four times within the attempt |
| A derived name taken between the read and the write | The walk moves on to the next name in the same attempt | webdav; fs failed the attempt |
| A create whose name is taken | Refused before any asset is written | fs; webdav wrote the assets first |
| Preview of a create whose name is taken | Refused, as the delivery would be | fs; webdav's preview showed the note |
| A retry finding its own earlier note under a derived name | Writes nothing | webdav; fs wrote the same bytes again |
| A folder where the note should be | Looked for before anything is written | fs; webdav looked once a write had failed |

The cost is one extra existence check per WebDAV create and preview.

---

## Tasks

### Phase 1: the port and the sequence

Depends on nothing.

- [ ] Create branch `agent/folder-kinds-deliver-alike`
- [ ] Write the port under **Design** below, and commit it before the code. A starting point:
      read a note with a version, create if absent, replace if unchanged, make a folder, and
      look (file, folder or nothing). `readWithSnapshot` and replace-if-unchanged in
      `@notemap/fs` are fs's side, and ETags are webdav's. The port says nothing about either
- [ ] `@notemap/destination-folder` runs create, append, create-or-append, placing and preview
      over the port, with the decisions above
- [ ] The contract suite gains the six rows, each stated once. The per-kind tests of those rows
      come out of both `destination.test.ts` files
- [ ] Verify: `pnpm check`. The new contract tests run against a stub port in the package's own
      tests, so the sequence's mutation run sees them
- [ ] Commit

### Phase 2: the kinds become the port

Depends on Phase 1.

- [ ] destination-fs implements the port: containment, symlinks, `~` and the reserved paths stay
      its own. Its delivery sequence in `destination.ts` goes
- [ ] destination-webdav implements the port over `dav.ts`: ETags, collections and the transport
      stay its own. `notes.ts` and its in-attempt retry go
- [ ] Each kind's own tests keep only what is its medium's
- [ ] `pnpm --filter @notemap/destination-folder mutation`, survivors read
- [ ] Verify: `pnpm check` and `pnpm test:stack`. Stage the branch and deliver every mode to a
      folder and a WebDAV destination, including a create whose name is taken. The staging script
      from the prior plan, if it was kept, drives this
- [ ] Commit

### Phase 3: close

- [ ] `docs/specs/core.md`, where it describes create and append, states the rules in the table
      as the behaviour of a folder of notes, whatever it is reached by
- [ ] [audit-2026-12](audit-2026-12.md): Phase 6's first item notes this plan
- [ ] Record lines removed: `git diff --shortstat main...HEAD`, split into source and tests
- [ ] Open the PR, review it into `docs/reviews/`, resolve the review

---

## Design

_(Phase 1's port goes here before its code.)_

---

## Unknowns

- **Whether appending under a heading fits "replace if unchanged".** Both kinds read, splice and
  write back today, so it should. If one medium cannot promise the version check, the port
  names that, and the sequence treats a write it cannot check as unchanged.
- **Whether the runner's backoff is too slow for a busy WebDAV folder.** A sync client writing
  the note often would now delay a delivery by the backoff rather than by milliseconds. If
  staging or use shows that, the fix is a short in-attempt retry in the sequence, for both kinds.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Each row of the table is a contract test that fails against the kind whose old behaviour lost.
Check that by running the new test against `main`'s adapter before deleting its sequence.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
