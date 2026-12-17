# Review: Routes by resource, and the batch in core (PR #166)

**Date**: 2026-12-17
**Status**: Resolved
**Scope**: `git diff main...HEAD` on `agent/routes-by-resource-and-batch-in-core`: `apps/daemon/src/routes/`, `apps/daemon/src/app.ts`, `apps/daemon/src/openapi.ts`, `apps/daemon/openapi.json`, `packages/core/src/pool/batch.ts`, `packages/core/src/types/api/pool.ts`, `tests/integration/src/templates.test.ts`, ADR 67/84, specs
**Plan**: `docs/plans/done/routes-by-resource-and-batch-in-core.md`
**Spec**: `docs/specs/http-v1.md`, `docs/specs/security.md`, `docs/specs/core.md`

---

## Resolution

Resolved 2026-12-17, on the same branch.

1. Fixed. An integration test runs `pool.items.batch` for tag, untag, archive and unarchive and
   reads `batch` back from each log entry. It fails with the id dropped from any one of the three
   calls. The plan's mutation note no longer overclaims.
2. Fixed. An integration test resends a batch after its reservation was delivered and expects
   `skipped`. It fails with `record.state === "pending"` replaced by `true`.
3. Fixed in `BatchOutcome`'s comment and in core.md's "A batch": `skipped` is an item already as
   asked, or one a trigger tag reserved nothing on.
4. Fixed. The comment is gone; `PERSON` and core.md say it.
5. Fixed: `route/vault`.
6. Accepted, no change. A path under `/v1/tokens/*` or `/v1/accounts/*` that matches no route now
   answers like any other unknown path.
7. Fixed. `OPEN` is `[{}, { session: [] }, { accessToken: [] }]`, still read by identity.
   `openapi.json` is regenerated; the client's generated types did not change. http-v1.md says so.
8. Fixed. A daemon test sends `MAX_BATCH` distinct ids plus one repeat and is answered. It fails
   when the limit counts `items.length`.
9. Fixed. The plan's unknown records that the resend's answer did not change.

---

## Overall

Both halves do what the plan says. The split lost nothing. Every non-import line of `main`'s
`definitions.ts` is in `definitions/`, and `openapi.json` with `security`, `securitySchemes` and
`info.description` stripped matches `main` exactly, including path and schema order. Auth matches
`main` for every route a definition declares. The only differences are on requests no route
matches, and on `noticeOrigin`, which now runs only on sign-in (see 6 and Non-issues). The batch
move behaves the same: `normalised` is `trim`, every stored trigger tag sits in `route/`,
`recordsFor` is `store.routingRecords`, and `stepsOver` uses the same observed `ports` as the
single-item calls. No bugs. The main finding is a test gap that the plan's mutation note hides:
nothing checks that `pool.items.batch` hands its id to `untag`, `archive` or `unarchive`, or that
`reservedBy` only counts pending records. I confirmed this by mutating all four sites at once:
core, integration and daemon suites stayed green. `pnpm check` passes.

---

## Bugs

None.

---

## Design

### 1. The batch id reaching untag, archive and unarchive is tested nowhere, and the plan says it is

`packages/core/src/pool/batch.ts:61-63`. Dropping `batch` from `stepsOver`'s `untag`, `archive`
and `unarchive` leaves every suite green (core 276, integration 405, daemon 910). The integration
tests "carries the batch on an archive / on an untag and an unarchive"
(`tests/integration/src/templates.test.ts`) call `pool.items.archive`/`untag`/`unarchive`
directly, never `pool.items.batch`. The two new integration tests only check outcomes. The removed
daemon test "writes the batch id on every entry it logs" covered `tag` alone, and "reads the log by
batch" in the daemon also tags. So the gap is older than this PR. Still, the plan's note
(`docs/plans/done/routes-by-resource-and-batch-in-core.md:124`) says the 34 no-coverage mutants are
"`stepsOver`, the wiring, which `tests/integration` runs". The integration suite runs that code
but checks none of these lines. The batch id on the log is what ADR 67 kept and what
`GET /v1/actions?batch=` reads.

Fix: one integration test per action that runs `pool.items.batch` and reads the entry's `batch`
back from the log. Correct the plan note.

### 2. "One already delivered is skipped too" is a spec claim with no test

`docs/specs/core.md:441-442`, `packages/core/src/pool/batch.ts:76`. Replacing
`record.state === "pending"` with `true` survives every suite. That is the case where a batch is
resent after its reservation was delivered: the item still carries the tag, and the batch would
answer `reserved` with a record that can no longer be cancelled. The behaviour is what `main`
had. Now that core.md states it as a rule, it needs a test.

Fix: an integration test that fires a batch, delivers the reservation, sends the batch again and
expects `skipped`.

---

## Minor

### 3. `BatchOutcome`'s comment says nothing changed for `skipped`, which is false for one case

`packages/core/src/types/api/pool.ts:379`: "`skipped` is an item already as asked, which nothing
about it changed." A trigger tag that lands without firing, because the template already filed
the item, returns `changed: true` and answers `skipped`. The tag was written and a `tagged` entry
logged. core.md (around line 437) states this case correctly. The comment should drop "which
nothing about it changed", or say "or where the template had already filed it".

### 4. The `PERSON` comment makes an "only" claim that nothing enforces, in shell words

`packages/core/src/pool/batch.ts:50`: "Nothing but a person marks rows, so a batch is always a
person's." Marking rows is the shell's concept (CONTEXT.md, **Marked**), and nothing in core stops
a non-person caller. The decision is already in core.md ("A batch is a person's"). Drop the
comment, or reword it as the rule ("a batch is a person's") without the "nothing but" claim.

### 5. The core unit tests use a trigger tag outside the trigger namespace

`packages/core/src/pool/batch.test.ts:23`: `TRIGGER = "to/vault"`. `triggers` is faked, so the
tests pass. But a real pool never treats `to/vault` as a trigger, and a reader who takes the
fixtures as examples will be misled. Use `route/vault`.

### 6. Requests no route matches under the old session-only prefixes answer differently

`apps/daemon/src/routes/serve.ts:45`. `main` put `requireSession` on `/v1/tokens/*` and
`/v1/accounts/*`, for every method. With an access token, `GET /v1/tokens/x`, `/v1/accounts/a/b/c`
and `OPTIONS /v1/tokens` answered `403 session-required`. They now answer 405, 404 and 204. A
route added later under those paths is still caught, because `serve.test.ts` pins the full list of
session routes. These answers are arguably more accurate. The change is still unannounced, and
neither the commit nor the PR mentions it.

### 7. `OPEN` declares `security: []`, which tells an OpenAPI reader the route ignores credentials

`apps/daemon/src/routes/definitions/security.ts:2`. Every open route runs `identify`, and
`GET /v1/health` and `GET /v1/session` answer differently when a credential is sent. In OpenAPI,
optional auth is `[{}, { session: [] }, { accessToken: [] }]`. `[]` means no auth at all. The
http-v1.md wording (line 2119, "nothing (`[]`)") matches the code. Whether the document should
say "optional" is a call to make before generated clients rely on it.

### 8. The batch limit's test does not reach the distinct count

`apps/daemon/src/routes/batch.ts:26`. Counting `items.length` instead of distinct ids keeps
"refuses a batch over the limit" green, because none of its ids repeat. `main` had the same gap.
The limit now relies on core deduplicating, so a test that sends `MAX_BATCH + 1` ids with one
repeated and expects 200 would pin both.

### 9. One of the plan's unknowns is still open

`docs/plans/done/routes-by-resource-and-batch-in-core.md:146`, "Whether moving the batch changes a
resend's answer". The implementation reads the tag result and `routingRecords` separately, as
`main` did, so the answer did not change. The plan should say that.

---

## Non-issues

- **`noticeOrigin` now runs only on `POST /v1/session`.** `main` put it on the path, so it also
  ran on `GET`/`DELETE /v1/session`. The log text ("a sign-in arrived") and security.md:500 ("the
  first sign-in whose `Host` disagrees") both describe sign-in only. The new behaviour matches
  both. The full-stack session test counts the warning.
- **Middleware order is unchanged.** `requireJsonBody`, then `authenticate` (except open paths),
  then the route's guard (`identify` or `requireSession`), then `noticeOrigin` on sign-in, then
  the handler. This was `main`'s order for each declared route.
- **`identify` now runs only on the methods that have routes on `/v1/health` and `/v1/session`.**
  Other methods are 405, so nothing reads the identity.
- **Unknown `/v1` paths** are still behind `authenticate` (401 signed out, 404 signed in), as on
  `main`.
- **`methodsFor` sees guard registrations.** Each guard is registered under its route's method and
  path, so the `Allow` set is unchanged.
- **The `serve.test.ts` walk is not vacuous.** Emptying the `open` guard fails four session tests.
  Removing a declaration throws at `createApp`. The open and session lists are pinned exactly.
- **The trigger lookup differs only in form.** The daemon used `templates.list()` and compared
  `triggerTag === tag.trim()`. Core uses `normalised` (a trim), checks the `route/` prefix and
  calls `routingTemplateByTriggerTag`. Templates are refused unless their trigger tag is in
  `route/` (`lifecycle.ts:243`), so the namespace check only skips a read.
- **Removed daemon HTTP tests.** "Same reservation when sent again" and "leaves out an earlier
  tag's reservation" moved to integration `templates.test.ts:1797`. "Skips an item already
  archived" moved to `:1823` and core. "Acts once on an item named twice" and "skips an item the
  template already filed" moved to core with fakes. "Refuses taking off a held trigger tag" is the
  per-item untag refusal passed through, covered by the single-item tests. "Writes the batch id on
  every entry" is covered for `tag` and `template-fired` by integration `:1797`, which needs
  `applied.batch`. The other actions are finding 1.
- **`asAction` in the daemon** rebuilds the action without its optional keys, which
  `exactOptionalPropertyTypes` requires. It is not a domain decision.
