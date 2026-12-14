# Review: Frecency ordering (PR #139)

**Date**: 2026-12-05
**Status**: Partially addressed
**Scope**: `packages/adapters/store-sqlite/src/pool-store.ts`, `packages/core/src/pool/ranking.ts`,
`apps/daemon/src/routes/{tags,templates,destinations}.ts`, `apps/ui/src/lib/steady.ts` and its
callers, `apps/cli/src/commands/tags.ts`, `packages/capture/src/tags.ts`, `tests/seed`, the specs
**Plan**: `docs/plans/done/frecency-ordering.md`
**Spec**: `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell.md`, `docs/specs/cli.md`

---

## Overall

The SQL is correct and the pool side matches the plan and ADR 78. The serious defect is in the
shell. `steady` is reset from inside a `$derived`, so the reset only runs when something reads
that derived after the picker closes. In the filter panel nothing does, and the panel keeps the
order it first opened with for the rest of the session. Smaller defects: frecency ties ignore
case for templates and destinations but not for tags and places, the seeder pairs items with
destinations in an order that routing changes, and some docs were stale.

---

## Bugs

### 1. The filter panel never forgets the order it first opened with

`apps/ui/src/components/tags/FilterPanel.svelte` — `lines` called `keep.reset()` in its
`open === false` branch. `lines` is only read inside `{#if open}`, so once the panel closes
nothing evaluates it. When the panel opens again, the derived re-runs with `open` already true
and `hold`s against the first order.

```
open → hold(order A) → shut (lines unread, no reset) → pool re-ranks to B → open → hold(B) answers A
```

`TagSet` used the same pattern and only worked because an unrelated `$effect` (`void rows`) keeps
the chain read after the line closes.

Fix: reset in the handler that closes (`shut()`, `close()`), and keep the derived pure apart from
`hold`.

### 2. A frecency tie between tags or places is broken case-sensitively

`pool-store.ts` — templates and destinations break a tie `name COLLATE NOCASE`. Tags broke it
`tag.name ASC` and places `value`, which are binary. Two tags applied together, `B` and `a`,
came out `B, a`. This contradicts the ADR's "name order ignores case" and the order the same
tags take under `by=name`.

Fix: `COLLATE NOCASE` then the exact value, as the other lists do.

### 3. The seeder pairs items with destinations by a ranking its own routing changes

`tests/seed/src/seed.ts` `routeEach` read `GET /v1/destinations`, which is frecency now. After
one seeding the destinations come back most recently routed first, so a second seeding pairs
item 5 with the other destination. It skips the route, because the item already has one, and
reports `routed` with a destination the item was never sent to. The PR's change to the
full-stack test (sorting both sides) hid this.

Fix: read `?by=name`. The full-stack test asserts the exact order again, and that a second
seeding reports the same pairing.

### 4. Docs left saying "most used first", and a spec paragraph split in two

- `docs/specs/core.md` (tags in use) and the acceptance list in `http-v1.md` still said most used
  first.
- `tests/seed/README.md` said the seeder routes "in the order the pool holds them".
- `shell.md`: the new "An open offer keeps the order it opened with" paragraph was inserted in
  the middle of the tag-offer paragraph. That left "Typed into, the rule goes…" after a sentence
  about settings, where "the rule" refers to nothing.
- `cli.md` had no `Shipped:` entry, although the plan is Done and lists it.

---

## Design

### 5. `Choosing` re-sorts on every access

`apps/ui/src/components/process/choosing.svelte.ts` — the `destinations` and `templates` getters
called `hold` on every read. That is sound, because `hold` gives the same order for the same
input once the order is fixed. But each read sorts a fresh array, and `unusable` reads
`destinations` once per template through `#templateReason`. Fix: make both `$derived` fields.

### 6. Calling `hold` inside `$derived` is sound only with one rule

Mutating closure state from a derived is allowed in Svelte 5, because `state_unsafe_mutation`
covers `$state` only, and `hold` gives the same answer each time for the same input. Because
deriveds are lazy, any side effect that must happen *when something closes* cannot live in a
derived. After #1, `reset` is called only from event handlers. Pickers checked for a missing
reset:

- `Quick` and `BatchRoute` are mounted per open.
- `Choosing` is built per item, under `{#key item.id}`.
- Field-mode `TagSet`s live in sheets mounted per open.

None of them needs a reset.

---

## Minor

### 7. Missing tests

The plan names a test that abandoned reservations do not count for templates and destinations.
It was not written; only withdrawal was tested. Also untested:

- the `MAX(0, …)` clamp on a use stamped after `now`;
- the case of a frecency tie;
- the filter panel's reset;
- the Quick route holding its order.

### 8. Two meanings of "by name"

The pool sorts `by=name` with SQLite `NOCASE`, which folds ASCII case only and otherwise compares
bytes. The shell's `byName` and `notemap tags --by name` use `localeCompare` with
`sensitivity: "base"`, which also folds accents and orders punctuation by ICU. For non-ASCII
names, the settings lists and the CLI can disagree with `?by=name`.

### 9. A tie can be lost to float rounding

Two names with the same set of use times are summed in row order. If the rows come in a different
order for each name, the sums can differ in the last bit and the name never gets to break the
tie. Unlikely to happen in practice.

### 10. `apps/cli/README.md` still says "the tags the cache holds, most used first"

Not edited, since READMEs are hand-written. Suggested: `notemap tags [--by name]  # the tags the
cache holds, by frecency or by name`.

---

## Non-issues

- **Integer division** — `MAX(0, ? - at) * 1.0 / ?` is float before it divides. `added_at` and
  `at` are `INTEGER` milliseconds, and `now` is bound as milliseconds.
- **`MAX(0, …)` inside `SUM`** — two-argument `MAX` is SQLite's scalar max, not the aggregate.
- **Parameter order** — `TAG_USE` and `QUEUED` bind nothing, so the frecency queries bind
  `now, halfLife`. `/remembered` binds `field, destination, capability, field, now, halfLife,
  limit`, matching the order in the SQL text.
- **`COUNTS_AS_USE`** — the same rule `/remembered` had: standing, and delivered or without an
  abandoned delivery job. Shared now, and now tested for destinations and templates.
- **Correlated subqueries and cost** — the query plans use `routing_records_destination`,
  `routing_records_template` and `jobs_subject`. Measured over 20k items, 100k tag applications
  and 20k records:
  - tags by name 212 ms, by frecency 276 ms (most of that is the existing `QUEUED` count);
  - destinations 2 ms;
  - remembered places 10 ms.

  The decay adds about 30% to the tags read and nothing that matters elsewhere.
- **A created destination or template lands last in the client's cache** — near where an unused
  one would rank, until the next read.
- **The template form's default destination** is now the most used one rather than the oldest,
  which is the better default.
- **Raycast puts declared trigger tags after the ones in use** — the plan's decision, shared now
  through `offered`.

---

## Open questions

- **Revision-copied tags count twice** (the plan's unknown). A revision carries its tags, and if
  their `added_at` is kept, one application counts once per item in the line. Not fixed here; it
  needs deciding whether a use is per item or per application.
- **ADR 78's reasoning holds.** It argues well for the pool owning the order over a score on the
  wire. Its weak point is the one #1 shows: "the shell's to guard against" is now four pickers
  sharing a helper whose reset depends on component lifecycle. That works, but a picker that
  outlives its opening (a persistent field) would need an explicit reset, and nothing enforces
  one.
- **#8** — which collation "by name" means across the pool and its clients is the developer's
  call. SQLite has no locale collation built in, so agreeing means either an ASCII-fold sort in
  the clients or a registered collation in the store.

---

## Resolution

1. **Fixed.** `keep.reset()` moved into `shut()` (FilterPanel) and `close()` (TagSet), and both
   deriveds now only `hold`. Test: `tags.test.ts`, "keeps the order it opened with while open,
   and takes the pool's new one when opened again". It failed before the fix.
2. **Fixed.** `COLLATE NOCASE` then exact, for tags and places. Tests in `pool-store.test.ts`
   failed before the fix.
3. **Fixed.** The seeder reads `?by=name`. The full-stack test asserts `[down, up]` and that
   seeding again reports the same pairing, which failed before the fix.
4. **Fixed.** `core.md`, `http-v1.md`, `tests/seed/README.md` and the `shell.md` paragraph are
   updated, and `cli.md` has its `Shipped:` entry.
5. **Fixed.** `destinations` and `templates` are `$derived` fields.
6. **Fixed** by #1.
7. **Mostly fixed.** Added tests for abandoned reservations (destinations, templates), the clamp,
   the case-insensitive ties, the filter panel's reset, and Quick's held order. `BatchRoute` and
   `Choosing` still have no test of their own for the held order; they use the same helper the
   same way Quick does.
8. **Fixed** after the developer's call: name order ignores case and accents everywhere. The pool
   orders by `notemap_fold`, now registered on the reading connection too, and the shell and the
   command line by `collate` from `@notemap/text`, which applies the same fold.
9. **Won't fix.** Unlikely, and rounding the score would hide genuine near-ties.
10. **Fixed** with the developer's leave: the suggested line is in `apps/cli/README.md`.
11. **Fixed.** A revision's carried tag is left out of the frecency sum where the item it revises
    holds the same tag from the same moment. Test: "weighs a tag a revision carried over once, not
    twice".
