# Review: folder kinds deliver alike

**Date**: 2026-12-17
**Status**: Resolved
**Scope**: `origin/main..agent/folder-kinds-deliver-alike` (PR 168): `packages/adapters/destination-folder/src/delivering/`, both kinds' `medium.ts`, the contract suite, the READMEs and `docs/specs/core.md`
**Plan**: `docs/plans/done/folder-kinds-deliver-alike.md`
**Spec**: `docs/specs/core.md`

---

## Overall

The branch matches the plan. The port is the one designed, both kinds are reduced to a medium,
each of the six rows has a contract test, and the memory medium means the sequence's mutation run
sees the suite. Tests for the three packages and the workspace typecheck pass. There are no bugs.
The most important finding is #1: dropping WebDAV's in-attempt retry makes contention on a busy
note use up the runner's attempts. The plan lists this as an unknown, but the numbers make it more
than a hypothetical. The spec also claims more than the code does (#2).

---

## Bugs

None.

---

## Design

### 1. Contention now draws on the runner's five attempts

`delivering/notes.ts:103-106` — an append that loses its `replace` throws `Unreachable`, and the
runner retries it (`apps/daemon/src/constants.ts:24`: 5 attempts, backoff from 1 s). Before this
branch, WebDAV retried 4 times within each attempt, so up to 20 tries in total. Now there are 5,
spread over roughly 15 s. A daily note open in a sync client that saves on every keystroke is the
ordinary case for this kind. Exhausting the attempts there fails the delivery, and the person has
to route it again. Before, the same contention cost milliseconds. The plan's Unknowns name the
fallback: a short in-attempt retry in the sequence, for both kinds. That costs about one loop in
`append`, and it would make fs better too, so it is worth deciding before merge rather than after
someone hits it.

### 2. The spec claims more than the code holds

`docs/specs/core.md:1013` — "A create whose name is taken is refused before any asset is written."
That only holds for a name that was taken at the `look`. If the name is taken between the `look`
and the `create`, the assets are written first and the delivery is refused afterwards. The
contract test "refuses a name taken between the look and the write" exercises exactly that path.
The comment on `placeAssets` (`notes.ts:292-296`) states the trade correctly. The spec should say
the same: refused before any asset is written where the name was already taken, and with the
assets left behind where it was taken during the delivery.

### 3. Preview still skips `require`

`delivering/notes.ts:154-178` — row 4 rests on the principle that a preview is refused where the
delivery would be. `previewNote` never calls `requireFolder`, though, so a missing required folder
previews cleanly and then the delivery is refused. Both kinds behaved this way before the branch,
so nothing regressed. The difference is that the principle is now stated in one place and the fix
would be a single line. Either add the check to the preview, or have the spec say that a preview
does not check `require`.

---

## Minor

### 4. A file where a placing folder should be is not refused early

`delivering/placing.ts:362-374` — `composePlacing` checks only whether something is at the folder
path. If a file stands there, `there` is false and every name reads as free. The write then fails
in a way that depends on the medium. On fs, `mkdir`'s `EEXIST` falls through to `rejected` with a
raw errno message. On WebDAV, `MKCOL` 405 is treated as success and the `PUT` 409 becomes
`Unreachable`, so the delivery is retried until it runs out of attempts. Both kinds did this
before the branch. Refusing when `found.kind !== "folder"` would extend row 6 to placing.

### 5. New README lines are over-long

`packages/adapters/destination-webdav/README.md:74,90` — this branch rewrapped two paragraphs and
left them at 187 and 123 columns. The surrounding text wraps at 100.

---

## Non-issues

- **`for (;;)` in `createBesideTaken`** — every step moves to the next name. A medium whose
  `look` and `create` disagree forever can only exist on a misbehaving server, and the attempt's
  `AbortSignal.timeout` ends it as `unreachable`. Both kinds' walks were unbounded before.
- **`failure` treats any non-`Unreachable` throw as `rejected`** — this was already WebDAV's
  behaviour. fs's errno sorting moved into `guarded` in `destination-fs/src/medium.ts`, and an
  asset's blob is read lazily inside `medium.create`, so blob-store errnos are still sorted.
- **`placeAssets` ignores `taken`** — an asset's name is its content's digest, so a name that is
  taken holds the same bytes.
- **`requireFolder` runs only at step 0 of the walk** — every step puts the note in the same
  folder.
- **`meanwhile` types `opens` without setting it** — the field comes from the spread
  `deliveredAsset`, and `asset.open` increments it.
- **Plan still In progress** — its last task is this review.

---

## Resolution

1. **Fixed.** `append` reads the note again after losing it, four tries within the attempt (`TRIES`
   in `delivering/notes.ts`), placing the assets once, then fails `unreachable`. This holds for
   both kinds. The plan's first decision row and its Unknown are updated to match. The contract
   rows now expect a lost race to land in the same attempt. A stub-medium test in
   `deliver.test.ts` covers running out of tries.
2. **Fixed.** The spec separates a name already taken (refused before any asset is written) from
   one taken during the delivery (refused, with the assets left behind).
3. **Fixed.** Preview checks `require` for create, append and create-or-append. This has a
   contract test, and the spec says a preview is refused wherever the delivery would be refused
   before writing.
4. **Fixed.** `composePlacing` refuses anything but a folder at the folder path, in a preview as
   well as in a delivery. This has a contract test and a line in the spec.
5. **Fixed.** Rewrapped to 100 columns.
