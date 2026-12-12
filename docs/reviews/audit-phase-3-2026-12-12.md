# Review: Audit phase 3, checks for the rules agents keep breaking

**Date**: 2026-12-12
**Status**: Resolved
**Scope**: PR #149, `agent/audit-2026-12-phase-3` against `origin/main`: `package.json`, `pnpm-lock.yaml`, `eslint.config.js`, `knip.json`, `.github/workflows/verify.yml`, `scripts/check-docs.ts`, `packages/core/package.json`, `AGENTS.md`, and the files knip touched
**Plan**: `docs/plans/audit-2026-12.md` (Phase 3; on `agent/audit-2026-12`, PR #148)

---

## Overall

The phase does what the plan asks: `pnpm check`, an import rule, knip in CI, a docs check in lint,
and three AGENTS.md rules. The max-lines rule was added and then dropped, and nothing of it is left in
`eslint.config.js` or AGENTS.md. Everything passes: `pnpm check`, `pnpm knip`,
`node scripts/check-docs.ts`, `pnpm build` and `pnpm test:stack` (23 files, 98 tests) all exit 0.
The core and client layering rules still hold under the new flat-config blocks.

The lockfile is the finding the developer's rule is about. Its content is acceptable: no resolved
version of an existing package moved. But the commit and the PR both say it "changed only for knip",
which is not true (#2). The docs check also misses the one live case its review rule exists for
(#1), and its baseline cannot go stale (#3).

---

## Bugs

### 1. check-docs misses an Open review whose Resolution covers every finding

`scripts/check-docs.ts:112`: `resolvedNumbers` only reads a line that starts with a single
number, as in `1.`, `**1.**` or `- 1.`. The real reviews also write grouped entries
(`**1, 2.**`, `**12–14.**` in `cli-tui-2026-12-04.md`) and prose entries
(`(1) … (3)–(8) are fixed`). `docs/reviews/path-picking-and-enter-2026-10-16.md` is **Status**:
Open, and its Resolution answers findings 1–8. The check passes it. The file also has
`## Resolution

1. **Fixed.** `resolvedNumbers` reads grouped (`**1, 2.**`), ranged (`**12–14.**`, en dash and hyphen) and prose (`(3)–(8)`) entries, and every `## Resolution` heading is read. A Resolution holding only a comment counts as absent. Tests cover each form. `path-picking-and-enter` fired and is now Resolved. `job-subject-union` and `shell-minor-changes` newly fired, since they give their resolution in the Status line; both are baselined.
2. **Fixed.** `pnpm-lock.yaml` restored from `origin/main` and `pnpm add -Dw "knip@^6.55.0"` run once, in its own commit. `pnpm install --frozen-lockfile` passes. The commit lists what moved: peer suffixes only, one vite and vitest snapshot for every importer.
3. **Fixed.** A baseline entry that no longer matches a problem fails as `baseline-stale`.
4. **Fixed.** `pnpm check` runs `pnpm knip` and `pnpm test:scripts`.
5. **Fixed.** `ignoreExportsUsedInFile` for types and interfaces in `knip.json`; `export` restored on the 25 type declarations the first pass stripped.
6. **Fixed.** `DEEP` is gone. A local rule, `eslint-rules/aliased-crossing.js`, flags a relative import into a folder an alias covers, from outside it, at any depth, in the packages with an `imports` field and in the UI's `$components` and `$testing`. Crossings no alias covers stay relative, so AGENTS.md and ADR 0025 are unchanged apart from the sentence about what lint checks. 72 imports converted: 37 in client source, 34 in client tests, 1 in core. The rule has tests.
7. **Fixed.** `scripts/check-docs.test.ts` on `node:test`, run by `pnpm test:scripts` from `pnpm check` and CI.
8. **Fixed.** The core and client layering blocks are back as on `main`, so observable tests may import `Subject` again.
9. **Fixed.** The rule reads: a comment that claims a count, a caller, or _only_, _always_ or _never_ is backed by a test or a type, or the claim comes out of the comment.
10. **Won't fix here.** Left as it is; the developer decides it separately.
