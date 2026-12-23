# A reservation is made in one place

**Date**: 2026-12-23
**Status**: Done <!-- Todo | In progress | Done -->
**Spec**: `docs/specs/core.md`
**Closed**: 2026-12-23

---

## Goal

A route and a fired routing template both reserve their delivery through one `reserve(ports, tx, record,
until)` in `packages/core/src/pool/routing/`, which inserts the routing record and enqueues its
delivery job; nothing else in core builds a delivery job.

---

## Scope

From card F of the 2026-12-23 architecture review, narrowed:

- `reserve` owns the insert and the job. That is where the two copies match exactly, down to
  `attempt: 0` and `notBefore: until`, and the job's shape is what can drift.
- Each caller keeps what is its own: working out `until` from its window, the log entry
  (`delivery-held` or `template-fired`, whose detail differs), `route`'s check that the item exists,
  and `fire`'s stamping of the batch onto `applied`.
- The runner's two `catch` blocks stay in `apps/daemon/src/destinations/runner.ts`. They classify
  thrown errors, using evidence only the runner has (whether anything was attempted). If they moved
  to core, core would export a helper with a single caller.

No behaviour changes. Nothing stored changes shape: the job and the record are written exactly as
they are today.

---

## Tasks

### Phase 1: pin the trigger window (no dependencies)

The undo window has an integration test ("attempts nothing until the undo window closes",
`tests/integration/src/routing.test.ts`). The trigger window has one too, in
`tests/integration/src/templates.test.ts`; this phase came down to checking that it bites.

- [x] Create branch `agent/reservation-made-once` _(2026-12-23)_
- [-] Integration test: a template fired by a trigger tag attempts nothing until the trigger window
      closes, then delivers once _(dropped — it exists: "waits the window out before the delivery is
      claimable", `tests/integration/src/templates.test.ts`, against the fixture's 15 s trigger
      window and 0 s undo window)_
- [x] Check it bites: set `fire`'s `notBefore` to the record's `at` (and, separately, compute
      `until` from `undoWindow`), watch the test fail each time, then restore _(2026-12-23)_
- [-] `git commit`: `test(core): a fired template waits out the trigger window` _(dropped — no test to add)_

**Verify**: `pnpm --filter @notemap/integration test` passes. It fails under both reverts above.

### Phase 2: one reservation (depends on phase 1)

- [x] `packages/core/src/pool/routing/reserve.ts`: `reserve(ports, tx, record, until)` inserts
      the record and enqueues its delivery job. It needs `ports` for the job's id. _(2026-12-23)_
- [x] `route.ts` and `templates/fire.ts` call it. `fire` passes the record with the batch
      already stamped, so what gets inserted does not change. _(2026-12-23)_
- [x] Remove the `JobId` imports that are now unused. Leave `reserve` out of `routing/index.ts`
      unless something outside `pool/` needs it. _(2026-12-23)_
- [x] `git commit`: `refactor(core): a route and a fired template reserve their delivery alike` _(2026-12-23)_

**Verify**: `pnpm check` exits 0. `grep -rn 'kind: "delivery"' packages/core/src --include=*.ts |
grep -v test` finds only `reserve.ts`. The phase 1 test and "attempts nothing until the undo
window closes" both pass unchanged.

---

## Unknowns

- **Does `core.md` say anything this changes?** Probably not: the spec describes the reservation
  and its windows in observable terms, and those stay the same. Read its routing and template
  sections. If they name `route` and `fire` as each enqueuing a job, reword them. Otherwise the
  spec stays as it is, and the PR says so. Resolved: it describes the job each one reserves, not
  where it is built, so it stays as it is.
- **Should `reserve` take the window instead of `until`?** No. Both callers need `until`
  afterwards, for their log entry, and `route` also returns it. Taking the window would mean
  either computing it twice or returning it out of `reserve`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Existing integration tests cover both windows, one each for `route` and `fire`. Neither changed.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
