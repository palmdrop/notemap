# Contracts beside their code

**Date**: 2026-12-26
**Status**: Done
**Closed**: 2026-12-26

---

## Goal

Each part of the pool's API in core, and of the `Client` in `@notemap/client`, declares its
interface and its refusals where it is implemented. Core's `pool/` is grouped by part rather than
flat. What `@notemap/core` and `@notemap/client` export, by name and by type, is unchanged.

Today:

- **Core.** `types/api/pool.ts` (582 lines) declares 14 sub-APIs, and `types/api/refusal.ts` (362
  lines) holds every area's refusals. `pool/` is flat, and `ItemsApi` alone is implemented across
  `capture.ts`, `edit.ts`, `tags.ts`, `archive.ts` and `batch.ts`.
- **Client.** `src/types.ts` (710 lines) declares every sub-API, each of which already has a
  folder of its own.

## Order

This touches no daemon file, so it may run beside `responses-match-their-schemas`. It lands before
`kinds-say-what-they-are`, which then edits the client's `DestinationsApi` where this plan put it.

## Decisions

These are settled. Do not reopen them while implementing.

- **The rule.** An API built by one file declares its interface in that file. An API built by
  several files gets a folder, whose `index.ts` declares the interface and composes it.
- **Core's new layout**, under `packages/core/src/pool/`:

  | Place | Holds |
  | --- | --- |
  | `items/` | `capture`, `edit`, `lines`, `payload`, `tags`, `archive`, `batch`, and `ItemsApi` with the types only they use (`Tagged`, `Tagging`, `BatchAction`, `BatchOutcome`) |
  | `views/` | `filter`, `ViewsApi`, `TagsApi`, `SourcesApi`, `ActionsApi` (the log, which reads from the store as the others do), and the order defaults that `createPool` applies today (`ordered`) |
  | `assets/` | `assets`, `pictures`, `AssetsApi` |
  | `destinations/`, `templates/`, `routing/` | as now, each gaining its API's interface in `index.ts` (`DestinationsApi`, `TemplatesApi` with `TemplateRouting`, `RoutingApi`) |
  | `settings.ts`, `work.ts`, `maintenance.ts`, `storage.ts`, `mirror.ts` | each declaring its own API |
  | `actions`, `mirror`, `ranking`, `observe` | stay at the `pool/` root as helpers that every part uses |
  | `Pool` | moves beside `createPool` in `pool/pool.ts`, so `types/api/pool.ts` goes |

- **Refusals.** A refusal union moves with the one area that uses it. `TagRefusal` and
  `ArchiveRefusal`, used by items and batch, both go to `items/`. `RoutingRefusal`, used by batch
  and routing, goes to `routing/`, and batch imports it. `SubjectRefusal` and `RebuildRefusal`,
  which no part of `pool/` uses, stay in `types/api/refusal.ts`. Who uses what was checked on
  2026-12-26; re-check each union with `grep -rlw` before moving it.
- **What stays central in core**: `types/domain/`, the nouns every part reads; `types/api/ports.ts`,
  the adapters' contract; `types/api/config.ts`; and what is left of `types/api/refusal.ts`.
  `#types/*` keeps naming them. `#pool/*` keeps working, and its import paths follow the moves.
- **Type-only cycles are accepted.** `types/api/pool.ts` already imports from `#pool/templates`
  today, and nothing lints against cycles.
- **Client.** Each sub-API interface in `src/types.ts` moves to the folder that implements it:
  `templates/`, `destinations/`, `settings/`, `tags/`, `counts/`, `sources/`, `storage/`,
  `actions/`, `routing/`, `tokens/` and `accounts/`. `Client`, `ClientConfig` and the types shared
  across parts (`Order`, `Key`, `ReadFailure`, `ListState`, `ItemState`, `CaptureInput`) stay in
  `types.ts`.
- **Exports are held by a comparison.** A throwaway script uses the TypeScript compiler API to list
  every export of a package's entry points, each with its type printed in full. It is run before
  and after, the two outputs are diffed, and the script lives outside the repo.

---

## Tasks

### Phase 1 — core

- [x] Create branch `agent/contracts-beside-their-code`. _(2026-12-26)_
- [x] Record core's exports (`.`), as decided, to a file outside the repo. _(2026-12-26)_
- [x] Move one part per commit: `items/`, `views/`, `assets/`, then the interfaces of
      `destinations/`, `templates/` and `routing/`, then the single-file APIs, then `Pool`. Each
      commit carries its refusals with it. Keep `index.ts`'s re-exports, so consumers do not
      change. After each, run `pnpm --filter @notemap/core typecheck`,
      `pnpm --filter @notemap/core test` and `pnpm typecheck`, then `git commit`. _(2026-12-26)_
- [x] Delete `types/api/pool.ts` once it is empty. _(2026-12-26)_
- [x] Compare core's exports with the record. Nothing is gained or lost. _(2026-12-26)_

**Verify**: `pnpm check` is green. The export comparison is empty. `git diff main --stat` shows no
file outside `packages/core`.

### Phase 2 — client

Independent of phase 1.

- [x] Record the exports of `@notemap/client`'s entry points: `.`, `./testing`, `./indexeddb` and
      `./filesystem`. _(2026-12-26)_
- [x] Move one sub-API per commit, as decided. Run `pnpm --filter @notemap/client typecheck` and
      then `pnpm typecheck` after each, then `git commit`. _(2026-12-26)_
- [x] Compare the exports with the record. _(2026-12-26)_

**Verify**: `pnpm check` is green, including `apps/ui`'s `svelte-check`, the CLI and Raycast. The
export comparison is empty. No file outside `packages/client` changed.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

This is a move with no behaviour change, so no new test is expected. Three checks hold it: the
export comparison, the full typecheck across every consumer, and the existing suites, whose tests
move with the files they test.

---

## Notes

There is no spec to update. No spec names where a type is declared, and neither the API nor
anything stored changes. AGENTS.md's map names `packages/core` by `index.ts` and
`packages/client` by `client.ts`, and both stay.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
