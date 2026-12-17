# Adapters share their plumbing

**Date**: 2026-12-17
**Status**: Done
**Spec**: `docs/specs/core.md`
**Closed**: 2026-12-17

---

## Goal

> The atomic write, the credentialed request with its deadline, the note delivery of
> destination-fs and destination-webdav, and the relays' tally, poll loop and config loader each
> exist once. A single destination contract suite runs against both folder destinations, and
> nothing stored or observable changes.

The first of three plans for Phase 6 of [audit-2026-12](../audit-2026-12.md): its first three items,
and Phase 8's destination contract suite. [client-split](../client-split.md) and
[ui-split](../ui-split.md) follow, in that order.

---

## Where it stands

- **Atomic writes.** There are four copies, and they differ in ways that matter:
  - `mirror-fs/src/atomic.ts` `writeAtomically` replaces its target by `rename`, then syncs the
    file and the directory. The temporary name is `.notemap-<name>.<hex>`, and `writer.ts` and
    `footprint.ts` skip that prefix.
  - `destination-fs/src/atomic.ts` `createFile` never replaces anything. It uses `link` because
    the folder is somebody's own vault, and it shares the `.notemap-` prefix. The same file has
    `readWithSnapshot` and the replace-if-unchanged write for appends.
  - `blob-fs/src/store.ts` streams into `.notemap-<hex>` (`paths.ts`), hashing as it goes, and
    leaves an existing target alone.
  - `client/src/adapters/filesystem-store.ts` writes `<path>.<uuid>.tmp`, then renames. It is
    reached only through the client's `./filesystem` export, never the browser entry.
- **Requests.** destination-webdav (`dav.ts`), destination-arena (`api.ts`) and
  destination-karakeep (`api.ts`) each have a private `send`/`asked` around `fetch`. Each one:
  - sets `redirect: "manual"` and refuses a 3xx, so the credential goes nowhere else;
  - wraps a network failure in the adapter's own `Unreachable`;
  - maps a failing status to the adapter's own errors.

  None of them has a deadline of its own. A delivery is bounded by the runner's attempt deadline
  (`daemon/src/destinations/runner.ts:115`), and a probe or candidate question by the route's
  `REACH_DEADLINE_MS` (`routes/destinations.ts:52`). `deadline` and `idleDeadline` are in
  `@notemap/relay` (`deadline.ts`). The relays' readers use them, and so does the relay's `/v1`
  client (`relay/src/pool/pool.ts`). The destinations do not depend on `@notemap/relay`.
- **Folder delivery.** `destination-fs/src/destination.ts` (681 lines) and
  `destination-webdav/src/notes.ts` (526) each implement the same three modes over a different
  medium: create, append, and create-or-append, with append under a heading. Both also implement:
  - create-beside-taken naming;
  - a folder standing where the note should be;
  - the bounded retry on a concurrent change;
  - rendering, and reporting `dropped`.

  `placing.ts`, `paths.ts`, `assets.ts` and `candidates.ts` repeat the pattern in both packages.
  Each package's `destination.test.ts` (1,868 and 1,477 lines) tests these behaviours separately.
- **Relays.** relay-arena and relay-memos each have their own:
  - `main.ts`: usage, `--config` resolution, `--once`, the timer, logging the tally;
  - `run.ts`: the `Tally`, how a block or memo failure is counted against a pool failure that
    ends the scan;
  - `config/load.ts`: the `[pool]` section and `readSecret`;
  - and relay-arena alone has `utils/sleep.ts`.

  Their diff is mostly the upstream. Arena alone has channels, `--full` and pacing.

---

## Decisions this plan takes

The developer approved all three on 2026-12-17. The implementer records any departure here, with
the reason.

1. **`@notemap/fs`** (`packages/plumbing/fs`) holds the atomic write. It offers both a
   replace-by-rename write and a never-replace create-by-link write, with the directory sync,
   because callers need different semantics and a single "atomic write" would hide that. A
   caller can name its temporary file: the mirror's and the blob store's `.notemap-` prefix stays
   byte-for-byte, because the mirror's debris scan and the blob reclaim read it on disk that
   already exists. `readWithSnapshot` and replace-if-unchanged move too if the webdav side
   does not need them in the shared delivery. Otherwise they stay with destination-fs.
2. **`@notemap/http`** (`packages/plumbing/http`) holds `deadline`, `idleDeadline` and their
   constants, moved out of `@notemap/relay`, plus the credentialed request:
   - it sets `redirect: "manual"` and refuses a 3xx without reading the body;
   - it turns a network failure into something the caller maps to its own error.

   Each adapter keeps its own error classes and status mapping. Destinations gain **no** new
   deadline: their attempt and reach deadlines are the daemon's, and stay so.
3. **The folder delivery** goes in a new package, `packages/adapters/destination-folder`. It
   holds create, append, create-or-append, placing and the naming rules over a small port that
   both media implement: read with a version, create-if-absent, replace-if-unchanged, make a
   folder, look, list. destination-fs and destination-webdav become that port plus their
   settings, paths and reachability. Its `./testing` export is the contract suite, and both
   adapters run it. Before any code, the port is written into this plan under **Design**.

### Departures

- **`@notemap/fs` holds `readWithSnapshot` and the replace-if-unchanged write**
  (`replaceIfUnchanged`), as decision 1 asks where webdav does not need them: it does not, ETags
  being its version. The refusal comes back as `false`, and destination-fs throws its own
  `Contended`, so the package holds no adapter's error.
- **The client's filesystem store now flushes each file and syncs its directory** before and after
  the rename, as every other caller of the write did. What lands on disk, and the `<path>.<uuid>.tmp`
  name, are unchanged; a crash just after a write keeps it now. `docs/specs/client.md` says so.
- **The credentialed request is `credentialed(url, request, unanswered)`**, where `unanswered`
  names what the request carries (`credential`, `token`, `key`) and makes the adapter's own
  `Unreachable`. The words of both refusals were the same in all three adapters bar that noun, so
  the helper says them and each adapter's details read as before. A status is still each adapter's
  to map. are.na's presigned upload stays on plain `fetch`: it carries no credential.
- **The deadline test helpers moved with the deadlines**, from `@notemap/relay/testing` to
  `@notemap/http/testing`, and the relay's `./testing` export is gone.
- **The poll loop answers whether to exit clean, and takes its stop signal**, rather than setting
  `process.exitCode` and listening for signals itself: each relay's `main.ts` wires
  `stoppedBySignals()` and the exit code, and the loop is tested without a process. Arena's daily
  full read stays in arena's own `poll`, as the plan's "arena's `--full`" asks.
- **`relayCounted` counts one upstream thing**, in the words the relay gives it (`memo`, `block`),
  so the log lines read as before. The scan around it, and arena's stop at a known page, stay each
  relay's.
- **Phase 4 takes the Unknowns' fallback rather than decision 3's port.** The two kinds' sequences
  differ where an outcome, a preview or the folder shows it, so one engine would change one of
  them. **Design** has the table, and what `destination-folder` holds instead.
- **`destination-folder` exports `assetNameOf` and the testing builders' constants** beyond what
  Design wrote before the code: each kind writes its assets one by one and needs the one name, and
  both kinds' fixtures build their rows from the same `VAULT` and `at`.
- **The lockfile is edited by hand for each new workspace entry**, then checked with
  `pnpm install --frozen-lockfile`. A plain `pnpm install` also moves vitest's `picomatch` and
  `tinyexec` to versions already in the lockfile, which this plan does not touch.

---

## Tasks

### Phase 1: `@notemap/fs`

Depends on nothing.

- [x] _(2026-12-17)_ Create branch `agent/adapters-share-their-plumbing`
- [x] _(2026-12-17)_ Package `packages/plumbing/fs`, with tests for each write's crash and replace semantics:
      a never-replace create beside an existing file refuses, and a replace leaves the old file or
      the new, never a truncated one
- [x] _(2026-12-17)_ mirror-fs, destination-fs and blob-fs use it. Their temporary names are unchanged, and
      their own tests still pass untouched apart from imports
- [x] _(2026-12-17)_ The client's filesystem store uses it if the browser build stays free of
      `node:` imports. Check `apps/ui`'s build output, and if not, leave the client's copy and
      record why here _(it does: `@notemap/fs` is reached only from `./filesystem`, and the UI's
      build names no `node:` module. The CLI's nix build lists the new package)_
- [x] _(2026-12-17)_ The package in AGENTS.md's map (lint fails without it)
- [x] _(2026-12-17)_ Verify: `pnpm check`
- [x] _(2026-12-17)_ Commit

### Phase 2: `@notemap/http`

Depends on nothing.

- [x] _(2026-12-17)_ Package `packages/plumbing/http`: `deadline`, `idleDeadline` and their constants moved
      from `@notemap/relay`, and the credentialed request. Tests: a 3xx is refused and its
      location is never asked; a network failure reaches the caller's mapping; a deadline aborts
      a request that never answers
- [x] _(2026-12-17)_ destination-webdav, destination-arena and destination-karakeep send through it, each
      keeping its own error classes and status mapping
- [x] _(2026-12-17)_ The relays' readers and `relay/src/pool/pool.ts` take `deadline` from it
- [x] _(2026-12-17)_ The package in AGENTS.md's map
- [x] _(2026-12-17)_ Verify: `pnpm check`
- [x] _(2026-12-17)_ Commit

### Phase 3: relays share their loop

Depends on Phase 2.

- [x] _(2026-12-17)_ `@notemap/relay` holds the `Tally` and its counting, and the poll loop: `--once` and its
      exit code, the timer, a failed poll logged and retried, `sleep`. It also holds the config
      loader's shared half: path resolution, the `[pool]` section, `readSecret`
- [x] _(2026-12-17)_ relay-arena and relay-memos keep their upstream, their own config sections, and arena's
      channels, `--full` and pacing. Their usage text and flags are unchanged
- [x] _(2026-12-17)_ Tests for the shared loop live in `@notemap/relay`, and each relay's tests drop what
      moved
- [x] _(2026-12-17)_ Verify: `pnpm check`. Run `pnpm test:stack` if it starts a relay binary _(it does: both relays' binaries, green)_
- [x] _(2026-12-17)_ Commit

### Phase 4: one folder delivery, one contract suite

Depends on Phase 1.

- [x] _(2026-12-17)_ Write the port and the package's surface under **Design** below, and commit
      it before the code
- [x] _(2026-12-17)_ `packages/adapters/destination-folder`: create, append, create-or-append, placing, naming,
      the bounded retry, `dropped` _(the fallback: targets, naming, rendering and the retry's
      decision, not the sequences; see Design)_
- [x] _(2026-12-17)_ destination-fs and destination-webdav implement the port and delegate to it _(they
      delegate the shared decisions to it and keep their own sequences)_
- [x] _(2026-12-17)_ The contract suite, exported from `./testing` and run by both adapters against their own
      fixture (a temporary folder; the in-process DAV server). Behaviour tests that duplicate
      it come out of both `destination.test.ts` files. What stays is each medium's own:
      containment and symlinks for fs, ETags, collections and the transport for webdav
- [x] _(2026-12-17)_ Every contract test fails against at least one adapter with its shared behaviour broken.
      Check a sample by breaking the shared code and watching both adapters fail
- [x] _(2026-12-17)_ `pnpm --filter <the new package> mutation`, survivors read _(five survived, each an
      absent key against an `undefined` one; its tests now compare strictly, and none survive)_
- [x] _(2026-12-17)_ The package in AGENTS.md's map
- [x] _(2026-12-17)_ Verify: `pnpm check` and `pnpm test:stack`. Stage the branch
      (`agent stage agent/adapters-share-their-plumbing`) and deliver to a folder and a WebDAV
      destination by each mode _(create, append twice under a heading, create-or-append to a
      named note twice and to a folder with and without a heading, placing alone, and a
      `require`d folder there and missing: the same notes in both, and both refused
      `missing/ is missing`)_
- [x] _(2026-12-17)_ Commit

### Phase 5: close

- [x] _(2026-12-17)_ `docs/specs/core.md` describes destinations as they now are, if anything it says changed
      _(nothing it says changed)_
- [x] _(2026-12-17)_ [audit-2026-12](../audit-2026-12.md): Phase 6's first three items and Phase 8's contract
      suite ticked, each linking this plan _(Phase 8 names the suite only as its dependency on
      Phase 6's first item, which carries it)_
- [x] _(2026-12-17)_ Open the PR, review it into `docs/reviews/`, resolve the review
      _([review](../../reviews/done/adapters-share-their-plumbing-2026-12-17.md))_

---

## Design

_(2026-12-17, written before Phase 4's code.)_

### The port is not taken: the fallback is

Decision 3's port assumed the two kinds run one sequence over different media. They do not, and the
differences are ones a delivery's outcome, a preview or the folder itself shows:

| | destination-fs | destination-webdav |
| --- | --- | --- |
| A note written by somebody else between the read and the write | The attempt fails `unreachable` ("… changed after it was read", "… appeared after it was read"), and the runner retries it after its backoff | Re-read and written again in the same attempt, four times, then `unreachable` ("… written by somebody else during each of 4 attempts") |
| A derived name taken between the read and the write | The attempt fails `unreachable` | The walk moves on to the next name in the same attempt |
| A create whose name is taken | Refused before any asset is written | The assets are written, then the conditional `PUT` refuses the note |
| Preview of a create whose name is taken | Refused | Shows the note: a create never asks first |
| A retry finding its own earlier note under a derived name | Writes the same bytes over it | Writes nothing |
| A folder where the note should be | Looked for before anything is written | Looked for once a write has failed |

The plan's "Where it stands" says both kinds have the bounded retry; only webdav does. One engine
over one port runs one of these sequences, so it changes the other kind's behaviour, which this plan
promises not to do. So this phase takes the Unknowns' fallback: `destination-folder` holds the
decisions both kinds make and the contract suite, and each kind keeps its own I/O sequence.
Unifying the sequences — which side of each row wins — is the developer's call and a plan of its
own.

### `@notemap/destination-folder`

What a folder of markdown notes is, whatever it is reached by. Pure: no I/O, no medium. Its
`package.json` depends on `@notemap/core` and `@notemap/output-markdown`.

```ts
/** What the adapter itself decided, as opposed to what the medium said. Both kinds throw this one. */
export class Refused extends Error {}

/** Where each capability's arguments say the note goes, or `Refused` naming the capability. */
export function createTarget(delivery: Delivery): { directory: string; filename: string };
export function appendTarget(delivery: Delivery): { path: string; heading?: string };
export function createOrAppendTarget(delivery: Delivery): Place & { heading?: string };

/** The destination's own frontmatter and tags settings; a delivery's own arguments beat them. */
export type Wiring = {
  readonly renderers: Renderers;
  readonly frontmatter?: FrontmatterMode;
  readonly hashtags?: boolean;
};
export function wiringOf(
  renderers: Renderers,
  settings: { frontmatter?: FrontmatterMode; hashtags?: boolean },
): Wiring;

/** The note rendered for the folder it lands in, as the vault names it, with its assets' names. */
export function renderInto(
  wiring: Wiring,
  delivery: Delivery,
  folder: string,
  assets: ReadonlyMap<string, string>,
): Note;
/** A note as a create writes it, and as an append writes one where there is none. */
export function whole(note: Note): string;
export function fresh(note: Note, heading?: string): string;
/** Absent rather than `undefined`, so a note that lost nothing has no field for it. */
export function said(note: Note): { dropped?: string };
/** The folder a note is in, as the vault names it: `""` for the root. */
export function folderOf(relative: string): string;

/** Whether a derived name can take this delivery's note: free, its own last attempt, or taken. */
export function besideTaken(
  existing: string | undefined,
  file: string,
  attempt: number,
): "free" | "ours" | "taken";
/** A path naming the destination itself is refused. */
export function insideTheDestination(relative: string, target: string): void;
/** "the destination's own folder is missing", or "<folder>/ is missing". */
export function missingFolder(folder: string): string;
/** Each asset's name in the folder, by slot: arithmetic on the content and the filename. */
export function assetNames(assets: readonly DeliveredAsset[]): ReadonlyMap<string, string>;
/** One asset's name, for the kind that writes it. */
export function assetNameOf(asset: DeliveredAsset): string;
```

### The contract suite, `@notemap/destination-folder/testing`

```ts
/** One destination of the kind under test, over an empty folder. */
export type Folder = {
  readonly kind: DestinationKindAdapter;
  readonly destination: Destination;
  /** What the folder holds at a path relative to its root, or `undefined`. */
  read(path: string): Promise<string | undefined>;
  bytesOf(path: string): Promise<Uint8Array | undefined>;
  /** Somebody else's file, put there by them. */
  write(path: string, content: string | Uint8Array): Promise<void>;
  makeFolder(path: string): Promise<void>;
  /** Every file under the root, relative to it, sorted. */
  files(): Promise<readonly string[]>;
  close(): Promise<void>;
};

export type FolderFixture = {
  readonly name: string;
  open(options: {
    readonly accepts: readonly PayloadTypeName[];
    readonly renderers?: Renderers;
    readonly frontmatter?: FrontmatterMode;
    readonly hashtags?: boolean;
  }): Promise<Folder>;
};

/** Every behaviour both folder kinds share, as `describe` blocks against `fixture`. */
export function folderContract(fixture: FolderFixture): void;

/** The builders both kinds' own tests use too. */
export function delivery(overrides?: DeliveryOverrides): Delivery;
export function deliveredAsset(slot: string, filename: string, content: Uint8Array, blob?: string): DeliveredAsset & { opens(): number };
export function bytes(value: string): Uint8Array;
export function at(value: string): Timestamp;
export const TEXT, IMAGE, SCRATCHPAD, VAULT;
```

It covers, through `deliver` and `preview` alone: create, append and create-or-append with and
without a heading; derived names and the walk past a taken one or a folder; a retry landing on its
own note; frontmatter by setting and by argument; conversion; assets beside the note; what each
says it wrote and would write; `require`d folders; a path out of the root; argument sets of the wrong
shape; and placing assets alone. What stays in each kind's own tests is its medium's: containment,
symlinks, `~` and reserved state for the folder; ETags, collections, the transport and the
credential for webdav; and each row of the table above, which the suite cannot state once.

---

## Unknowns

- **Whether webdav's append fits the same port.** WebDAV replaces by ETag and the folder by
  snapshot. If one port cannot hide that without leaking either, the fallback is to share the
  pure half: naming, rendering, the heading splice, the retry's decisions. Each adapter keeps its
  own I/O sequence, and the contract suite still runs against both.
- **Whether the client store can use `@notemap/fs`.** See Phase 1. The fallback is the client's
  own copy.
- **Whether full-stack drives a relay binary.** If it does, Phase 3 runs `pnpm test:stack`. _(It does: `tests/full-stack/src/relay-*.test.ts`.)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

This is a refactor. The existing tests are the guard, and a test removed as a duplicate is
removed only once the contract suite or the new package covers what it checked.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
