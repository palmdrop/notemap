# Review: Routes in a folder each

**Date**: 2026-12-27
**Status**: Resolved
**Scope**: `git diff -M origin/agent/kinds-say-what-they-are...HEAD` (PR #194): `apps/daemon/src/routes/`, `app.ts`, `openapi.ts`, `AGENTS.md`, `apps/daemon/README.md`, `docs/plans/purge.md`
**Plan**: `docs/plans/done/routes-in-a-folder-each.md`

---

## Overall

The move does what the plan says and changes nothing anyone can observe. I regenerated
`openapi.json` and it is byte-identical to the base. Every status table from `errors/refusals.ts`
shows up exactly once across the new `statuses.ts` files. After normalising exports and imports, the
only difference is how prettier wraps `statusIn`'s generics. Apart from imports, the only line that
changed in a handler, route, test or schema is the dropped `export *` barrel. The three schemas that
were split out (`ManualPlace`, `SuppliedArguments`, `Capability`) move verbatim. `pnpm check` is
green locally and `stack` passes on CI. No bugs. The remaining findings are about which way the
dependencies between `shared/` and the resources point, plus one stale path in `docs/todo.md`.

---

## Bugs

None.

---

## Design

### 1. `routes/shared/` depends on every resource

`routes/shared/routes.ts:1-77` imports the route definitions of all 22 resources to build
`ROUTES`. `routes/shared/statuses.ts:27` imports `RouteUnfurlRefusal` from `../unfurl/statuses`.
The plan's rule, and the new AGENTS.md line, call `shared/` "what several groups share". That only
holds as a structure if dependencies point one way: resources read `shared/`, and `shared/` reads
no resource. Right now `shared/` sits both below the resources (`statuses`, `schemas`, `serve`) and
above them (`ROUTES`). `unfurl/statuses` and `shared/statuses` import each other. Because one of
the two imports is type-only, there is no cycle at runtime, but the layering is still circular.

There is a second cost. `shared/routes.ts` and `<resource>/routes.ts` use the same file name for
different things: one is the aggregate list, the other is a resource's definitions.

`ROUTES` is not shared by resources. It is the index over them, read by `app.ts` and `openapi.ts`.
It belongs one level up, at `routes/index.ts` or `routes/routes.ts`, beside `routes.test.ts`,
which already lives there for the same reason. `RouteUnfurlRefusal` is daemon-made, like
`DaemonRefusal`. It could sit with it in `types`, or `errorBody` could take a structural
`{ kind: string }` refusal and drop the 23-member union. The plan settled where `ROUTES` lives, so
this is raised for you to decide, not as a deviation.

---

## Minor

### 2. `docs/todo.md:168` still names `routes/definitions/`

The plan's pre-check grep (`apps/daemon/src/\(routes\|schemas\|errors\)`) only matches the full
path, so it missed this relative form: "The zod schema in `routes/definitions/` documents it…".
That folder is gone. It should read `routes/<resource>/routes.ts`. The plan's Decision "No doc names
a moved path" was false for this file.

### 3. `batch/handlers.ts:15` reads `manualMark` from `../routing/handlers`

One resource's handlers import another resource's handlers. This predates the PR
(`routes/batch.ts` imported it from `./routing`). The move makes it more visible, though. The plan
gave status tables an explicit owner-keeps-it rule (`ROUTING_STATUS`, `TEMPLATE_RESOLVE_STATUS`)
but said nothing about a helper with two readers. By the plan's own "read by more than one
resource → `shared/`" rule, it would move. Keeping it with routing is fine too, but then the plan's
rule should cover helpers as well as tables.

---

## Non-issues

- **Resource folders missing `schemas.ts` or `statuses.ts`.** The plan says a file with nothing in
  it is left out (`feed`, `items`, `queue`, `health` and others).
- **`UPLOAD_STATUS`, `BATCH_STATUS` and other single-reader daemon tables stay in
  `shared/statuses.ts`.** Decided: `DAEMON_STATUS` spreads all of them, and splitting them would
  make `shared/` import from resources even more.
- **`app.ts` now imports each resource's routes and handlers in pairs, as well as `ROUTES`.** The
  explicit `serve(…)` list is a settled decision, and the barrel it replaced was `export *`.
- **`routes/routes.test.ts` stays at `routes/`.** It drives several resources through the daemon,
  so it doesn't belong to any one of them. The developer decided otherwise; see the Resolution.
- **`refused-upload.ts` and `marks.test.ts` sit beside the four standard files.** Each has one
  reader (assets, routing). The plan records both moves. The developer moved `refused-upload.ts`
  beside what throws it; see the Resolution.
- **`utils/body.ts` imports `routes/shared/envelope-issues.ts`.** `utils/` stays put by decision,
  and the envelope's issues have two readers.
- **No spec changes.** No spec names the daemon's source layout, and `/v1` is unchanged, as the
  identical `openapi.json` shows.
- **`statusIn` re-wrapped.** Prettier changed the line length, not the signature.

---

## Resolution

1. Fixed.
   - `RouteUnfurlRefusal`: fixed in 9c904e67. It sits in `types/` with `DaemonRefusal`, and
     `shared/statuses.ts` and `unfurl/statuses.ts` both import it from there.
   - `ROUTES`: fixed in ed05e329, by the developer's decision. `ROUTES` is in `routes/routes.ts`,
     and `serving()` takes the list it checks. `serve.test.ts` and `checking.test.ts` use routes of
     their own instead of `healthRoute`, and the doors suite, which drives `ROUTES` through the
     app, is in `app.test.ts`. Nothing under `routes/shared/` imports a resource.
2. Fixed in 8f7e6588. The item now names a resource's `routes.ts`. A second grep of the docs for
   `routes/definitions`, `schemas/` and `errors/` (outside done plans, reviews and the exploration)
   finds nothing else.
3. Fixed in d2d81225, by the developer's decision. `manualMark` is in `routes/shared/manual-mark.ts`,
   typed from the shared `ManualPlace` schema, and batch no longer imports routing's handlers.

Decided in the session, beyond the numbered findings:

- The routing schemas several resources read (`ManualPlace`, `SuppliedArguments`, `Capability`)
  stay in `routes/shared/schemas/`. Accepted by the developer.
- `RefusedUpload` moved to `src/assets/`, beside the upload that throws it, in 5051709d.
- `routes/routes.test.ts` is split in 71da7f9b: captures, items, feed and actions take their
  suites, and addressing, `OPTIONS` and the JSON body cap go to `app.test.ts`.
- The one-line status wrappers (`tagStatus` and the rest) are gone in 092802fc: a handler calls
  `statusIn` with the map. Raised on #191 and decided by the developer; it lands here.
- The doc edits on the branch (AGENTS.md, the daemon's README, the purge plan) stay. The README
  now names `routes/routes.ts` and how a handler reads a status, in a02b816f.
