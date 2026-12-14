# The store's migrations start from a baseline

**Date**: 2026-12-12
**Status**: Done
**Spec**: `docs/specs/core.md`
**Closed**: 2026-12-13

---

## Goal

> Migrations 1–37 of the pool store are replaced by one baseline that builds the identical version
> 37 schema. The developer's live pool upgrades to the release carrying it without running a single
> statement, and every item, action and asset it held is there afterwards.

Decided in [ADR 81](../../adr/0081-a-live-pool-changes-only-by-migration.md) (stored data changes only
by migration) and [ADR 82](../../adr/0082-the-stores-migrations-start-from-a-baseline-in-raw-sql.md)
(a baseline at 37, raw SQL, no Drizzle). This plan replaces Phase 9 of
[the audit](../audit-2026-12.md).

---

## Tasks

### Phase 0: branch and docs

- [x] Create branch `agent/schema-baseline` _(2026-12-12)_
- [x] ADR 81, ADR 82, ADR 9's status line, AGENTS.md, and `running.md`'s upgrade and rollback
      text _(2026-12-12)_
- [x] Commit _(2026-12-12)_

### Phase 1: prove what the live pool holds

Depends on Phase 0. Nothing here changes code. The live pool's contents never leave the
developer's machine: only its shape is shared, and no agent opens the database.

- [x] `scripts/describe-schema.ts`: given a database, prints every table, index, trigger and view,
      each table's columns (`table_xinfo`), indexes (`index_list`, `index_xinfo`), foreign keys and
      `STRICT` flag, and `user_version`. Comments and whitespace inside a statement are normalised
      away, and anything order-dependent is sorted. It reads no row; `--counts` adds row counts and
      nothing else. Self-contained, needing only Node 22.13 or later, and it opens the file
      read-only _(2026-12-12)_
- [x] **The developer** takes a consistent copy of the live pool with SQLite's online backup,
      which is safe while the daemon runs:
      `sqlite3 /var/lib/notemap/state/notemap.db ".backup /tmp/notemap-copy.db"`. Then the developer
      runs `node describe-schema.ts /tmp/notemap-copy.db --counts` on it, and shares only that
      output.
- [x] Its `user_version` must be 37, the length of `MIGRATIONS` on `main`. If it is lower, the
      homelab is on an older release: upgrade it first, then take the copy again.
- [x] Compare it, counts aside, with the script's output for a fresh database migrated through
      today's 37 migrations. The two must be identical. Any difference means the live pool is not
      the schema the code describes: stop and take it to the developer before anything else.

Result, 2026-12-13: the live pool is at `user_version` 37, and its description, counts aside, is
identical to a fresh pool's migrated through the 37 on `main` (`diff` exits 0). The baseline is
written against that schema.

### Phase 2: the baseline

Depends on Phase 1 showing no difference.

- [x] Write the baseline as one migration: every table, index, trigger and view of the version 37
      schema in dependency order. It keeps the existing comments that say why a constraint is
      there, and drops the ones that only narrate history. _(2026-12-13)_
- [x] `plumbing/sqlite` `migrate()` learns a baseline: _(2026-12-13)_
  - a database at 0 runs the baseline and is stamped with the baseline's version;
  - one at the baseline's version or later runs only what follows it;
  - one between 1 and the baseline's version is refused, with an error saying to upgrade through
    the last release before the baseline first;
  - one newer than this build is refused, as it is today.

  The auth database passes no baseline and behaves exactly as before.
- [x] Tests for `migrate()`: each of the four cases above, and that the auth store is unaffected.
      _(2026-12-13)_
- [x] The equivalence test, run before the old list is deleted: the baseline's description equals
      the description of a database built through the old 37. Then run the same comparison against
      the copy from Phase 1. Record both results in the PR. _(2026-12-13: the old 37's description
      is committed as `store-sqlite/src/testing/schema-v37.txt`, and the baseline describes
      identically. Against the copy it holds through Phase 1's result, and Phase 3 diffs it
      again.)_
- [x] Delete migrations 1–37 and the upgrade-path tests in `migrations.test.ts` that start from an
      intermediate version. Keep every test of the current schema's behaviour (`schema.test.ts`
      and others). _(2026-12-13)_
- [x] The equivalence test reuses `describe()` from `scripts/describe-schema.ts` _(2026-12-13)_
- [x] Every new test must fail with its change reverted _(2026-12-13)_
- [x] Verify: `pnpm check` and `pnpm test:stack` _(2026-12-13)_
- [x] Commit _(2026-12-13)_

### Phase 3: upgrade the live pool

Depends on Phase 2.

- [-] Upgrade a copy of the live pool on a scratch volume with no route out, and compare its
      description and counts before and after _(dropped 2026-12-13 by the developer: what it would
      prove was already proven. The live schema matched the old 37 in Phase 1, the baseline is
      tested to describe identically to them, and a pool at 37 is tested to run nothing on open,
      by the file's hash. What was left, whether the new daemon starts on real data, a backup and
      a rollback cover. Nothing migrates, so the previous image still opens the pool.)_
- [x] **The developer** backed up the whole volume with the daemon stopped, then started an image
      built from this branch on the live pool. It opened the pool with no refusal and no errors in
      the logs. Tagging, routing, the queue and the feed all worked as before _(2026-12-13)_
- [x] Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve
      _(2026-12-13, #152)_

---

## Unknowns

- **Does the live pool match the code's schema?** It should, but a hand fix or an interrupted
  upgrade would make them differ. Phase 1 finds out before anything is written. If they differ,
  the difference is understood and fixed by a forward migration first, never by editing the
  baseline to match.
- **Which release does the homelab run?** If it is older than the release that brought migration
  37, the developer upgrades it first. The baseline release must not be the one that carries a pool
  across migrations.
- **Is `sqlite3` in the container image?** If not, the backup runs from the host against the volume
  path, or through a throwaway container that mounts the volume.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The live pool's copy stays on the developer's machine. Only the script's output is shared, and no
test depends on it.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
