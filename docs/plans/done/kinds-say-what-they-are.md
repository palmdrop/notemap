# Kinds say what they are

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/row.md`
**Closed**: 2026-12-26

---

## Goal

The web shell names no destination kind. What a kind is called, what one delivery to it makes, and
how it is drawn all come from the kind. They are served on `/v1/destination-kinds` and cached by
the client, offline included, so a new kind needs no change in `apps/ui`.

Today the shell holds that knowledge keyed on kind names:

- `apps/ui/src/lib/destinations/looks.ts`: `kindIcon` and `KIND_NAMES`, read from 11 components.
- `apps/ui/src/lib/routing/presence.ts`: `UNITS`.

Core's `DestinationKind` carries only `name` and `settingsSchema`.

## Order

Starts once `responses-match-their-schemas` is on `main`; its check then covers the new fields. If
`contracts-beside-their-code` has landed, the client's `DestinationsApi` lives in
`packages/client/src/destinations/` rather than `types.ts`. Edit it wherever it is.

## Decisions

These are settled. Do not reopen them while implementing.

- **`DestinationKind` gains three required fields.**

  | Field | Meaning |
  | --- | --- |
  | `label` | What a person knows the kind by |
  | `unit` | What one delivery leaves there, singular, in lower case |
  | `form` | One of `folder`, `remote-folder`, `board`, `bookmarks`: a closed list held in core, which the shell maps to an icon |

  The values per kind:

  | Kind | `label` | `unit` | `form` |
  | --- | --- | --- | --- |
  | `filesystem` | markdown folder | file | `folder` |
  | `webdav` | webdav | file | `remote-folder` |
  | `arena` | are.na | block | `board` |
  | `karakeep` | karakeep | bookmark | `bookmarks` |

  The shell's map from form to icon reproduces today's icons: folder, cloud, grid and link.
- **An ADR records the `form` list.** It explains why the list is closed and non-visual, and that
  a new kind either fits one of the forms or adds one to core and the shell's map in the same
  change.
- **CONTEXT.md** gains `label`, `unit` and `form` as words under **Destination kind**, with
  _Avoid_ lines: display name and title for `label`; type and noun for `unit`; icon for `form`.
  Do not use "medium", which is `destination-folder`'s word for a folder kind's transport.
- **The client caches kinds**, in the same way pool settings were added (#75):
  - `ClientStore` gains `readDestinationKinds` and `writeDestinationKinds`, where absent means
    "not yet read".
  - The IndexedDB store bumps `VERSION` from 4 to 5, or to the next free number if `main` has
    moved, and `make("destinationKinds")`. The upgrade only adds a store, so nothing a browser
    holds changes.
  - The filesystem store gains the collection `destination-kinds`, and the memory store follows.
  - The kinds are hydrated and persisted with the rest of the cache, dropped with it when the
    pool's identity changes (ADR 23), and refreshed wherever destinations are refreshed.
  - The operator does nothing at upgrade.
- **Account kinds take the destination kind's label.** Every account kind is registered under its
  destination kind's name (`ACCOUNT_SCHEMAS` in `apps/daemon/src/ports.ts`, checked 2026-12-26).
  `Accounts.svelte` looks the label up in the cached kinds, and `/v1/account-kinds` does not
  change.
- **The path line's forecast is out of scope.** It runs `@notemap/output-markdown/naming`, a
  subpath published for the shell: one function run in two places, not two copies.
- **Fallback** where a kind is not cached yet, or is not one the cache knows: the label is the
  kind's name, the unit is "thing", and the icon is the generic `file`.

---

## Tasks

### Phase 1 — kinds declare it, `/v1` serves it

- [x] 2026-12-26 Create branch `agent/kinds-say-what-they-are`.
- [x] 2026-12-26 Write the ADR and the CONTEXT.md entries described under Decisions.
- [x] 2026-12-26 `DestinationKind` in `packages/core/src/types/domain/destination.ts` gains `label`, `unit`
      and `form`, all required. `form`'s list is a type in core.
- [x] 2026-12-26 The four adapters declare the values in the table. `destination-fs` and
      `destination-webdav` declare theirs separately rather than through `destination-folder`.
- [x] 2026-12-26 The daemon's destination-kind schema serves the fields. Regenerate `openapi.json` and
      `generated.d.ts`.
- [x] 2026-12-26 A route test that `/v1/destination-kinds` serves each kind's fields.
- [x] 2026-12-26 `git commit`.

**Verify**: `pnpm check` is green. On a branch staged with `agent stage`,
`/v1/destination-kinds` shows the fields.

### Phase 2 — the client caches them

Depends on phase 1.

- [x] 2026-12-26 Add the store methods to `ClientStore` and to all three adapters, and cover them in
      `store-contract.test.ts`.
- [x] 2026-12-26 Bump the IndexedDB version, with an upgrade test: a database at the old version, holding
      items, an outbox and destinations, opens at the new one with everything kept and an empty
      `destinationKinds` store.
- [x] 2026-12-26 Client state holds the kinds, hydrated, persisted, dropped on an identity change and
      refreshed with destinations. `client.destinations.kinds()` answers from the cache, and
      reads through when the cache is empty.
- [x] 2026-12-26 Tests: kinds survive a restart offline, and an identity change drops them. Revert the
      persisting and watch the restart test fail, then restore it.
- [x] 2026-12-26 `git commit`.

**Verify**: `pnpm check` is green, and `pnpm test:stack` is green.

### Phase 3 — the shell reads them

Depends on phase 2.

- [x] 2026-12-26 `looks.ts` and `presence.ts` read `label`, `unit` and `form` from the cached kind that the
      destination names, with the fallback under Decisions. `KIND_NAMES`, `UNITS` and the
      `kindIcon` switch go, and a map from form to icon replaces them.
- [x] 2026-12-26 `presence.ts`: "N of M blocks" pluralises `unit`. For folder kinds the question stays "The
      file X is still there", which reads the pointer as it does today.
- [x] 2026-12-26 `Accounts.svelte` takes the account group's label from the cached kinds.
- [x] 2026-12-26 UI tests that a made-up kind draws its own label, unit and form, and that a missing kind
      draws the fallback. Revert `looks.ts` and watch them fail, then restore it.
- [x] 2026-12-26 Check that `grep -rniE "\b(arena|karakeep|webdav|filesystem)\b" apps/ui/src` matches only
      tests and fixtures.
- [x] 2026-12-26 `git commit`.

**Verify**: `pnpm check` and `pnpm test:stack` are green. On a staged branch, the settings page,
the quick sheet, the process view and the withdraw question read as they do on `main`. With the
daemon stopped, the quick sheet still draws each destination's icon.

### Phase 4 — specs

- [x] 2026-12-26 `docs/specs/core.md`: what a destination kind declares.
- [x] 2026-12-26 `docs/specs/http-v1.md`: the fields on `/v1/destination-kinds`.
- [x] 2026-12-26 `docs/specs/client.md`: the client caches the kinds.
- [x] 2026-12-26 `docs/specs/shell/settings.md` and `docs/specs/shell/routing.md`: names, icons and the
      withdraw question come from the kind. The withdraw question is specified in
      `docs/specs/shell/row.md`, which is updated with them.
- [x] 2026-12-26 `git commit`.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

What is stored changes in one way: the client's store gains a store, added by its own upgrade, and
nothing it already holds changes. `/v1` changes, and every client is updated in the same change.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
