# The tags in use read from an index

**Date**: 2026-12-22
**Status**: Done
**Closed**: 2026-12-22

---

## Goal

> `tagsInUse`, by frecency and by name, reads what it needs of each tag and each tagged item
> from an index rather than from a row, and a query-plan test fails if it stops.

From [audit-2026-12](../audit-2026-12.md), Phase 7. Profiled 2026-12-22 on a synthetic pool (about
3 tags per item, 800-byte texts): at 20k items frecency took 108 ms and by-name 57 ms, against
1.4 ms for grouping `item_tags` alone. The join pays for it: each tag row seeks `items` through
its primary key and then reads the whole row, payload included, for `processed` (and, for
frecency, `revision_of`). The cost grows faster than the pool once the table outgrows the page
cache. With a covering index `items (id, processed, revision_of)` forced, the join fell from 59 ms
to 14 ms. The planner does not pick that index without being told: it prefers the unique key.

The client asks for the tags after every drain that sent a tag or untag, at start, and on opening
the filter panel, so the cost is paid often, and the pool only grows.

`sourcesInUse` is dropped from the audit item: only Settings › Server asks for it, and it took
17 ms at 20k items.

---

## Tasks

- [x] _(2026-12-22)_ Create branch `agent/tag-use-covering-index`
- [x] _(2026-12-22)_ Migration 39: `CREATE INDEX` on `items (id, processed, revision_of)`. An index only: nothing
      stored changes shape, and no operator action is needed at upgrade. _(It also widens
      `item_tags_name` to `(name, item_id, added_at)`: frecency reads `added_at`, so it was reading
      every tag row too)_
- [x] _(2026-12-22)_ `TAG_USE` in `store-sqlite/src/pool-store.ts` joins `items` `INDEXED BY` the new index, so
      both rankings read it. `INDEXED BY` rather than `ANALYZE`: it pins this one query and leaves
      every other plan where it is. Unknown: whether SQLite keeps the index covering for the
      frecency subquery's `item.revision_of`. Fallback: check the plan, and widen the index if a
      column is missing. _(It stays covering. The two rankings' SQL moved to module level, exported
      for the plan test; the package's barrel now names what it exports)_
- [x] _(2026-12-22)_ Tests in `schema.test.ts`: both rankings' plans read `items` through a covering index;
      `baseline.test.ts`: a pool at 38 migrates to 39, its items intact
- [x] _(2026-12-22)_ Re-measure at 20k items and record the numbers here _(frecency 108 → 21 ms,
      by name 57 → 15 ms; at 5k, 16 → 7 ms and 11 → 4 ms before the tag index was widened)_
- [x] _(2026-12-22)_ `pnpm check`; commit
- [x] _(2026-12-22)_ audit-2026-12's Phase 7 line ticked, linking this plan; Status Done; moved to `done/`

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The plan test must fail with `INDEXED BY` removed.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
