# Responses match their schemas

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/http-v1.md`
**Closed**: 2026-12-26

---

## Goal

Every `/v1` response a handler sends is checked against the schema its route declares: its shape
at compile time, and in the daemon's tests at runtime, where a field the schema does not declare,
a field it requires and the body lacks, or a status the route does not list fails the test.

Today the link from core's types to the daemon's zod schemas is held by hand. Handlers send
through `json(body: unknown, status)` (`apps/daemon/src/utils/responses.ts`), and no schema is
compared with a core type. The rest of the chain is already checked: `openapi.test.ts` holds the
committed document to the routes, and `generated.test.ts` holds the client's types to the document.

## Order

This plan lands first of the four written on 2026-12-26.

- `kinds-say-what-they-are` and `routes-in-a-folder-each` edit the same handlers and schemas, and
  start once this is on `main`.
- `contracts-beside-their-code` touches no daemon file and may run beside this one.

## Decisions

These are settled. Do not reopen them while implementing.

- **Typing goes through `serve`.** `serve` (`apps/daemon/src/routes/serve.ts`) stays the one place
  a route is bound. It carries the door per route and the served-twice and never-served checks.
  `@hono/zod-openapi`'s `app.openapi` is not adopted.
- **The body type for a status is a deeply readonly form of `z.output` of the schema the route
  declares for that status.** A probe on 2026-12-26 confirmed it works:
  - Core's `Item` is assignable to it. Branded ids pass as `string`, and readonly arrays pass
    against the readonly form.
  - Plain `z.output` is not enough, because core's readonly arrays do not assign to its mutable
    arrays.
  - A status the route does not declare is rejected at compile time.
  - No schema needs `.readonly()`, and the OpenAPI document does not change for typing's sake.
- **Known drift, found by that probe.** Core's `Agent` (`packages/core/src/types/domain/agent.ts`)
  has `{ kind: "notemap" }`, which the tag schema's `by` union in
  `apps/daemon/src/schemas/item.ts` lacks. Add it there. That regenerates `openapi.json` and
  `generated.d.ts`, and the client's handling of a tag's `by` takes the new case in the same
  commit.
- **Non-JSON responses are outside the check.** These are:
  - `/v1/assets/{id}/content` and the routing output stream, which declare `*/*` binary content.
  - The 204 answers in the destinations, routing, templates and tokens handlers.
  - `/v1/openapi.json` and the docs, which no route declares.

  They keep sending a bare `Response`. Everything else goes through the typed sender.
- **The full-stack suite does not run the runtime check.** It runs the production binary, which
  gets no test switch. The daemon's own tests hold the schemas.
- **AGENTS.md** gains this line under Verification, in phase 3, worded as agreed: "A type error at
  a handler's response, or a response the daemon's tests refuse, is drift between core and `/v1`.
  Fix the schema or the handler, never cast."

---

## Tasks

### Phase 1 — a handler's body is typed by its route

Depends on nothing.

- [x] Create branch `agent/responses-match-their-schemas`. _(2026-12-26)_
- [x] Give `serve` a sender typed by the route it serves, as decided above. _(2026-12-26)_
- [x] Do the same for refusals: a refusal is sent only with a status its route declares through
      `errorResponse`. Where the types cannot express that, leave it to phase 2's runtime check,
      and say so in the commit. _(2026-12-26)_
- [x] Move every handler under `apps/daemon/src/routes/` onto the sender, one resource per
      commit. About a hundred `json(…)` and `refuse(…)` calls across 24 files. `json` stays only
      for the non-JSON cases listed above, or goes. _(2026-12-26)_
- [x] Fix every type error this turns up, starting with the `notemap` agent. Fix the schema where
      it is the schema that lags, and the handler where the handler is wrong; never a cast. List
      each one in its commit message. A schema change regenerates `openapi.json`
      (`pnpm --filter @notemap/daemon openapi`) and `generated.d.ts`
      (`pnpm --filter @notemap/client codegen`), and updates the client code that reads the field
      in the same commit. _(2026-12-26)_
- [x] `git commit` after each resource. _(2026-12-26)_

**Verify**: `pnpm typecheck` is green. `git diff main -- apps/daemon/openapi.json` shows only the
drift fixes. Dropping `processedAt` from core's `Item` fails
`pnpm --filter @notemap/daemon typecheck` at the handlers that send items. Restore it afterwards.

### Phase 2 — the daemon's tests check every response at runtime

Depends on phase 1, for the lookup from a route to its schemas.

- [x] Add an option to `createApp`, off in `main.ts`, and on in
      `apps/daemon/src/testing/fixture.ts` and in every other test that builds the app (find them
      with `grep -rn "createApp(" apps/daemon/src`). With it on, each JSON response is checked
      against the schema its route declares for its status, and a mismatch throws, which fails
      the test. A mismatch is:
  - a field the schema does not name;
  - a body that does not parse;
  - a status the route does not list. _(2026-12-26)_
- [x] Detect undeclared fields by comparing the body with what the schema's parse keeps. Parsing
      strips unknown keys, so any difference is an undeclared field. Do not declare schemas
      strict, because that would change the published document. _(2026-12-26)_
- [x] Run the daemon's whole suite with the check on, and fix every drift it finds the same way as
      in phase 1. _(2026-12-26)_
- [x] Tests beside the check: a handler that sends an undeclared field fails, and a status its
      route does not list fails. Revert the check and watch both fail, then restore it. _(2026-12-26)_
- [x] `git commit`. _(2026-12-26)_

**Verify**: `pnpm check` and `pnpm test:stack` are green. Adding a field to what one handler sends
fails that route's tests. Remove it afterwards.

### Phase 3 — docs

Depends on phase 2.

- [x] `docs/specs/http-v1.md`: each route's declared schema is what its responses are held to, at
      compile time and in the daemon's tests, and a field reaches `/v1` only where a schema names
      it. _(2026-12-26)_
- [x] AGENTS.md, Verification: add the line given under Decisions. _(2026-12-26)_
- [x] `git commit`. _(2026-12-26)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The point of the plan is that the existing route tests become checks of the wire shape. Phase 2
adds tests for the check itself. Its value is in failing, so each one is watched failing with the
check reverted.

---

## Notes

The wire shape changes only where it disagreed with what was sent, and then towards what was sent.
Nothing stored changes, so there is no migration. A field that appears in `generated.d.ts` for the
first time is one the client was already receiving.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
