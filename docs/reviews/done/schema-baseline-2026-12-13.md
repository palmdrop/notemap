# Review: the store's migrations start from a baseline

**Date**: 2026-12-13
**Status**: Resolved
**Scope**: PR #152, `e79f4dc4..34f8af95` — `plumbing/sqlite` `migrate()`, `store-sqlite`'s
`BASELINE`, `schema-v37.txt`, the tests, the lockfile, the docs, and the Phase 3 procedure in the
PR body
**Plan**: `docs/plans/done/schema-baseline.md`
**Spec**: `docs/specs/core.md`

---

## Overall

The code does what ADR 82 says, and nothing in it can touch the live pool. A database at 37 takes
exactly the path it took on `main`: no statement from `migrate()`, and the same open-time pragmas
and `INSERT OR IGNORE` into `pool_identity` as before. I checked the equivalence independently and
it holds three ways. I rebuilt the old 37 from `e79f4dc4`, and its description is byte-identical
to `schema-v37.txt`. The developer's live description, with the `rows` lines stripped, is
byte-identical to the fixture. A token-level comparison of every `sqlite_schema` statement, which
keeps string literals intact, finds the baseline and the old 37 equal.

The one blocking finding is in the Phase 3 procedure, not the code. Step 1 opens the live
databases with a read-write `sqlite3` connection. If the live daemon happens not to be running,
that connection checkpoints the WAL into the live `notemap.db` and deletes `-wal` and `-shm`. I
reproduced this. It loses no data, but it is a write to the live volume, and the PR says there is
none. After that come two smaller gaps. The store-open test cannot tell whether a data statement
ran. The `v0.20.x` in the refusal message becomes wrong if this ships as a patch release.

`pnpm check` is green. `pnpm test:stack` passes, 98 tests.

---

## Bugs

### 1. Phase 3 step 1 can write to the live pool

PR body, step 1. The live volume is mounted read-write, and `sqlite3` opens both databases
read-write:

```sh
docker run --rm --user 1000:1000 -v notemap_state:/live ... notemap-sqlite sh -ec '
  sqlite3 /live/state/notemap.db ".backup /scratch/state/notemap.db"
```

With the live daemon up, `sqlite3` is not the last connection, so it only touches `-shm`, as any
reader does. With the daemon down (stopped for a backup, crash-looping, or mid-restart), the
outcome changes:

```
daemon down, WAL holds frames → sqlite3 opens rw → .backup → close as last connection
  → checkpoint into notemap.db, delete -wal and -shm → live pool file rewritten
```

I reproduced it with `sqlite3` 3.54 on a database left with a hot WAL. Read-write: the
`notemap.db` hash changed and `-wal` and `-shm` were deleted. `sqlite3 -readonly`: the hash was
unchanged, both files were still there, and the backup still held every row. Nothing is lost,
since it is the checkpoint the daemon would run itself. Still, the PR states "Nothing below writes
to the live volume", and the bar for this procedure is that no step can.

A second, smaller way to write to the host: `-v notemap_state:/live` creates an empty volume of
that name if none exists, instead of failing.

Fix: use `sqlite3 -readonly` for both `.backup` lines, and run `docker volume inspect notemap_state
>/dev/null` first so that a wrong name fails. Then correct the sentence in the PR body to say what
is still touched: `-shm`, which every reader of a WAL database uses.

---

## Design

### 2. The store-open test does not show that no statement ran

`store-sqlite/src/baseline.test.ts`, "runs nothing against one already at 37". It compares the
schema description, which reads no rows, and one item's `payload.content`. It would still pass if
opening at 37 ran any of these again:

- `UPDATE items SET words = …`;
- the `processed_at` backfill;
- the capability respellings;
- the `INSERT INTO jobs` of mirror writes.

Every data statement the old list held is invisible to it. A re-run baseline or a missing baseline
is caught (by "already exists" and the newer-version refusal), but those are not the risk the PR
is about.

The file's bytes are a usable witness. After a first open, which mints the identity, I opened a
WAL pool with the store's pragmas, migrated it and ran the `INSERT OR IGNORE` three times, and the
`.db` hashed identically each time with no `-wal` left behind. So: open once through the store,
close, hash the file, open and close again, and assert the hash. Comparing `SELECT *` from every
table also works, if the hash turns out to be brittle.

### 3. `upgradeThrough: "v0.20.x"` is wrong if the baseline ships as v0.20.1

`store-sqlite/src/migrations.ts:30`, `docs/running.md:221`, and `core.md`'s `Shipped:` entry.
`git tag` shows `v0.20.0` as the only 0.20 release, carrying exactly 37 migrations (v0.19.0 carries
36), so the claim is true today. But `scripts/release.ts` takes the bump by hand, and everything
merged since v0.20.0 is `fix`, `chore`, `docs` or `refactor`, so `pnpm release patch` is a natural
choice. That would make v0.20.1 the baseline release. A pool at 36 would then be told to upgrade
through "v0.20.x", and v0.20.1 refuses it with the same message. Either name `v0.20.0` exactly, or
decide now that this ships as v0.21.0 and write that into the plan. `running.md`'s "the releases
after it" has the same ambiguity.

### 4. The fixture can only be regenerated from git history

`schema-v37.txt` is the old 37 as described by today's `describe()`, and the old 37 no longer
exist in the tree. Any change to `describe()`'s output, such as a new pragma field, breaks the
equivalence test. The only regeneration left in the tree is from `BASELINE` itself, which turns the
test into a tautology. Nothing says not to do that. Add one line next to the fixture, in the store
README section that already describes it, naming `e79f4dc4` as the only valid source for
regenerating it.

### 5. `apps/daemon/README.md` still says pools are disposable

`apps/daemon/README.md:190–195`, "Pools created now are disposable": "no migrations are owed", and
"`/v1` and the schema may both change without a migration path". This contradicts ADR 81 directly.
It is the kind of standing permission ADR 81 was written to remove, and this PR fixed the same
sentence in the store README. It predates the PR (#150 missed it), but it belongs to this change.

---

## Minor

### 6. A negative `user_version` with a baseline is taken as the baseline's version

`plumbing/sqlite/src/migrate.ts:28–51`. With `applied = -1` and a baseline, no guard fires, and
`from = max(-1, 37)` runs nothing, so the pool opens as if it were at 37. Without a baseline (the
auth path), `from = max(-1, 0)` runs every migration. On `main`, `migrations[-1]` was `undefined`,
so the statement failed and the open was refused, by accident. Nothing writes a negative
`user_version`, so only a hand edit reaches this. Still, the auth path is not quite byte-for-byte
unchanged, and refusing `applied < 0` would restore the old outcome for both.

### 7. The daemon-doctor paragraph rests on a case ADR 81 forbids

`.claude/skills/daemon-doctor/SKILL.md:88`. The rewrite is conditional ("a schema change that lands
without a migration"), so it is not false. But "startup proves nothing" is now justified by
something that is a bug rather than routine. Name what can actually cause it now: a migration
edited after it ran, or a schema altered by hand. Then lead with path drift, which is still
ordinary.

### 8. The test imports the root `scripts/` across a package boundary

`store-sqlite/src/baseline.test.ts:10`, `../../../../scripts/describe-schema`. This is allowed by
the letter of AGENTS.md, since no alias covers the crossing. Typecheck, lint, knip and vitest all
pass, and the Docker build is unaffected: `scripts/` is not dockerignored, and tests are not
bundled. It is latent for Stryker: a sandbox copies the package directory, so the four `..`s would
resolve outside it. That breaks the day `store-sqlite` opts into mutation testing. It is also a
dependency `package.json` does not declare.

### 9. `describe()`'s normalisation is blind inside string literals

`scripts/describe-schema.ts`, `normalised()`. `--` inside a literal strips the rest of its line,
and whitespace inside a literal is collapsed or removed around `(),;`. Nothing in the v37 schema is
affected: no literal holds `--`, `/*` or a run of whitespace, and my token-level comparison agrees
with the fixture. It matters for a future `CHECK (x IN ('a  b'))`. Quoted and unquoted identifiers
are not conflated, so `"jobs"` and `jobs` do differ in the output, which is correct.

### 10. Phase 3: smaller fixes to the procedure

- Guard `SCRATCH` (`: "${SCRATCH:?}"`) at the top of each block. A new shell between steps
  otherwise yields `-v :/scratch` or `/config.toml`. Both fail, but noisily.
- After step 3, check that the startup line names `/var/lib/notemap/state/notemap.db`. If the
  live config's `pool` points outside `/var/lib/notemap`, the scratch daemon builds a fresh pool
  elsewhere, and step 4's diff is trivially empty. Only step 5's feed comparison would catch it.
- Before step 3, probe egress from the internal network:
  `docker run --rm --network notemap-scratch alpine wget -T3 -qO- https://<webdav host>` must
  fail. The daemon starts delivering as it starts, so a check afterwards is too late. An
  `--internal` network can still reach the host's bridge address on some Docker versions, which
  matters only for a destination addressed by the host gateway.
- The `sed` matches only an unindented `origin = …`. Show `grep -n origin "$SCRATCH/config.toml"`
  so the developer sees it took.
- Step 5's "kind *folder*" is `filesystem` in data and "markdown folder" in the UI.
- The PR says `pnpm install` wanted to dedupe `picomatch` and `tinyexec`. Reproduced, it is
  `pnpm add` that wants those two plus `@jridgewell/sourcemap-codec` 1.5.5 → 1.6.0.
  `pnpm install --lockfile-only` on the PR head changes nothing.

---

## Non-issues

- **`migrate()` at 37**: `applied = floor = known = 37`. Neither guard fires, nothing is applied,
  and `slice(0)` of `[]` is empty. `main` looped from 37 to 37 and ran nothing either.
- **The other cases**:
  - At 0: `main` ran 37 transactions; the PR runs one, stamped 37.
  - At 1–36: `main` migrated forward; the PR refuses and writes nothing (`migrate.test.ts` checks
    both tables and version).
  - Newer than the build: refused on both, with `known` counting the baseline.
  - At 37 with a different schema: neither version checks the schema, so both run nothing. That is
    unchanged, and Phase 1 established that the live pool is not in this case.
- **Auth path**: with no baseline, the guards, the error text, the statement string and the
  version stamps are identical to `main` for every `user_version ≥ 0`.
- **The fixture is the old 37's output**: I rebuilt it from `e79f4dc4`'s `migrations.ts` and
  `migrate.ts`, both in memory and as a WAL file, with `foreign_keys = ON` as the store opens it.
  `diff` against `schema-v37.txt` is empty.
- **Live versus fixture**: `notemap-live.schema.txt` with its `rows` lines removed is
  byte-identical to the fixture. `"actions"`, `"item_assets"`, `"jobs"` and `"routing_records"`
  are quoted there, and a fresh pool built from `BASELINE` has the same four quoted.
- **What `describe()` covers**:
  - `STRICT` and `WITHOUT ROWID` (`pragma_table_list`);
  - defaults (`dflt_value`, unnormalised);
  - collations (`index_xinfo.coll`, and column collations in the SQL text);
  - partial indexes and foreign keys;
  - triggers, views and `sqlite_sequence`, which are rows of `sqlite_schema`.

  The header settings it omits are equal on both builds: page size, `auto_vacuum`, encoding,
  `application_id`. None of the 37 migrations set them.
- **Nothing seeded is lost**: both builds hold zero rows in every table. On both, `pool_identity`
  is minted by the store as it opens, and `pool_meta` is written at runtime. Every `INSERT` and
  `UPDATE` in the old list read existing rows. `words` and `processed_at` keep their defaults (`''`
  and `0`), and their backfills only ever touched rows the live pool already carries.
- **The deleted tests**: every current-schema assertion in `migrations.test.ts` has a counterpart:
  - coalescing (`jobs.test.ts`, through `ON CONFLICT` on the partial unique index, which has to
    exist for the statement to prepare);
  - the in-use refusal (`schema.test.ts:210`);
  - one source identity (`schema.test.ts:281`, `pool-store.test.ts:514`);
  - settings (`pool-settings.test.ts`);
  - mirror subjects that are no item (moved to `jobs.test.ts`);
  - words from attachment names (`tests/integration/src/words.test.ts:119`);
  - `processed_at` (`pool-store.test.ts:2555`).

  The rest started from intermediate versions.
- **The `migrate()` tests**: they assert the mechanism. Tables present and `user_version` are
  checked for every case, including a refusal leaving both untouched.
- **The lockfile**: `pnpm install --frozen-lockfile` passes on pnpm 11.20.0. A scratch clone at
  `e79f4dc4` running `pnpm add -D vitest --filter @notemap/sqlite` writes exactly the PR's importer
  entry. The PR changes nothing else in the lockfile.
- **Network isolation in step 3**: the daemon is only on an `--internal` network, and the `socat`
  door forwards inward only, published on the host's loopback.
- **uid 1000**: `node` in `node:26-alpine` is uid 1000, and the live files are its own, so
  `--user 1000:1000` creates nothing root-owned on the live volume.

---

## Resolution

Addressed on the branch, 2026-12-13:

1. **Bug 1.** In the PR body's Phase 3, step 1 now mounts the volume `:ro`, which it alone does,
   and runs `docker volume inspect notemap_state` first. It reads both databases with `sqlite3
   -readonly`. Where the daemon is down and left no `-wal`, it reads them `immutable`, because a
   read-only WAL database cannot be opened on a read-only mount otherwise. The sentence about the
   live volume now says what is true: nothing writes to it. I rehearsed this twice on a stand-in
   `notemap_state`. Every file on it hashed the same before and after step 1, with its daemon up,
   stopped cleanly, and killed with a hot WAL (hashes are in the PR body).
2. **Design 2.** "runs nothing against one already at 37" builds the pool in WAL, with its
   identity minted, and with an item whose words are unfolded. It then hashes the file and any WAL
   beside it before and after an open through the store. It fails with `UPDATE items SET words =
   …`, or with the mirror-job `INSERT`, run on open.
3. **Design 3.** The refusal names `v0.20.0` (`BASELINE.upgradeThrough`), as do `running.md` and
   `core.md`'s `Shipped:` entry. `running.md` says "from the release that first carries the
   store's baseline" in place of "the releases after it".
4. **Design 4.** The store README says the fixture was generated from `e79f4dc4`'s migrations.
   That commit is its only valid source, and it is never to be regenerated from `BASELINE`.
5. **Design 5.** `apps/daemon/README.md`'s "Pools created now are disposable" is now "A pool is not
   disposable", in ADR 81's terms. The mirror section no longer mentions a drop-and-rebuild
   migration path.
6. **Minor 6.** `migrate()` refuses a negative `user_version`, with or without a baseline, before
   anything runs. Two tests, which fail without the guard.
7. **Minor 7.** The daemon-doctor paragraph leads with path drift. For the mismatch, it names a
   migration edited after it ran, or a schema altered by hand. It no longer names a change landed
   without a migration.
8. **Minor 8.** Left as is. The audit plan has an open item: the import breaks the day
   `store-sqlite` opts into Stryker.
9. **Minor 9.** `normalised()` scans the statement and leaves `'…'` and `"…"` intact. Comments and
   whitespace go only outside them. `scripts/describe-schema.test.ts` has three tests. The two
   literal tests fail with the old normaliser, and the other pins layout and comments still
   comparing equal. The fixture's bytes are unchanged. A fresh build through `e79f4dc4`'s 37,
   described by the new `describe()`, is byte-identical to it.
10. **Minor 10.** Every block of the procedure starts with `: "${SCRATCH:?…}"`. Step 3 shows
    `grep -nE '^(origin|pool|auth) *='` from the scratch config. It probes egress from the internal
    network before the daemon starts, checked to reach out from the default network. It checks that
    the startup line names `/var/lib/notemap/state/notemap.db`. Step 5 names the kind as
    `filesystem` ("markdown folder" in the app). The lockfile note names `pnpm add -D vitest
    --filter @notemap/sqlite`, and `picomatch`, `tinyexec` and `@jridgewell/sourcemap-codec`.
