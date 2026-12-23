# Review: A reservation is made in one place

**Date**: 2026-12-23
**Status**: Open
**Scope**: `packages/core/src/pool/routing/reserve.ts`, `packages/core/src/pool/routing/route.ts`, `packages/core/src/pool/templates/fire.ts`
**Plan**: `docs/plans/done/reservation-made-once.md`
**Spec**: `docs/specs/core.md`

---

## Overall

Matches the plan and the stated intent: no behaviour change, no change to stored shape. Nothing worth acting on beyond one plan-text slip. `pnpm check` exits 0.

---

## Bugs

None.

---

## Design

None.

---

## Minor

### 1. Plan's Goal gives the old signature

`docs/plans/done/reservation-made-once.md:12` writes `reserve(tx, record, until)`. The code, and the plan's own Phase 2 task, take `reserve(ports, tx, record, until)`. Edit the Goal line.

---

## Non-issues

- **Behaviour identical.** Job fields (`id` from `ports.ids.next<JobId>()`, `kind`, `subject`, `attempt: 0`, `enqueuedAt: record.at`, `notBefore: until`) match both old copies exactly. Order is unchanged: insert record, enqueue, then `recordAction` in both callers. `fire` still stamps `batch` onto `applied` before calling, so the inserted record is the same. The job id is still drawn after the insert, so id sequence is unchanged.
- **Dropped comment in `fire.ts`** ("Nothing was attempted, so the job's first attempt is the first"). Restated what `attempt: 0` says; the AGENTS.md comment rules favour dropping it.
- **Imports.** `JobId` removed from both callers and no longer used there. `reserve.ts` uses the `#types/*` alias. `route.ts` and `fire.ts` reach `reserve` relatively within `pool/`, which is inside one top-level folder; lint passes. `reserve` is not exported from `routing/index.ts`, as planned.
- **Only `reserve.ts` builds a delivery job.** `grep 'kind: "delivery"'` over non-test core source finds only that file, as the plan's verify step requires.
- **Dropped plan tasks.** The trigger-window test exists (`tests/integration/src/templates.test.ts:491`, "waits the window out before the delivery is claimable"), so dropping the add-test and test commit tasks is accurate. The "check it bites" task is marked done. I did not re-run the reverts.
- **`docs/specs/core.md`.** It describes the reservation and its windows in observable terms and does not name where the job is built. No change needed, and the plan records that.
- **Tests.** No new unit test for `reserve`. Both callers are covered by existing integration tests, and the plan says so.
- **`ports` passed into `reserve`.** Needed only for the job id. Reasonable.
