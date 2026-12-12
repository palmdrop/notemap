# The store's migrations start from a baseline

**Date**: 2026-12-12
**Status**: Todo
**Spec**: `docs/specs/core.md`
**Closed**:

---

## Goal

> Migrations 1–37 of the pool store are replaced by one baseline that builds the identical version
> 37 schema. The developer's live pool upgrades to the release carrying it without running a single
> statement, and every item, action and asset it held is there afterwards.

Decided in [ADR 81](../adr/0081-a-live-pool-changes-only-by-migration.md) (stored data changes only
by migration) and [ADR 82](../adr/0082-the-stores-migrations-start-from-a-baseline-in-raw-sql.md)
(a baseline at 37, raw SQL, no Drizzle). This plan replaces Phase 9 of
[the audit](audit-2026-12.md).

---

## Tasks

### Phase 0: branch and docs

- [x] Create branch `agent/schema-baseline` _(2026-12-12)_
- [x] ADR 81, ADR 82, ADR 9's status line, AGENTS.md, and `running.md`'s upgrade and rollback
      text _(2026-12-12)_
- [ ] Commit

### Phase 1: prove what the live pool holds

Depends on Phase 0. Nothing here changes code.

- [ ] **The developer** takes a copy of the live pool with SQLite's online backup, so it is
      consistent while the daemon runs:
      `sqlite3 /var/lib/notemap/state/notemap.db ".backup /tmp/notemap-copy.db"`
      (inside the container, or against the volume's host path). The copy stays on the
      developer's machine and is never committed.
- [ ] Read its `PRAGMA user_version`. It must be 37, the length of `MIGRATIONS` on `main`. If it
      is lower, the homelab is on an older release: upgrade it first, then take the copy again.
- [ ] A schema-description script (kept in the PR, under `packages/adapters/store-sqlite/src/testing/`
      or `scripts/`) that prints, for any database file:
  - `sqlite_master` (type, name, tbl_name, normalised sql);
  - each table's `table_info`, `index_list` and `index_xinfo`;
  - `user_version`.
- [ ] Run it on a fresh database migrated through today's 37 migrations, and on the copy. The two
      must be identical. Any difference means the live pool is not the schema the code describes.
      If so, stop and take it to the developer before anything else.

### Phase 2: the baseline

Depends on Phase 1 showing no difference.

- [ ] Write the baseline as one migration: every table, index, trigger and view of the version 37
      schema in dependency order. It keeps the existing comments that say why a constraint is
      there, and drops the ones that only narrate history.
- [ ] `plumbing/sqlite` `migrate()` learns a baseline:
  - a database at 0 runs the baseline and is stamped with the baseline's version;
  - one at the baseline's version or later runs only what follows it;
  - one between 1 and the baseline's version is refused, with an error saying to upgrade through
    the last release before the baseline first;
  - one newer than this build is refused, as it is today.

  The auth database passes no baseline and behaves exactly as before.
- [ ] Tests for `migrate()`: each of the four cases above, and that the auth store is unaffected.
- [ ] The equivalence test, run before the old list is deleted: the baseline's description equals
      the description of a database built through the old 37. Then run the same comparison against
      the copy from Phase 1. Record both results in the PR.
- [ ] Delete migrations 1–37 and the upgrade-path tests in `migrations.test.ts` that start from an
      intermediate version. Keep every test of the current schema's behaviour (`schema.test.ts`
      and others).
- [ ] Every new test must fail with its change reverted
- [ ] Verify: `pnpm check` and `pnpm test:stack`
- [ ] Commit

### Phase 3: upgrade a copy of the live pool

Depends on Phase 2.

- [ ] Start the branch's daemon against a second copy of the live pool, plus a copy of its
      `auth.db`, `assets/` and `pool-mirror/`. Use `agent stage` if it can be pointed at a given
      volume, or run the daemon by hand on a scratch directory. Check:
  - `user_version` is still 37;
  - the description script's output is unchanged;
  - item, action, asset and routing-record counts match the copy before the start;
  - the feed and the queue read the same first pages as the live daemon;
  - a capture, a tag and a delivery to a filesystem destination all work.
- [ ] Record the counts, before and after, in the PR
- [ ] Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve

---

## Unknowns

- **Does the live pool match the code's schema?** It should, but a hand fix or an interrupted
  upgrade would make them differ. Phase 1 finds out before anything is written. If they differ,
  the difference is understood and fixed by a forward migration first, never by editing the
  baseline to match.
- **Which release does the homelab run?** If it is older than the release that brought migration
  37, the developer upgrades it first. The baseline release must not be the one that carries a pool
  across migrations.
- **Can `agent stage` take a given volume?** If not, Phase 3 runs the daemon by hand. The checks
  are the same.
- **Is `sqlite3` in the container image?** If not, the backup runs from the host against the volume
  path, or through a throwaway container that mounts the volume.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The live pool's copy is used for checks and never committed. No test depends on it.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
