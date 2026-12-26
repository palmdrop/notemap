# Review: Routes in a folder each

**Date**: 2026-12-27
**Status**: Partially addressed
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
  so it doesn't belong to any one of them.
- **`refused-upload.ts` and `marks.test.ts` sit beside the four standard files.** Each has one
  reader (assets, routing). The plan records both moves.
- **`utils/body.ts` imports `routes/shared/envelope-issues.ts`.** `utils/` stays put by decision,
  and the envelope's issues have two readers.
- **No spec changes.** No spec names the daemon's source layout, and `/v1` is unchanged, as the
  identical `openapi.json` shows.
- **`statusIn` re-wrapped.** Prettier changed the line length, not the signature.

---

## Resolution

1. Still open in part: one half is fixed and the other is parked for the developer.
   - `RouteUnfurlRefusal`: fixed in fe37b6b3. It sits in `types/` with `DaemonRefusal`, and
     `shared/statuses.ts` and `unfurl/statuses.ts` both import it from there. Outside its tests,
     `shared/` reads no resource except for building `ROUTES`. `serve.test.ts` and
     `checking.test.ts` still use `healthRoute` as their fixture.
   - `ROUTES`: parked. The plan decided `ROUTES` lives in `routes/shared/`. Moving it up to
     `routes/`, and handing it to `serving()`, is the developer's call.
2. Fixed in 90d0bfcf. The item now names a resource's `routes.ts`. A second grep of the docs for
   `routes/definitions`, `schemas/` and `errors/` (outside done plans, reviews and the exploration)
   finds nothing else.
3. Left: this predates the PR. The plan has no rule for a helper two resources share, and moving
   one is its own change.
