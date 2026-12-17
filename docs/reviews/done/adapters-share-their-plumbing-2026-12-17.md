# Review: Adapters share their plumbing

**Date**: 2026-12-17
**Status**: Resolved
**Scope**: `packages/plumbing/fs`, `packages/plumbing/http`, `packages/relay`, `apps/relay-*`,
`packages/adapters/destination-*`, `packages/adapters/{blob-fs,mirror-fs}`,
`packages/client/src/adapters/filesystem-store.ts`
**Plan**: `docs/plans/done/adapters-share-their-plumbing.md`
**Spec**: `docs/specs/core.md`

---

## Overall

The branch does what the plan asks, and keeps what is stored and observable unchanged. The atomic
write, the credentialed request and the relay loop each live in one place now, and the moved code
behaves as the code it replaced: the same temporary names, error messages, log lines, and usage
text. The folder destinations share less than the audit hoped. Phase 4 took the plan's fallback, and
the reason is sound: the two kinds' sequences differ in ways a person sees. As a result, most of the
"400 lines" of note delivery is still two sequences, and finding 1 covers that. No bugs.

---

## Bugs

None.

---

## Design

### 1. The folder kinds still run two sequences

`packages/adapters/destination-fs/src/destination.ts`, `packages/adapters/destination-webdav/src/notes.ts`.
`@notemap/destination-folder` holds the decisions: targets, naming, rendering, and whether a derived
name is free, the delivery's own, or taken. Both adapters still walk, write, and handle contention in
their own ways. The result is about 120 source lines and 410 test lines fewer, against the audit's
400 and 700–1,000. Each of the six differences in the plan's Design table is a choice between
behaviours a person can see. Until that choice is made, a fix for one kind's sequence has to be
copied by hand into the other's.

---

## Minor

### 2. `credentialed`'s comment says the location is never asked

`packages/plumbing/http/src/request.ts:21`: "its location never asked". The refusal reads
`Location` to name it in the error. The adapters' comments it replaced never said this; the claim
first appeared in this branch.

### 3. The contract's out-of-root preview accepts any error

`packages/adapters/destination-folder/src/testing/contract/previewing.ts`: `.rejects.toThrow()`.
A preview that crashed with a `TypeError` would pass the test. The WebDAV test this replaces
asserted `Rejected`.

---

## Non-issues

- **webdav renders an existing note under a derived name on a first attempt too.** Before, it
  skipped the render when `attempt <= 1`. The extra render is a few microseconds where a note is
  about to be rendered and written anyway, and it lets both kinds ask `besideTaken` the same
  question.
- **`throughTemporary` unlinks a temporary that a successful rename already removed.** The
  `ENOENT` is swallowed. `destination-fs` had this shape before; the mirror's old write skipped the
  unlink on success.
- **`destination-fs` keeps its own out-of-root cases beside the contract's.** It also checks the
  root's parent on disk, and a `/tmp` directory, which only a folder on disk can be asked about.
- **`@notemap/destination-folder/testing` imports vitest from a package that lists it only as a
  dev dependency.** This follows `@notemap/http/testing`. Only a test file imports it.
- **The WebDAV fixture's destination row is dated September while the shared deliveries are dated
  August.** Nothing compares the two dates.

---

## Resolution

1. **Won't fix here.** Which behaviour wins in each row of the Design table is the developer's
   call, and needs a plan of its own. Recorded under the plan's Departures and in the audit's tick.
2. **Fixed.** The comment now says the location is only named in the error.
3. **Fixed.** The test asserts `Rejected`, as the WebDAV one did.
