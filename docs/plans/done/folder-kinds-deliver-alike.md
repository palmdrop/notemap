# Folder kinds deliver alike

**Date**: 2026-12-17
**Status**: Done
**Spec**: `docs/specs/core.md`
**Closed**: 2026-12-21

---

## Goal

> destination-fs and destination-webdav deliver a note through one sequence in
> `@notemap/destination-folder`, over a port each kind implements. Each kind's own code is its
> medium only, and the contract suite states every delivery rule once, for both.

Follows [adapters-share-their-plumbing](adapters-share-their-plumbing.md), which took its
fallback: the two kinds share their decisions, but each runs its own delivery
([review](../../reviews/done/adapters-share-their-plumbing-2026-12-17.md) #1). This plan comes before
[client-split](../client-split.md).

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
| A note written by somebody else between the read and the write | Read again and written again, four times within the attempt, then `unreachable` for the runner | webdav; fs failed the attempt |
| A derived name taken between the read and the write | The walk moves on to the next name in the same attempt | webdav; fs failed the attempt |
| A create whose name is taken | Refused before any asset is written | fs; webdav wrote the assets first |
| Preview of a create whose name is taken | Refused, as the delivery would be | fs; webdav's preview showed the note |
| A retry finding its own earlier note under a derived name | Writes nothing | webdav; fs wrote the same bytes again |
| A folder where the note should be | Looked for before anything is written | fs; webdav looked once a write had failed |

The cost is one extra existence check per WebDAV create, append and preview.

The first row was first taken the other way, fs's, and reversed at
[review](../../reviews/done/folder-kinds-deliver-alike-2026-12-17.md) #1: the runner's five attempts
and their backoff would be spent on a note a sync client keeps saving.

---

## Tasks

### Phase 1: the port and the sequence

Depends on nothing.

- [x] Create branch `agent/folder-kinds-deliver-alike`
- [x] Write the port under **Design** below, and commit it before the code. A starting point:
      read a note with a version, create if absent, replace if unchanged, make a folder, and
      look (file, folder or nothing). `readWithSnapshot` and replace-if-unchanged in
      `@notemap/fs` are fs's side, and ETags are webdav's. The port says nothing about either
- [x] `@notemap/destination-folder` runs create, append, create-or-append, placing and preview
      over the port, with the decisions above
- [x] The contract suite gains the six rows, each stated once. The per-kind tests of those rows
      come out of both `destination.test.ts` files
- [x] Verify: `pnpm check`. The new contract tests run against a stub port in the package's own
      tests, so the sequence's mutation run sees them
- [x] Commit

### Phase 2: the kinds become the port

Depends on Phase 1.

- [x] destination-fs implements the port: containment, symlinks, `~` and the reserved paths stay
      its own. Its delivery sequence in `destination.ts` goes
- [x] destination-webdav implements the port over `dav.ts`: ETags, collections and the transport
      stay its own. `notes.ts` and its in-attempt retry go
- [x] Each kind's own tests keep only what is its medium's
- [x] `pnpm --filter @notemap/destination-folder mutation`, survivors read _(95%. The rest are
      equivalent or cost only: a `require` repeated on later walk steps, a write `create` would
      refuse anyway, placing's empty-folder shortcut, and the "is not a note" wording no medium
      in the package can reach)_
- [x] Verify: `pnpm check` and `pnpm test:stack`. Stage the branch and deliver every mode to a
      folder and a WebDAV destination, including a create whose name is taken. The staging script
      from the prior plan, if it was kept, drives this _(it was not; a script over `/v1` did.
      Every mode, a taken create, a `require`d folder there and missing, and a folder in the
      note's place: the two folders held byte-identical notes, and both refused alike)_
- [x] Commit

### Phase 3: close

- [x] `docs/specs/core.md`, where it describes create and append, states the rules in the table
      as the behaviour of a folder of notes, whatever it is reached by
- [x] [audit-2026-12](../audit-2026-12.md): Phase 6's first item notes this plan
- [x] Record lines removed: `git diff --shortstat main...HEAD`, split into source and tests
      _(from where this branch left PR 167: source +890 −1,367, tests +600 −314)_
- [x] Open the PR, review it into `docs/reviews/`, resolve the review

---

## Design

_(2026-12-17, written before Phase 1's code.)_

### The port: `Medium`

What a folder of notes is reached by. A kind builds one per delivery, once it has reached its root
or its account, and hands it to the sequence. Every path the sequence touches is one the medium gave
it, so containment stays the medium's.

```ts
/** A path inside the destination, as its medium names it. */
export type Located = {
  /** Relative to the root, in URL separators: what a pointer carries. */
  readonly relative: string;
};

export type Found =
  | { readonly kind: "file"; readonly bytes?: number }
  | { readonly kind: "folder" }
  /** Neither, or a way out of the destination: never read, never written over. */
  | { readonly kind: "other" };

export type Medium<Path extends Located, Version> = {
  /** Where `target`, a path somebody wrote, lands. `Refused` where it leaves the destination. */
  locate(target: string): Promise<Path>;
  /** `name`, one segment the sequence made, in `folder`. */
  child(folder: Path, name: string): Path;
  parent(path: Path): Path;

  look(path: Path, signal?: AbortSignal): Promise<Found | undefined>;
  /** The note as text, and what a later `replace` holds it to. */
  read(
    path: Path,
    signal?: AbortSignal,
  ): Promise<{ text: string; version: Version } | undefined>;
  /** A file's bytes as they arrive, for a digest. */
  open(path: Path, signal?: AbortSignal): Promise<AsyncIterable<Uint8Array> | undefined>;

  /** Written only where nothing is, making the folders it needs below the root. */
  create(
    path: Path,
    contents: string | AsyncIterable<Uint8Array>,
    signal?: AbortSignal,
  ): Promise<"written" | "taken">;
  /** Written only over the note `version` was read from. */
  replace(
    path: Path,
    contents: string,
    version: Version,
    signal?: AbortSignal,
  ): Promise<"written" | "changed">;
};
```

A medium throws `Refused` for what retrying will not change and `Unreachable` for what it might.
`Unreachable` moves from destination-webdav into `@notemap/destination-folder`. Anything else a
medium throws is `rejected`.

| | destination-fs | destination-webdav |
| --- | --- | --- |
| `locate` | `contain`, symlinks and all | `contain` |
| `look` | `lstat`; a link is followed only where it stays in the root, else `other` | `PROPFIND` depth 0; a refusal is `Unreachable` |
| `read` | `readWithSnapshot` | `GET`, the ETag its version |
| `create` | `createFile`, `EEXIST` is `taken` | `PUT If-None-Match: *` after the collections it needs, each made once per delivery |
| `replace` | `replaceIfUnchanged` | `PUT If-Match`; no ETag or a weak one is `Unreachable`, as now |
| errors | the `errno`s now listed in `UNREACHABLE` become `Unreachable` | `Unreachable` already |

The plan's "make a folder" goes into `create`. Nothing makes a folder without writing into it, and
leaving it in `create` lets each medium decide how: `mkdir -p` for fs, a memoised `MKCOL` chain for
webdav.

### The sequence

```ts
/** A kind's deliver, once it has its medium. Pointer and output as both kinds answer now. */
export function deliverThrough<Path extends Located, Version>(
  medium: Medium<Path, Version>,
  wiring: Wiring,
  delivery: Delivery,
  signal?: AbortSignal,
): Promise<DeliveryOutcome>;

/** Its preview: the reads and none of the writes. A refusal throws core's `Rejected`. */
export function previewThrough<Path extends Located, Version>(
  medium: Medium<Path, Version>,
  wiring: Wiring,
  delivery: Delivery,
  signal?: AbortSignal,
): Promise<DeliveredOutput>;
```

In `@notemap/destination-folder` under `src/delivering/`. The kind keeps settings, reaching the root
or account, reserved paths, and `describe`, `probe`, `locate` and `candidates`.

The order every note follows, which is what makes the table hold:

1. `locate` the note; `insideTheDestination`.
2. `look`: a folder or `other` is refused (a walk moves past it); a file, for a create, is refused.
3. `require`: `look` at the parent.
4. `read`, for an append or a walk step. Nothing is read that `look` did not call a file.
5. The assets, each `create`d beside the note; `taken` is the asset already there. Once per
   delivery, whatever a walk does after.
6. The note: `create`, or `replace` against what step 4 read. Lost to somebody else: a walk takes
   the next name from step 1; an append goes back to step 2, four times in all, and then fails
   `unreachable`, "… was written by somebody else during each of 4 tries" _(at review #1; it
   first failed on the first loss)_.

A walk step whose note `besideTaken` calls `ours` writes nothing and answers what is there.

Preview runs steps 1 to 4 _(step 3 added at review #3)_. A create-or-append with a derived name does not walk: the note is
new under whichever name, and renders the same for all of them.

Placing assets alone runs over the same medium: `locate` the folder, `look` at it (a folder not
there means every name is free), `require`, then `look` and `open` per name for `placements`, then
`create` each. `taken` there fails `unreachable`, as both do now.

### Tests

The contract suite stages a race the way destination-fs's tests do now: an asset whose `open`
writes into the folder runs after the read and before the note's write, on both media. No fixture
change is needed for rows 1, 2 and 5. Row 6 is a folder made beforehand, with an asset counted.

`src/testing/memory.ts` is a `Medium` over a `Map`, and the package's own `contract.test.ts` runs
the whole suite against a kind built on it. That is what the mutation run sees.

Phase 1's rows fail against each kind's old sequence, which is the point, but `pnpm check` has to
pass at its commit. `FolderFixture` gains `unmet?: readonly string[]`, the names of the rows that
kind does not meet yet. They are skipped for it and listed in its `contract.test.ts`, and Phase 2
deletes the field.

---

## Unknowns

- **Whether appending under a heading fits "replace if unchanged".** Both kinds read, splice and
  write back today, so it should. If one medium cannot promise the version check, the port
  names that, and the sequence treats a write it cannot check as unchanged.
- **Whether the runner's backoff is too slow for a busy WebDAV folder.** _Settled at review #1:
  it is, on paper, so the sequence retries an append within the attempt, for both kinds._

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
