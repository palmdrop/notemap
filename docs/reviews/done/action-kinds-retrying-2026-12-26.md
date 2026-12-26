# Review: a failed delivery says whether the pool will try again

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: commit 4cf7b27a on `agent/action-kinds` (PR #183): `packages/core/src/pool/work.ts`, `packages/client/src/actions/kinds.ts`, `apps/ui/src/lib/log/action-log.ts`, `docs/specs/{core,client,shell}.md`, the tests beside them
**Plan**: `docs/plans/done/action-kinds.md`
**Spec**: `docs/specs/core.md`, `docs/specs/client.md`, `docs/specs/shell.md`

---

## Overall

The commit does what the developer decided, and it closes finding 1 of
[action-kinds-2026-12-26.md](action-kinds-2026-12-26.md). `concluded` writes `retrying: !giveUp` on
every new `delivery-failed`. The daemon's `delivery-unprepared` settles with `retryable: true`
(`apps/daemon/src/destinations/runner.ts:95`), goes through `complete` and reaches `concluded` with
`giveUp = !retryable || exhausted`, so it is written `retrying: true` until its attempts run out.
`isRetrying` reads the key and falls back to `unreachable` and `delivery-unprepared`. Both have been
retryable since the daemon first had them (10a7e471, 2026-08-17), so the fallback is right for
every entry already stored. Every consumer goes through `endsRoute` or `retried`, so the firing,
the batch ending and the notice agree. No bugs. Two pieces of the edited docs claim more than the
code does (1, 2). The rest is small.

---

## Bugs

None.

---

## Design

### 1. The rewritten shell paragraph still says a rejection reads `Rejected by`, and live it is replaced at once

`docs/specs/shell.md:349-355`, `docs/specs/shell.md:1016-1018`. The commit rewrote this paragraph. It
now says that only a delivery "given up on after its retries" is said again by the abandon "which
takes its place". But core writes a `work-abandoned` beside every final failure, a rejection
included (`work.ts:157-158`, `giveUp = !retryable || …`). `noticeOf` gives that abandon `only:
delivery:<record>` and `NOT_DELIVERED` (`action-log.ts:323-340`). So within the same read:

```
delivery-failed(rejected-by-destination) → "Rejected by Vault: …" raised, strip
work-abandoned                           → "Not delivered to Vault: …" replaces it (restated), takes the strip
```

What stays on the line, in the strip, in the notices and in `Row.svelte`'s red is `Not delivered
to`. `StatusLine.test.ts:525-542` only sees `Rejected by` because its fixture leaves out the
abandon. The behaviour is the same on `main`, so this commit did not cause it, but the paragraph it
rewrote states the opposite. Not a bug in this commit. The spec and the code disagree, and the
developer decides which one moves.

---

## Minor

### 2. "Nobody turned it down" and the client spec's two-way split leave out `delivery-outcome-unknown`

`apps/ui/src/lib/log/action-log.ts:295-296`, `docs/specs/client.md:424-425`. The client spec now
says the two retried codes are "how a shell tells a delivery given up on after its retries from
one the destination turned down". But a final `delivery-outcome-unknown` is neither: the adapter
threw, or the lease expired, and the bytes may have landed. It falls into the `REJECTED` branch and
reads `Rejected by`. That was true before this commit, but the new comment and spec sentence state
the split as complete. Dropping the second sentence from `client.md` is enough. The comment's own
claim ("its attempts ran out") holds, because a retried code only reaches `giveUp` by exhaustion.

### 3. An older test now pins the legacy shape without saying so

`apps/ui/src/lib/log/action-log.test.ts:163-193`. "a delivery given up on keeps its reason" builds
an attempt-5 `unreachable` failure with no `retrying` and asserts `failed?.strip` is undefined,
under "Retried, it is not over". The pool now writes `retrying: false` on that attempt, and that
entry strips (see the new test at `:88`). The test still passes, but it now checks the fallback for
old entries, while its comment describes the current pool.

---

## Non-issues

- **No migration.** `detail` is free-form JSON on the wire (`apps/daemon/src/schemas/action.ts:30`)
  and in the store. Old entries keep their shape and are read by their code. The mirror carries no
  action log (`docs/specs/mirror.md:74`; `MirrorSubject` is item, destination, template and
  pool-setting only).
- **`http-v1.md`** documents no `delivery-failed` detail keys, so it needs no change. The daemon
  log (`apps/daemon/src/log/actions.ts`) spreads `retrying` into the line as a field, and every
  `delivery-failed` stays `warn`, as `http-v1.md:279` says.
- **The `Not delivered to` wording on a final failure with a retried code** is right. It matches
  `shell.md`, CONTEXT.md ("given up on after its retries is abandoned"), the abandon beside it,
  `Record.svelte:354`'s account and `Row.svelte:123`, which accepts both words. It is seldom seen:
  the abandon takes its place in the same read, and in a live session the key `failed:<record>`,
  already spoken by the first `retrying`, stops the final failure from being raised at all.
- **What a person sees changes only as intended.** A retried unprepared delivery reads `retrying`,
  without the accent or the strip. Its firing turns to retrying and offers Cancel. The batch counts
  it as still pending, so a later `routed` is no longer dropped by the tally. On the final attempt
  after exhaustion, the history loses the `retrying` it used to hold. The bell still counts the
  failure and the abandon once (restated).
- **`LogRow` and `Record.svelte`.** `delivery-failed`'s fact is `refusal`, not `detail`, so
  `retrying` is never drawn as a pair. `Record.svelte` finds the ending by kind
  (`isRouteEnding`), which the commit does not touch.
- **Seed and stage fixtures** do not write `delivery-failed` details by hand. They come through
  `/v1` and get the key from core.
- **`retrying: true` on `rejected-by-destination`** (`action-log.test.ts:109`) is a state core
  cannot write. The test pins that the key outranks the code, which is the decision.
- **Each new test fails with its fix reverted.** Without `work.ts:280`, the integration test reads
  `undefined` and `routing.test.ts:375` misses its key. With `isRetrying` reverted to
  `hasRetriedCode`, the UI tests for unprepared and ran-out fail, and so do the client's `endsRoute`
  and `isRetrying` tests. With the `over` choice reverted, "is not delivered" fails on `what`.
  Checked by reading; the suites are green as committed.
- **The dead `again ? {} : …` branches** in the `retrying` return (`action-log.ts:310-311`) can
  never fire after the early return. They are on `main` too and are not this commit's.

---

## Resolution

1. **Fixed** in the commit that follows. The developer decided that the abandon beside a rejection
   says `Rejected by`. The `work-abandoned` notice for a record reads its own failure code, and a
   `rejected-by-destination` gets the rejection's wording, reason and strip. `StatusLine.test.ts`
   now writes a rejection with its abandon, as the pool does.
2. **Fixed** in the commit after b4399d6f. The comment says only that a retried code means the
   attempts ran out. The client spec sets a delivery given up on after its retries apart from every
   other failure that is over.
3. **Fixed** in the same commit. The test's last failure carries `retrying: false`, as the pool
   writes it now, and reads `Not delivered to` with the strip, which the abandon then restates in
   its place. Entries without the flag are covered by the unprepared test and the client's
   fallback tests.
