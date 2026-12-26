# Review: the abandon beside a rejection says Rejected by

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: commit 7f03045c on `agent/action-kinds` (PR #183): `apps/ui/src/lib/log/action-log.ts`, `packages/client/src/actions/kinds.ts`, `docs/specs/shell.md`, the tests beside them
**Plan**: `docs/plans/done/action-kinds.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/client.md`

---

## Overall

The commit does what the developer decided. Core's `work-abandoned` for a routing record carries
everything the new branch reads: `workDetail` puts `failure` (the same `FailureDetail` the
`delivery-failed` beside it gets) and `record` on it, and `concluded` adds `destinationDetail` and
`templateDetail` from the record it read before removing it (`packages/core/src/pool/work.ts:296-306`).
A rejection's code is `DELIVERY_FAILURE.rejected`, `"rejected-by-destination"`
(`packages/core/src/pool/routing/delivery.ts:21`), which is the string `isRejection` compares
against. The run-of-attempts rule still holds: keys stay `failed:r1` and `abandoned:r1`, both carry
`only: delivery:r1`, the abandon is an alarm replacing an alarm, so `restated` keeps the bell at one
and it supersedes the failure in the history. A `retrying` before it, which is not an alarm, is
still kept as a separate notice. Batch tallies are unaffected: the second ending of a record
returns early in `tallying.ended`, and `hear` skips both entries' notices for a counted record. Both tests
that reach the branch, in `action-log.test.ts` and `StatusLine.test.ts`, fail with it reverted. `pnpm check` is green. No bugs. The main finding is that
the commit adds a second classifier for "how an over delivery reads", and it disagrees with the one
in the `delivery-failed` branch a few lines above it.

---

## Bugs

None.

---

## Design

### 1. Two classifiers for one wording, and they disagree on `delivery-outcome-unknown`

`apps/ui/src/lib/log/action-log.ts:297` and `apps/ui/src/lib/log/action-log.ts:330`. A
`delivery-failed` that is over picks its wording as `hasRetriedCode ? NOT_DELIVERED : REJECTED`.
The abandon now picks it as `isRejection ? REJECTED : NOT_DELIVERED`. The two agree on
`rejected-by-destination`, `unreachable` and `delivery-unprepared`. They disagree on every other
code, and on a failure with no code:

```
daemon: adapter threw → failure { code: delivery-outcome-unknown }, retryable false
  → delivery-failed (retrying: false) reads "Rejected by Vault: …, back in the queue"
  → work-abandoned in the same read reads "Not delivered to Vault: …, back in the queue"
```

The abandon wins, so what stays on the line and in the history is `Not delivered to`, as it was
before this commit. But one run of attempts is now worded by two different rules, and the
`delivery-failed` half calls an outcome nobody knows a rejection, which the spec's own definition
("one the destination turned down") rules out. `abandonUnknown` in core produces this code too, so
it is not hypothetical. `action-log.test.ts:144` pins the `Rejected by` half for
`delivery-outcome-unknown`. AGENTS.md's two-near-copies rule applies: pick one. `isRejection` is the
one that matches the spec's words, and it would also take the `hasRetriedCode` read out of the
wording, leaving that predicate to decide only `retrying`.

Fix: one helper, `isRejection(detail) ? REJECTED : NOT_DELIVERED`, used by both branches. Update the
test at `:144` and say in `shell.md` how `delivery-outcome-unknown` reads.

### 2. `docs/specs/client.md` does not list `isRejection`, and its last bullet now says the opposite

`packages/client/src/actions/kinds.ts:80-83`, `docs/specs/client.md:422-425`. The client spec lists
each kind predicate the client says once, and the commit exports a new one without adding it there.
The bullet on retrying also still says `unreachable` and `delivery-unprepared` are "how a shell
tells a delivery given up on after its retries from every other failure that is over". The abandon
branch now tells them apart by `rejected-by-destination` instead. The two specs and the code have
to agree, and this commit only edited `shell.md`.

Fix: add a bullet for a rejection, read from the failure's code. Reword the retried-codes sentence
to whichever rule (1) settles on.

---

## Minor

### 3. The edited paragraph in `shell.md` was not rewrapped

`docs/specs/shell.md:353` is 137 characters. The lines around it wrap at about 100.

### 4. The fired-abandon test's code is one core never writes, and it now decides the wording

`apps/ui/src/lib/log/action-log.test.ts:227-242` uses `failure: { code: "rejected" }`. Before this
commit the abandon ignored the code, so the value did not matter. Now it does: the test pins
`Not delivered to` for something that looks like a rejection only because `"rejected"` is not
`"rejected-by-destination"`. What a real fired rejection's abandon says, `Rejected by **Research
links**`, is not tested anywhere.

Fix: use `unreachable` here to keep this test about the template's name. Optionally add the real
rejection's case.

---

## Non-issues

- **Abandon detail when the record row is already gone**: `concluded` then writes no
  `delivery-failed`, and the abandon has `record` but no `destination`. It reads `Rejected by the
  destination` or `Not delivered to the destination`, which is correct.
- **The strip is raised twice**: the failure and the abandon both set `strip`. The strip holds one
  notice, so the abandon replaces the failure and restarts its timer, and the person sees it once.
- **The StatusLine fixture change** (`StatusLine.test.ts:527-546`): it now sends the two entries
  core writes in one transaction, newest first, which the watcher reverses to oldest first. It
  hides nothing, since `action-log.test.ts` still covers a `delivery-failed` on its own, and the
  test's real subject, the capture lookup, is unchanged.
- **`isRejection` hard-codes the string**: the client does not depend on `@notemap/core`, so
  `DELIVERY_FAILURE` cannot be reached. `RETRIED_CODES` does the same thing beside it.
- **Doc comment on the new test**: other tests in the file have them too.
- **Batch counting**: a rejection in a batch still ends its record once. The abandon's `failed`
  is ignored because the ending is already set.

---

## Resolution

1. **Fixed** in the commit that follows. A failure that is over and the abandon beside it share
   one helper in `action-log.ts`: `isRejection` reads `Rejected by`, and anything else reads `Not
   delivered to`. `delivery-outcome-unknown` is never called a rejection now, and `shell.md` says
   how it reads. `hasRetriedCode` no longer decides any wording. The test of a failure the
   destination gave no words for now expects `Not delivered to`, and fails with the old rule.
2. **Fixed** in the same commit. `client.md` lists the rejection and says it is how a shell tells a
   rejection from every other failure that is over.
3. **Fixed** in the same commit. The paragraph is rewrapped.
4. **Fixed** in the same commit. Every test fixture uses core's code, `rejected-by-destination`.
   The fired-abandon test now pins a real fired rejection's abandon: `Rejected by **Research
   links**`.
