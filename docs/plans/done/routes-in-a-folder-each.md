# Routes in a folder each

**Date**: 2026-12-26
**Status**: Done
**Closed**: 2026-12-26

---

## Goal

Everything one `/v1` resource needs lives in `apps/daemon/src/routes/<resource>/`: its route
definitions, its handlers, its schemas and its refusal statuses. Only what more than one resource
reads stays shared, in `routes/shared/`. Nothing a client can observe changes, and the committed
`openapi.json` comes out byte for byte the same.

Today one resource is spread across four folders:

- `routes/<resource>.ts`: the handlers.
- `routes/definitions/<resource>.ts`: the routes.
- `schemas/<resource>.ts`: the zod schemas.
- `errors/refusals.ts`: the status table, 538 lines covering every resource.

## Order

Starts once `responses-match-their-schemas` and `kinds-say-what-they-are` are on `main`. Both edit
the files this plan moves.

## Decisions

These are settled. Do not reopen them while implementing.

- **Every resource folder has the same four files**: `routes.ts`, `handlers.ts`, `schemas.ts` and
  `statuses.ts`, with tests beside them. A file with nothing in it is left out rather than kept
  empty. The resources are the current file names: accounts, actions, archive, assets, batch,
  captures, counts, destinations, edit, feed, health, items, queue, routing, session, settings,
  sources, storage, tags, templates, tokens and unfurl.
- **`routes/shared/`** holds what several resources read:
  - `schemas/`: the item schema (read by 9 resources), envelope (captures, edit), timestamp
    (tokens, counts), error and json.
  - `statuses.ts`: every table that feeds `DAEMON_STATUS`, that is the daemon's own refusals
    (body, parameter, the filters, key, unsupported parameter, upload, subject, items read,
    batch, candidates request, given, address, auth). It also holds `daemonStatus`, `errorBody`
    and `codesFor`. These stay together because `daemonStatus` needs every one of them, even
    those a single resource reads.
  - `security.ts` (today `routes/definitions/security.ts`), `responses.ts` (today
    `routes/definitions/shared.ts`: `errorResponse` and the shared query schemas), `serve.ts`,
    `given.ts`, and the `ROUTES` list (today `routes/definitions/index.ts`), kept in its order,
    which is the order of the OpenAPI document.
- **A status table for a core refusal moves to its resource.** Where two resources read one, the
  resource whose core API it maps keeps it and its sibling imports it from there: `ROUTING_STATUS`
  stays with routing, and `TEMPLATE_RESOLVE_STATUS` with templates.
- **A schema read by one resource moves to that resource.** The token, template, tags, settings,
  session, routing and destination schemas each have a single reader (checked 2026-12-26).
- **`app.ts` keeps its explicit list of `serve(…)` calls.** Resources do not register themselves.
- **`utils/` and `middleware/` stay where they are.** They serve the whole daemon, not one route.
- **Imports stay relative.** The daemon names no aliases (ADR 25).
- **AGENTS.md**, worded as agreed, replaces the two lines that open "Keep files small and grouped
  by concern, in folders — routes, middleware, schemas, errors," (lines 188–189 on 2026-12-26)
  with: "Keep files small and grouped by concern, in folders. Group first by what a caller asks
  for (a resource, a surface, a part of the pool) and split by layer only inside it:
  `routes/tags/{routes,handlers,schemas,statuses}.ts`. What several groups share sits in a
  `shared/` folder beside them. A flat directory of everything is not a structure, and neither is
  one folder per layer." The rule line at line 31 stays.
- **No doc names a moved path.** On 2026-12-26 no spec, standard or ADR named a path under
  `routes/`, `schemas/` or `errors/`, and `scripts/check-docs.ts` checks only `docs/` links and
  the package map. Re-check with
  `grep -rn "apps/daemon/src/\(routes\|schemas\|errors\)" docs AGENTS.md` before starting.

---

## Tasks

### Phase 1 — shared first, then one resource per commit

- [x] 2026-12-26 Create branch `agent/routes-in-a-folder-each`.
- [x] 2026-12-26 Create `routes/shared/` as decided, and move its contents there with `git mv` where a file
      moves whole. `git commit`. `sending.ts` and `checking.ts`, with its test, went there too.
      `ManualPlace` and `SuppliedArguments` left the routing schemas for
      `shared/schemas/manual-place.ts` and `shared/schemas/supplied-arguments.ts`: batch, tags and
      the envelope read them as well as routing.
- [x] 2026-12-26 For each resource, starting with `tags`, then `items`, and leaving `routing` and
      `destinations` for last:
  - Move its handler file, definition file, schema file and its core-refusal status tables into
    `routes/<resource>/`.
  - Rewrite the imports.
  - Run `pnpm --filter @notemap/daemon typecheck` and `pnpm --filter @notemap/daemon test`, and
    check that `openapi.json` is unchanged (see Verify).
  - `git commit`.
  - `marks.test.ts` went to `routes/routing/`. `Capability` went from the routing schemas to the
    destinations', its one reader. `routes.test.ts`, which drives several resources, stays in
    `routes/`.
- [x] 2026-12-26 Delete `routes/definitions/`, `schemas/` and `errors/refusals.ts` once they are empty.
      `errors/envelope-issues.ts` and `errors/refused-upload.ts` move to the resource that reads
      them, or to `routes/shared/` if more than one does. `git commit`. The envelope's issues went
      to `routes/shared/` (captures and `utils/body.ts`), the refused upload to `routes/assets/`.

**Verify**, after every commit:

- `pnpm --filter @notemap/daemon openapi`, then `git diff --exit-code apps/daemon/openapi.json`.
  The document is identical.
- `pnpm check` is green at the end. `knip` catches an export left behind.
- `pnpm test:stack` is green at the end.

### Phase 2 — AGENTS.md

Depends on phase 1.

- [x] 2026-12-26 Replace lines 188–189 with the wording under Decisions. "Tests live beside what they
      test." stays at the paragraph's end. The map's `daemon/src/routes/definitions/` became
      `daemon/src/routes/<resource>/`. `apps/daemon/README.md` and `docs/plans/purge.md` named
      moved paths too, and name the new ones.
- [x] 2026-12-26 `git commit`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

This is a move with no behaviour change, so no new test is expected. Three checks hold it: the
existing suite, the byte-identical `openapi.json`, and `test:stack`.

---

## Notes

There is no spec to update. No spec names the daemon's source layout, and `/v1` does not change.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
