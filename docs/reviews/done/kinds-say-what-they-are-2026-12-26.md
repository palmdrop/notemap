# Review: Kinds say what they are

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/agent/contracts-beside-their-code...HEAD` (PR #193)
**Plan**: `docs/plans/done/kinds-say-what-they-are.md`
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/row.md`

---

## Overall

The PR does what the plan asked. Core's `DestinationKind` carries `label`, `unit` and `form`. The four
adapters declare the values in the plan's table, `/v1` serves them, and the client caches them
through a v4→v5 IndexedDB upgrade that only adds a store. `apps/ui` names no kind: the plan's grep
finds nothing outside tests. All six specs describe what landed, and the ADR and CONTEXT.md entries
are in. `pnpm check` is green. I reverted the persisting in `persist.ts` and the restart test failed,
then put it back. The main finding is a design one. `kinds()` now answers from the cache, but a
kind's `settingsSchema` is the live part of a kind: the account adapters build it on every ask. So
the destination form can be built from a schema older than the daemon's.

---

## Bugs

None.

---

## Design

### 1. The cache-first `kinds()` hands the destination form a stale `settingsSchema`

`packages/client/src/destinations/destinations.ts:141`, `apps/ui/src/components/settings/Destinations.svelte:33,60-61`.
The webdav, arena and karakeep adapters build `settingsSchema` from the accounts on every ask
("Asked each time: an account may be added while the daemon runs"). Before this PR,
`Destinations.svelte` read `kinds()` from the daemon each time it mounted. Now:

```
kinds cached yesterday → Destinations mounts → $allKinds (cached) drawn at once
→ load() starts a background kinds read → asked = kinds() answers the held, stale list
→ DestinationForm builds the account choice from the stale schema
→ the new account appears only when the background read lands, or never if that read fails
```

The window is usually one round trip, which is why this is not filed as a bug. But a failed
background read is swallowed (`void readKinds().catch(...)`), and the form then draws the stale
schema without a word. Before, a failed read was surfaced in `said`. `label`, `unit` and `form`
are stable and suit the cache. `settingsSchema` is not, and only the settings page reads it.
Either `Destinations.svelte` waits on a fresh read while the pool is reachable, and falls back to
the cache only when it is not, or the spec says plainly that the form may be built from the kinds
last cached.

---

## Minor

### 2. The plural is the unit plus "s"

`apps/ui/src/lib/routing/presence.ts:17`: `${look.unit}s`. The contract on `unit` is only
"singular, in lower case" (core.md, http-v1.md, CONTEXT.md). A kind that declares `entry`, `box`
or `status` gets `entrys`, `boxs` or `statuss`. The four kinds today and the `thing` fallback all
take a plain "s", so this does not fire yet. Either the spec adds "and takes a plain -s plural",
or a kind serves its plural too.

### 3. A form this shell does not know draws an undefined icon

`apps/ui/src/lib/destinations/looks.ts:56`: `{ ...FORMS[kind.form] }`. If `kind.form` is not a key,
`icon` and `byPath` come out `undefined`. The types rule this out for a live `/v1` answer. The
IndexedDB cache outlives versions, though: after a downgrade it can hold a form written by a newer
daemon. Falling back to `file` / `byPath: false` there, as for an unknown kind, would cost one
line. This probably will not fire.

---

## Non-issues

- **A folder destination whose kind is not cached yet reads "The thing is still there"**, not "The
  file a-thought.md". This is the fallback the plan settled, and row.md says so. The developer
  later took "The thing" out: see [after the review](#after-the-review).
- **`load()` does not wait for the kinds.** It is intended and specified (client.md): a failed
  kinds read keeps the last read and costs nobody the destinations.
- **Sign-out drops the kinds**, though they describe the daemon rather than the pool's contents.
  This is the same rule `forgotten` applies to the pool settings, and client.md says so.
- **`kinds.test.ts` imports `../adapters/memory-store` and `../client` relatively.** `adapters`
  has no alias in `packages/client`'s `imports`, and other tests in the package do the same.
- **`destinations.test.ts` now expects `GET /v1/destination-kinds` before `GET /v1/destinations`.**
  This follows from `load()` starting the kinds read first. It is not order-sensitive behaviour.
- **The UI's `FORMS` is keyed on the generated client type, not on core's `DESTINATION_FORMS`.**
  The generated union comes from `z.enum(DESTINATION_FORMS)`, so a form missing from the map
  still fails to compile, as ADR 86 claims.
- **The IndexedDB upgrade** was checked against `main`, where `VERSION` is still 4. The upgrade
  test opens a real v4 database with an outbox, items and destinations in it, and finds them all
  kept.

---

## Resolution

1. **Fixed** in 9fcc3cc1. `destinations.kinds()` asks the daemon every time again, writes its answer
   to the cache, and rejects when the read fails. Only one read is in flight at a time. The
   Destinations page asks `kinds()` and `load()` together, so they share that one read. It builds
   its forms and a destination's page from the daemon's answer, as it did before the cache, and an
   error is shown in `said` again. Rows and the destination's heading draw from the cached
   `allKinds`. Two new client tests, a schema changed after the cache was written and a failed read
   with kinds cached, fail with the cache-first `kinds()` restored. `client.md` and
   `shell/settings.md` say the form is built from the daemon's answer.
2. **Left**. Every unit declared today takes a plain "s" in the plural. An irregular unit would add
   a plural to the kind, and that is its own change.
3. **Fixed** in 9a5c7ced. A form this shell has no entry for draws the generic `file` icon and is
   not read by its path, with its own label and unit. A test with a form a newer daemon might write
   fails with the fallback removed.

### After the review

Settled with the developer:

- **`allKinds`** keeps its name.
- **Refreshes that ignore a failure**, `load()`'s kinds read among them, are accepted as they are.
- **"The thing"** is gone: fixed in c8118f98. A kind the shell has not read is named by no noun,
  `It is not there any more. Withdraw?`, and counted bare, `2 of 3 are still there. Withdraw
  anyway?`. Its look carries no unit rather than the word `thing`. The four tests for it fail with
  the old fallback restored.
- **Edits beyond the plan**: row.md's withdraw question is kept and reworded for the above. The
  `statfs` comment in `Storage.svelte` says "no filesystem id" again, restored in 434a7d92, so the
  plan's grep matches that comment outside tests. The other rewordings are kept.
