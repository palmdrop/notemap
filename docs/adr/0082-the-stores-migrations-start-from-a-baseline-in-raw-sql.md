# 82. The store's migrations start from a baseline, in raw SQL

**Date**: 2026-12-12
**Status**: Accepted
**Deciders**: the developer, with the agent that audited the codebase

---

## Context and problem statement

`store-sqlite/src/migrations.ts` holds 37 migrations in 990 lines. Over time it has:

- rebuilt `jobs` seven times;
- rebuilt `actions`, `item_assets` and `routing_records` three times each;
- dropped and recreated four indexes;
- backfilled data: `words` twice, `processed_at` once, and capability respellings.

`migrations.test.ts` spends 910 lines testing upgrades from intermediate versions that no pool
holds any more.

To see the current schema, a reader has to replay the file in their head. After
[ADR 81](0081-a-live-pool-changes-only-by-migration.md), the history will only grow.

How is the schema kept readable without touching the live pool? And should it move to a schema
toolkit?

---

## Decision drivers

- The live pool is at version 37. Nothing may run against it that it has not already run.
- The schema is expected to change rarely from here.
- The store is about 1,500 lines of hand-written SQL, and it depends on things a query builder
  expresses poorly or not at all:
  - `STRICT` tables;
  - partial indexes;
  - `notemap_fold`, a function registered on the connection;
  - `json_tree`;
  - keyset pagination by row value;
  - correlated `EXISTS`.
- [ADR 5](0005-typescript-now-rust-later.md) expects a Rust port. Raw SQL moves to `rusqlite`
  unchanged.

---

## Considered options

1. **A baseline at 37, raw SQL.** Migrations 1–37 become one statement that builds the version 37
   schema, and the database is stamped 37.
2. **Reset to one migration and rebuild the pool from the mirror.** This is what the audit
   proposed.
3. **Move the schema to Drizzle,** and let drizzle-kit generate migrations from a TypeScript
   schema.
4. **Leave the history as it is.**

---

## Decision outcome

Chosen: **option 1**, because it leaves the live pool untouched and gives the schema a single
place where it can be read.

Each database is handled by the version it is at:

- **A new database** runs the baseline and is stamped 37.
- **A database at 37** runs nothing.
- **A database at 1–36** is refused, and told to upgrade through a release before the baseline
  first. No such pool is known to exist.
- **The next change** is migration 38, appended as before.

Before the old migrations are deleted, the baseline is proven to build exactly what they built:
`sqlite_master`, plus each table's `table_info`, `index_list` and `index_xinfo`. The comparison is
run twice: against a fresh database migrated through the old list, and against a copy of the live
pool.

The auth database keeps its two migrations. They are not a history worth squashing.

### Consequences

- **Good:** the baseline is the readable, current schema, and it says why each constraint is
  there.
- **Good:** about 1,500 lines of migrations and upgrade-path tests go.
- **Good:** the live pool is not touched by the change.
- **Bad:** an install older than the baseline cannot upgrade in one step. It has to stop at a
  release that still carries the old list.
- **Neutral:** the baseline is written once and, like any migration, never edited after it has
  run.

---

## Pros and cons of the options

### Option 1: baseline at 37

- **Good:** nothing runs against a live pool.
- **Good:** equivalence can be proven mechanically.
- **Bad:** a one-time check against a copy of the live pool is needed before merging.

### Option 2: reset and rebuild from the mirror

- **Good:** the simplest file.
- **Bad:** it destroys data, which ADR 81 rules out. A rebuild cannot restore what the mirror
  does not hold.

### Option 3: Drizzle

- **Good:**
  - typed queries;
  - a schema declared in TypeScript;
  - migrations generated from a diff;
  - an official `node:sqlite` driver.
- **Bad:** most of the store would be `` sql`…` `` escape hatches, so the dependency comes without
  most of the typing.
- **Bad:** support for `STRICT` tables is unclear.
- **Bad:** a generated SQLite rebuild of a table holding live data still has to be read line by
  line, so it saves little over writing the migration.
- **Bad:** it ties the store to TypeScript ahead of ADR 5's port.

### Option 4: leave it

- **Good:** costs nothing.
- **Bad:** the history only grows, and each agent that reads it pays for it again.

---

## More information

Plan: [schema-baseline](../plans/done/schema-baseline.md). This came out of the 2026-12-12 audit,
[audit-2026-12](../plans/done/audit-2026-12.md) Phase 9.

Revisit Drizzle, or any schema toolkit, if the schema starts to change often again. One migration
a month, kept up, would be the signal.
