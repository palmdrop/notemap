# Review: The tests hold under load

**Date**: 2026-12-26
**Status**: Resolved
**Scope**: `git diff origin/main...HEAD` (PR #187): `package.json`, `AGENTS.md`,
`apps/daemon/src/cli/{open,password,password.test}.ts`, `apps/daemon/src/ports.ts`
**Plan**: `docs/plans/done/tests-hold-under-load.md`

---

## Overall

The change does what the plan's goal says. The password command's five tests now run in 52, 23,
38, 9 and 11ms, against about 2.6s before. The 20s timeout reaches every package in the recursive
run: `pnpm -r --no-sort --filter @notemap/core test --testTimeout=1` runs
`vitest run --passWithNoTests --testTimeout=1` and fails 93 tests. `pnpm check` exits 0. There
are no bugs. The findings are about where the new command is written down and how the change is
labelled. The plan lists no spec, and none describes the test scripts.

---

## Bugs

None.

---

## Design

None.

---

## Minor

### 1. Open plans still quote the command without the timeout

`docs/plans/cli-tui.md:85` (In progress), `docs/plans/connect-a-nextcloud-account.md:138` and
`docs/plans/purge.md:109` give their verify step as `pnpm -r --no-sort --silent test`, or
`pnpm -r --silent test`. An agent that follows the plan word for word gets Vitest's 5s default,
which is the failure this PR fixes. Update their verify lines, or have them say `pnpm check`.

### 2. The timeout is written twice in `package.json`, and twice more in `AGENTS.md`

`package.json:16-17`: `test` and `check` each carry `--testTimeout=20000`. `AGENTS.md:48` and
`:231` each quote the full command. If the value changes, all four places have to change together,
and nothing checks that they do. This is small, and `check` can't simply call `pnpm test`
because the nested `--silent` matters. It is still worth knowing that the four have to agree.

### 3. Reflowed paragraph leaves one 124-column line

`AGENTS.md:232`: the line starting "even the failures" is 124 columns long. The lines around it
wrap at about 95.

### 4. Commit and PR scopes

`b0c0b5bf` is `test:` with no scope, and `AGENTS.md` asks for one. The history already uses
`(repo)` for root-level changes. The PR title, `test(daemon): …`, becomes the squash commit, but
half the change is the root scripts and `AGENTS.md`. `test(daemon,repo)` would describe it.

### 5. `hookTimeout` stays at Vitest's 10s

The CPU contention that pushed a 300ms test past 5s slows hooks just as much. A slow
`beforeAll`/`beforeEach` under load-64 would fail next, on Vitest's 10s hook default. No hook
failure has been seen, so this is only a note, and it doesn't need doing now.

---

## Non-issues

- **Optional positional `hashing` on `setPassword` and `withAuth`.** The only production caller
  is `runCliCommand`'s `action(options)` in `cli/index.ts`, which passes `argv` alone, so the
  command hashes at scrypt's defaults. `Command`'s `(argv) => Promise<void>` type still accepts the
  wider signature.
- **Nothing asserts that the CLI hashes at production cost.** A test of that would pay for the
  production hash this change removes. `auth.test.ts` already covers scrypt's defaults through
  `hashing: null`, and `openAuth`/`withAuth` forward an absent `hashing` as absent.
- **`CHEAP_HASHING` passed to the empty-password test, which never hashes.** It matches the other
  tests in the file and costs nothing.
- **A single-package run keeps the 5s default.** That's intended: alone, these tests are fast,
  and the timeout is for the shared run.
- **`tests/full-stack` is untouched.** It has no `test` script, and its own config already sets
  30s.
- **A hanging test still fails**, after 20s instead of 5s.
- **The plan's two dropped tasks** say why they were dropped. Capping the workers wouldn't help a
  second checkout running beside it, and the silent lint failure didn't reproduce.

---

## Resolution

1. **Fixed.** `cli-tui.md`, `purge.md` and `connect-a-nextcloud-account.md` give the command with
   `--testTimeout=20000`. Done plans keep the command they were verified with.
2. **Fixed.** The timeouts are written once, in the root `test` script. `test:quiet` runs it with
   `pnpm_config_reporter=silent`, which silences the nested recursive run where an outer `-s`
   does not. `check`, `AGENTS.md` and the open plans name `test:quiet`.
3. **Fixed.** The paragraph wraps at about 95 columns again.
4. **Fixed.** The PR title is `test(daemon,repo)`, and the root-scripts commit is reworded to
   `test(repo)`.
5. **Fixed.** `pnpm test` passes `--hookTimeout=20000` as well.
