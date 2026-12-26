# The tests hold under load

**Date**: 2026-12-26
**Status**: Done
**Closed**: 2026-12-26

---

## Goal

> `pnpm check` and CI's `pnpm test` stop failing on a test that passes alone: no test in
> `src/cli/password.test.ts` takes more than 100ms, and the recursive run gives a test and a hook
> 20s.

Why: `apps/daemon/src/cli/password.test.ts` timed out at 5s on 6 of the last 8 failed CI runs,
main included. The command hashes at scrypt's production cost, two or three hashes a test, where
every other auth test uses `CHEAP_HASHING`. Locally, `packages/core/src/mirror/mirror.test.ts`'s
round trip timed out instead: 300ms alone, 2s in the parallel run on an idle machine, past 5s at
load 64.

---

## Tasks

- [x] `openAuth`, `withAuth` and `setPassword` take the hashing parameters; the password tests
      pass `CHEAP_HASHING` _(2026-12-26)_
- [x] The root `test` script runs the tests with `--testTimeout=20000 --hookTimeout=20000`;
      `test:quiet` is it with pnpm's reporter silent, which `check` runs; `AGENTS.md` and the open
      plans say so _(2026-12-26)_
- [-] Cap Vitest's workers per package _(dropped — 8 workers kept the wall time and took the
      mirror test from 1963ms to 1376ms, but does nothing for a second checkout testing beside
      it; `VITEST_MAX_WORKERS` takes only a count, which suits one machine)_
- [-] The lint step failing once with nothing printed _(dropped — not reproduced in 3 runs under
      test load; the two CI lint failures were real `check-docs` findings)_

---

## Notes

Verify: `pnpm --filter @notemap/daemon test src/cli/password.test.ts --reporter=verbose`, every
test under 100ms; `pnpm test:quiet` prints only its own command, and exits 1 on a failing test;
`pnpm check` exits 0.
