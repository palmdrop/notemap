# Review: contracts beside their code

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/agent/responses-match-their-schemas...HEAD` on `agent/contracts-beside-their-code` (PR #192, stacked on #191), at `29867c6f`: `packages/core/src/pool/`, `packages/core/src/types/api/`, `packages/core/stryker.config.mjs`, `packages/client/src/`
**Plan**: `docs/plans/done/contracts-beside-their-code.md`

---

## Overall

The move does what the plan set out, and it holds. I ran my own export comparison with the
TypeScript compiler API over both sides: core's `.` and `./testing`, and the client's `.`,
`./testing`, `./indexeddb` and `./filesystem`. For each export it recorded the name and the
whole source text of its declarations, JSDoc included. Core has 280 exports on each side and the
client 163. Every declaration is identical except `createPool`'s body, which now calls the
per-part factories. I read each of those factories against the inline object it replaces, and
every delegate is the same call with the same arguments. The order defaults (`ordered`, the
feed's `by ?? "capture"`) moved to `views/index.ts` unchanged. `pnpm check` is green. The diff
touches no file outside `packages/core`, `packages/client` and the plan. No spec is listed, and
the plan's note on why is right: no spec names where a type is declared. No bugs. The two
findings are small.

---

## Bugs

None.

---

## Design

### 1. `createPool` now builds its parts two ways

`packages/core/src/pool/pool.ts:48` builds items, views, tags, sources, destinations, templates,
routing, assets and actions with a factory that sits next to each interface (`itemsApi(config,
ports)` and the rest). It still builds settings, work, mirror, storage and maintenance inline,
even though their interfaces now live in `settings.ts`, `work.ts` and the other single-file
modules. This follows the plan's rule: a folder's `index.ts` "declares the interface and
composes it", while a single-file API only declares its interface. The result is that "where is
`pool.work` wired" has a different answer from "where is `pool.routing` wired". A reader of
`work.ts` sees `WorkApi` but not the object that implements it. A `workApi(config, ports)` in
`work.ts`, and the same for the other four, would make `createPool` a flat list of factory
calls. This is for the developer to decide, not a defect.

---

## Minor

### 2. The Stryker comment's claims no longer fit what it excludes

`packages/core/stryker.config.mjs:4` says each excluded file is composition: "every slice hands
its arguments to the submodule that does the work". `!src/pool/*/index.ts` now also excludes
`views/index.ts`. That file holds `ordered` and the feed, queue, archived and actions defaults,
which are decisions and not delegates. The same was true of `pool.ts` before the move, so
coverage is no worse, but the PR rewrote the sentence and kept a claim the files contradict. The
comment also keeps "72 of them", a count that nothing backs (AGENTS.md: a count in a comment is
backed by a test or comes out), and it now spans seven files instead of one. Drop the number.
Either say that `views/index.ts` is excluded although it holds the order defaults, or stop
excluding it.

---

## Non-issues

- **`templates/apply.ts` imports `TemplateRouting` from `"."`.** This is a type-only cycle with
  its own folder's index. The plan puts `TemplateRouting` in `index.ts` and accepts type-only
  cycles.
- **`LeaseRefusal` stays in `types/api/refusal.ts`.** The plan does not name it. `types/api/ports.ts`
  uses it as well as `work.ts`, so it is part of the ports' contract and not one area's refusal.
- **`RebuildRefusal` is declared and used nowhere.** This was already true on the base branch,
  and the plan keeps it central on purpose. Whether it should exist at all is outside this PR.
- **`pool.ts` imports `capture` from `./items/capture` instead of through `./items`.** `capture`
  belongs to `Pool`, not to `ItemsApi`, so `items/index.ts` has no reason to export it.
- **Helper types like `Tagged`, `Tagging`, `BatchAction` and `BatchOutcome` are declared in
  `tags.ts` and `batch.ts`, not `items/index.ts`.** The index re-exports them. Declaring them
  next to the code that builds them fits the plan's rule better than gathering them in the index.
- **The client's `types.ts` imports every sub-API interface back from its folder.** `Client`
  names them all. This type-only dependency is what the plan expects once `Client` stays central.

---

## Resolution

1. **Fixed** in 58bd006e. `settings.ts`, `work.ts`, `mirror.ts`, `storage.ts` and `maintenance.ts`
   each end with a `<part>Api(...)` builder, and `createPool` only composes. The calls and their
   arguments are the ones `createPool` made. The functions only a builder calls are no longer
   exported, and no builder is exported from the package entry. The export comparison is empty.
2. **Fixed** in d75ea9c2. The exclusion names `pool.ts` and the five pure-delegate `index.ts` files.
   `views/index.ts` is mutated again: its order defaults are killed, and its delegates survive,
   because only the daemon and client suites call them. Each single-file builder sits between
   Stryker disable comments, so its mutants are ignored rather than scored, as they were in
   `createPool`. The comment no longer claims a count, and it says why `views/index.ts` is
   mutated.
