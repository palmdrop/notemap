# Routes by resource, and the batch in core

**Date**: 2026-12-17
**Status**: Done
**Spec**: `docs/specs/http-v1.md`, `docs/specs/security.md`, `docs/specs/core.md`
**Closed**: 2026-12-17

---

## Goal

> Each `/v1` route is defined in a file for its resource and states its own auth. A test walks
> every route, so a route added without auth, or without a handler, fails. And the batch's
> per-item rules are core's, tested there, with the daemon's batch route doing no more than its
> other routes. If the design session decides against the second half, it is dropped here with
> the reason.

The two remaining Phase 5 items of [audit-2026-12](../audit-2026-12.md).

---

## Where it stands

- `apps/daemon/src/routes/definitions.ts` is 2,189 lines: 67 `createRoute` definitions, their
  imports, and `ROUTES`, which `openapi.ts` reads. The handlers sit beside it, one file per
  resource (`routes/tags.ts`, `routes/batch.ts`, …).
- `app.ts` wires each handler to its definition by hand, `app.get(honoPath(x.path), handler)`.
  Nothing checks that every definition in `ROUTES` is served.
- Auth is applied by path, in `app.ts` and apart from the routes:
  - `OPEN_PATHS` is exempt from `authenticate`.
  - `identify` runs on `/v1/session` and `/v1/health`.
  - `requireSession` covers tokens, accounts, account kinds and `/v1/sessions`, some by a `/*`
    prefix.
  - The descriptions say "**A session is required.**" in prose, and that wording is not checked
    against the middleware.
- `openapi.ts`'s document description says "no authentication", which is stale.
- `routes/batch.ts` makes domain decisions:
  - it drops repeated ids;
  - it finds the template that the tag triggers;
  - it reads `changed` and `fired` into `tagged`, `skipped` or `reserved`;
  - on a resend, it finds the batch's own pending reservation;
  - it treats `already-archived` and `not-archived` as `skipped`.

  Its tests are HTTP tests (`batch.test.ts`), and core's mutation run never sees these rules.
- [ADR 67](../../adr/0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md) chose the opposite: "the
  daemon runs the batch", and core "never makes a batch". core.md says "batching and processing
  rituals belong to the host or client". Phase 2 reverses both, so it needs a superseding ADR.
  ADR 67 rejected an atomic batch in core (its Option 3). The proposal here is not that. It is the
  same per-item loop, which is not atomic, moved into core.

---

## Tasks

### Phase 1: routes by resource, auth beside each

Depends on nothing. No stored data or `/v1` behaviour changes.

- [x] Create branch `agent/routes-by-resource-and-batch-in-core` _(2026-12-17)_
- [x] Design with the developer, before any code:
  - the auth levels: `open`, `identify`, `authenticated` and `session` are what `app.ts` applies
    today;
  - whether a definition carries its handler, so `app.ts` registers every route in one loop, or
    carries only its auth, with handlers still wired by hand;
  - whether the OpenAPI document states auth (`security`) from the same declaration.

  _(2026-12-17: three doors, `open`, `signed-in` and `session`. Each is declared as the route's
  OpenAPI `security`, from the constants in `definitions/security.ts`. Handlers are still wired one
  line each in `app.ts`, through `serve(route, handler)`.)_
- [x] Split `definitions.ts` into one definitions file per resource _(2026-12-17)_, in `routes/definitions/`, named after that resource's
      handlers, along the files `routes/` already has. Shared pieces (`errorResponse`, page
      queries, `honoPath`) go in one small file. `ROUTES` is built from the per-resource lists.
- [x] Each definition declares its auth, and `app.ts` applies auth from that declaration alone.
      `OPEN_PATHS` and the per-path `requireSession` and `identify` lines go away. `/v1/openapi.json`
      and `/docs` remain the only open paths outside `ROUTES`.
- [x] Keep the order where it matters: `assetLimitsRoute` before `assetRoute`. Either a test
      pins it or registration no longer depends on order. _(the order is kept, and `assets.test.ts` pins it)_
- [x] Fix the stale "no authentication" in `openapi.ts`.
- [x] Tests (`routes/serve.test.ts`):
  - every route in `ROUTES` is served;
  - a signed-out request to every route that is not `open` is refused, and an access token on
    every `session` route is refused;
  - each test fails with its declaration removed from one route.
- [x] Specs: `security.md` and `http-v1.md` say where a route's auth is stated, if they describe
      it today. Nothing else changes.
- [x] `pnpm check`, then `pnpm test:stack`, since this rewires the HTTP surface
- [x] Commit

**Verify**: `pnpm check` and `pnpm test:stack` pass. `git diff main --stat -- apps/daemon/openapi.json`
shows only the description fix, plus `security` if that was chosen. Deleting one route's auth
declaration makes the walk test fail.

### Phase 2: the batch in core

Depends on Phase 1, only because both touch `routes/batch.ts` and `app.ts`. It is a separate
decision, and it can be dropped on its own.

- [x] Design session with the developer: whether to do it at all, given there is one caller.
      For: the rules above get core's unit and mutation tests, and the route becomes plain
      wiring. Against: core.md's line that batching belongs to the host, and a larger core API.
      If no, mark this phase `[-]` with the reason and drop the audit line the same way.
      _(2026-12-17: yes)_
- [x] If yes, design the core interface with the developer:
  - where it lives (`pool.items`, or a `pool.batches`);
  - the outcome union. It is the daemon's `Outcome` today, refusals included;
  - whether `cancelMany` comes along;
  - whether `MAX_BATCH` stays a host limit or becomes core's.

  _(2026-12-17: `pool.items.batch(batch, items, action)`, always a person's. The outcome union is
  the daemon's, with core's refusal in place of an error body. `cancelMany` and `MAX_BATCH` stay
  in the daemon. The loop runs over `BatchSteps`, the per-item calls, so core tests it against
  fakes: core's own behaviour tests otherwise live in `tests/integration`, out of its mutation
  run's reach.)_
- [x] ADR 84: superseding the parts of ADR 67 this reverses ("the daemon runs the batch", "core never
      makes a batch"), keeping its id, replay and non-atomic decisions. ADR 67 gets a superseded-by
      note. Update `docs/adr/README.md`.
- [x] Core: the batch operation, with tests for each rule listed under "Where it stands": a
      repeated id, a trigger tag and a plain tag, a resend that finds its own reservation and not
      an earlier one, and archive and unarchive already settled.
- [x] Daemon: `batchHandler` parses the request, calls core and maps refusals to error bodies.
      Nothing more. Move each HTTP test that only checks a rule now in core into core's tests,
      and keep one for each status.
- [x] `pnpm --filter @notemap/core mutation` over the new module. Read what survives.
      _(54 killed, none survived. The 34 with no coverage are all `stepsOver`, the wiring. Of
      those, `tests/integration` checks the batch id reaching each per-item call and the
      pending-only resend, both added in review)_
- [x] Specs:
  - core.md: the batch operation, and the "rituals belong to the host" line reworded;
  - http-v1.md: "the daemon runs the batch, not the pool" rewritten.
- [x] `pnpm check`, then `pnpm test:stack`
- [x] Commit, open the PR, review it into `docs/reviews/`, resolve the review _(2026-12-17, [review](../../reviews/done/routes-by-resource-and-batch-in-core-2026-12-17.md))_
- [x] Tick both lines in `audit-2026-12.md` with a link to this plan _(2026-12-17)_

**Verify**: `pnpm check` and `pnpm test:stack` pass. `apps/daemon/openapi.json` is unchanged by this
phase. `routes/batch.ts` imports no domain type beyond what a single-item route does.

---

## Unknowns

- **Whether auth by declaration fits Hono's middleware order.** Auth is a `use` before each
  handler today. If a per-route declaration cannot run before the body read and the JSON check
  that `app.ts` applies to `/v1/*`, the fallback is to generate the per-path `use` lines from the
  declarations, in the same order as now.
- **Whether `@hono/zod-openapi`'s `createRoute` keeps an extra field.** If it drops or rejects one,
  auth goes in a wrapper around the definition instead.
- **Whether moving the batch changes a resend's answer.** `reservedBy` reads routing records after
  the tag. In core, both could be read in one transaction, which may change what a resend racing
  a delivery answers. If it does, the new answer is specified in core.md and the ADR, not
  smuggled in. _(It does not: core reads the tag's result and then the records, apart, as the
  daemon did, so a resend racing a delivery answers what it answered before.)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Each new test must fail with what it guards reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
