# Review: Responses match their schemas

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/main...HEAD` on `agent/responses-match-their-schemas` (PR #191)
**Plan**: `docs/plans/done/responses-match-their-schemas.md`
**Spec**: `docs/specs/http-v1.md`

---

## Overall

The implementation matches the plan. `serve` hands the last handler a sender typed by its route
(`apps/daemon/src/routes/sending.ts`), every JSON answer goes through it, and the bare `Response`s
left are the ones the plan lists. Under `checkResponses` the per-route `checking` middleware holds
status, parse and stripped keys. The drift it turned up was fixed at the right end each time
(narrower core refusal types, a `notemap` agent on the tag schema, `unknown-template` on the
route's 404), and each fix is listed in its commit. `pnpm check` is green. http-v1 and AGENTS.md
describe what landed. No bugs. The most important finding is a side effect nobody called out:
sending through the context changes what a few open routes put on the wire (2). Also, the check
cannot see refusals raised before a route's chain starts, and one of them is real undeclared drift (3).

---

## Bugs

None.

---

## Design

### 1. The `by` drift was closed by widening `/v1`, against core's stated invariant

`apps/daemon/src/schemas/item.ts:27`, `packages/client/src/state/catching-up.ts:48`. core.md
(around line 605) says the `notemap` agent is "used for that and nothing else: a tag, an artifact
or a suggestion is always somebody's". The probe found that core's `Tag.by` is typed `Agent`,
which is looser than that rule. The plan fixed the mismatch by adding `{ kind: "notemap" }` to the
wire schema. The published document and the generated client types now advertise a case the
domain says never happens, and the client dropped the guard that ignored it. http-v1 now has to
explain the gap ("though nothing in core tags as `notemap`"). The alternative fixes the type
instead of the wire: narrow core's `Tag["by"]` to `Exclude<Agent, { kind: "notemap" }>`, and the
schema stays as it was. The plan settled this, so this finding goes to the developer and is not a
fix request. With the type narrowed, `/v1` stays smaller and the client's guard is no longer
needed, because the type rules the case out.

### 2. Sending through the context now carries a staged cookie clear on the open routes

`apps/daemon/src/routes/sending.ts:86`, `apps/daemon/src/middleware/authenticate.ts:59`. When a
session cookie does not check out, `resolveIdentity` stages `clearSessionCookie` whether or not the
route requires credentials. Before this change, the open routes answered with a fresh `Response`
(`utils/responses.ts`'s `json`), and that dropped the staged header. `send` builds on
`context.body`, so the header now goes out. A minimal Hono repro confirms it: `c.body(...)`
carries the staged `Set-Cookie`, and `new Response(...)` does not.

```
stale cookie → GET /v1/session (or /v1/health, or a 401 from POST /v1/session)
  → before: 200, cookie kept
  → now:    200 + Set-Cookie s=; Max-Age=0
```

This is probably what the middleware always meant to do, and it is harmless in the common flow.
Still, it is a wire change that ebb6d465 does not mention (that commit only talks about the login
cookie), no test covers it, and http-v1:257 still says a bad cookie is cleared "as it is
refused". Choose one of the two: state it in the spec and test it, or keep the old answer on
purpose.

### 3. The runtime check sits inside the route's chain, so app-level refusals escape it, including undeclared ones

`apps/daemon/src/routes/serve.ts:72`, `apps/daemon/src/app.ts:208-209`. `checking` is the first
handler `serve` binds. `requireJsonBody` and `authenticate` are `app.use` middleware registered
before it, so when they refuse, `checking` never runs. The 401 is listed daemon-wide in the error
table, so that one is fine. The 415 is real drift: `requireJsonBody` refuses any POST/PUT/PATCH
whose media type is not JSON, including routes that read no body. Those routes do not list 415:
`POST /v1/routing/{record}/cancel`, `/withdraw`, `/reinstate`, `/v1/destinations/{id}/retire`,
`/unretire`, `/v1/storage/measure` and `/v1/reclaim` (see `openapi.json`). The plan's Goal and
the new http-v1 paragraph say "a status the route does not list fails the test". These statuses
are not listed, and the check cannot fail on them. The drift predates the PR, but the PR's claim
covers it. Either declare 415 on those routes, or make the spec say that the door's and the
media type's refusals are outside the check.

---

## Minor

### 4. "Sends JSON only through the sender" is a convention, not a type

`apps/daemon/src/routes/sending.ts:70`, http-v1 "What a route declares is what it sends". `Answer`
returns any `Response`, so `context.json(anything)` or `new Response(JSON.stringify(...))` in a
handler still compiles. The tests' runtime check is what would catch one. Today the code follows
the convention: the only bare `Response`s are the plan's exceptions. The spec sentence states the
convention as a compile-time guarantee. Reword it, or add a lint rule against
`context.json`/`new Response` under `routes/`.

### 5. The `templates.resolve` overload is a claim nothing checks

`packages/core/src/types/api/pool.ts:303`, `packages/core/src/pool/pool.ts:46`. 56d353be says
"the daemon's response check is what holds it". It holds nothing: no input reaches
`argument-not-asked` without supplied arguments, so no daemon test can draw the mismatch. The
claim is true today (`notAsked(template, {})` finds nothing), but if `apply.ts` changes, nothing
will notice. A separate as-is path in `apply.ts`, typed by what it can refuse, would let the
compiler carry the claim.

### 6. A type declaration between imports

`packages/core/src/pool/templates/patterns.ts:3-7`. `PatternRefusal` sits between the first
import and the rest. Move it below the imports.

### 7. `app.ts`'s rethrow of `ResponseMismatch` has no direct test

`apps/daemon/src/app.ts:324`. `checking.test.ts` builds its own app with its own `onError`, so
removing the line from `createApp` does not fail that suite. Without the line, a mismatch becomes
a bare 500, and most route tests would still catch it through their status assertions. A test
that asserts nothing about the status would pass silently. One fixture-level test through
`createApp` would close this.

---

## Non-issues

- **Error bodies are loose objects** — `errorSchema` uses `z.looseObject`, so a refusal's facts
  pass `undeclared` by design. Only `code` is held, and only at runtime (6b963a15 says so).
- **Handlers serving two routes take `Answer<A | B>`** — queue/archived and retire/unretire
  declare the same bodies, so the union widens nothing in practice.
- **`checking` returns early when `context.error` is set** — Hono's compose sets it before calling
  `onError` at the throwing level, so a handler's bug stays a 500 and is not reported as a
  mismatch.
- **`checking` comes before the route's guards** — intended. `requireSession`'s 403 is a route-level
  refusal, and routes list it.
- **`TAG_STATUS` lost `trigger-tag-held`** — only untag raises it, now enforced by
  `TaggingRefusal`/`UntaggingRefusal`. The tag route never listed 409.
- **No migration** — no stored shape changes. The client's held tags gain a union case that old
  data never carries.

---

## Resolution

1. Fixed in 627d01b8; the developer decided to narrow the type rather than widen the wire. Core's
   `Tag["by"]` is a `TagAgent`, the mirror's parse refuses a tag by notemap, and the tag schema,
   openapi.json, generated.d.ts and the client's catching-up are back as they were on `main`.
2. Fixed in b536edcf. `send` and `refuse` build a fresh Response again, so a cookie clear the door
   stages stays off the open routes as before; signing in sends through `sendStaged`, which
   carries the session cookie. A test in `session.test.ts` sends a stale cookie to
   `GET /v1/session` and `GET /v1/health` and finds no `Set-Cookie`; it fails with the fix reverted.
3. Fixed in cebeab66. The seven routes that read no body list `415`, openapi.json and
   generated.d.ts are regenerated, and a test holds every `POST`, `PUT` and `PATCH` to listing it
   (it fails without the declarations). The check stays inside each route's chain: moving it
   app-wide would also hold the door's `401`, which routes do not list. http-v1 says the check
   covers a route's own chain and that the `401` and the `415` are outside it.
4. Left: a lint rule would be its own change; the runtime check catches what reaches it.
5. Fixed in ca4ca8ff; the developer decided to split the method. `templates.resolve(item, id)`
   answers a `TemplateAsIsRefusal` and `templates.resolveWith(item, id, supplied)` a
   `TemplateResolveRefusal`, and the as-is path never reaches `notAsked`, so the compiler holds the
   narrower type. 56d353be's message still claims the daemon's response check held the overload,
   which it never did; pushed history is not rewritten.
6. Fixed in 9cd32991.
7. Fixed in 3344dc2f. A test through the fixture's app patches the pool to answer an item with a
   field the schema does not name, and expects the request to reject with `ResponseMismatch`; it
   fails with the rethrow in `app.ts` removed.
