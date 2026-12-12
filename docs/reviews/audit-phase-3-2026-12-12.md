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
`## Resolution` twice (lines 144 and 146). On the current corpus, `review-open-but-fully-resolved`
never fires.

The other rule, `review-resolved-without-resolution` (`:128`), only checks that the heading exists.
A Resolution that is nothing but the template's comment passes (`job-subject-union-2026-08-14.md`,
`shell-minor-changes-2026-09-15.md`). Those two give their resolution in the Status line, so they
are fine today. A review that does neither would also pass.

```
Open review, prose Resolution "(1)…(3)–(8)" → resolvedNumbers = {} → not every finding answered → no problem
```

Fix: parse lists and ranges (`1, 2`, `12–14`, `(3)–(8)`) wherever they appear at the start of a
line or inside parentheses. Treat a Resolution with no prose once comments are stripped as absent.
Flip path-picking-and-enter to Resolved, or baseline it.

---

## Design

### 2. The lockfile changes existing entries, and the commit says it does not

`pnpm-lock.yaml`: commit `b01af7d5` says "Lockfile changed only for knip (pnpm add -Dw knip)". The
PR body says the same. Beyond knip and its tree (oxc-parser, oxc-resolver and their bindings,
`@emnapi/*`, `@napi-rs/wasm-runtime`, globster, formatly, smol-toml, unbash, `yaml@2.9.1`,
`picomatch@4.0.7`, `tinyexec@1.4.0` and others, all traced to `knip@6.55.0`), 30 lines of existing
entries changed:

- In 24 importers, every workspace except `apps/ui`, `vitest` moved from the
  `vite@8.2.1(…)(yaml@2.9.0)` peer variant to `(yaml@2.9.1)`. The root's
  `@stryker-mutator/vitest-runner` followed it, and new `vite`, `vitest` and `@vitest/mocker`
  snapshots exist for that variant.
- In `apps/ui`, `svelte-check@4.7.6` and its `fdir@6.5.0` moved from `picomatch@4.0.5` to
  `picomatch@4.0.7`.

Why: `yaml` is an optional peer of vite, and `picomatch` an optional peer of fdir. pnpm links an
optional peer to whatever is already in the graph, and knip brought newer copies of both. Only peer
suffixes moved. No package's resolved version changed, and nothing was upgraded.

`apps/ui` keeps its vite and vitest on `yaml@2.9.0`, so the lockfile now carries two snapshots of
each. And the lockfile is not what the command in the commit message produces. Running
`pnpm add -Dw knip@^6.55.0` with pnpm 11.20.0 on `origin/main`'s manifests and lockfile, in a clean
copy, moves `apps/ui` to `yaml@2.9.1` as well, giving one vite and one vitest. The PR's lockfile
keeps three snapshots that the clean run does not have.

Consistency holds. On the PR's manifests and lockfile, pnpm 11.20.0 runs
`pnpm install --frozen-lockfile` to exit 0, and a plain `pnpm install` leaves the lockfile
byte-identical. Neither CI nor the next developer's install will rewrite it.

Fix: say in the commit what moved and why. Better: redo the add from `origin/main`'s lockfile in
its own commit, so the lockfile is what the stated command produces and the duplicate vite and vitest
go away.

### 3. A stale baseline entry does not fail

`scripts/check-docs.ts:257`: a baseline entry only hides a matching problem. Once someone fixes a
baselined review or plan, its entry stays and nothing fails, so the list can stay at 16 forever and
keep hiding the file if it regresses. All 16 entries match a live problem today.

Fix: fail on a baseline entry that matches no problem, so the list can only shrink.

### 4. `pnpm check` is not what CI runs

`package.json`: `check` is typecheck, lint and test. CI's verify job also runs `pnpm knip`
(`verify.yml`). AGENTS.md tells an agent to run `pnpm check` and resolve every issue before calling
itself done. An agent that leaves an unused export goes green locally and red in CI. That export is
the commonest mistake knip catches.

Fix: add `pnpm knip` to `check`, or say in AGENTS.md that CI also runs it.

### 5. knip unexported types that exported signatures still use

knip's default treats a type as unused when only its own file refers to it, so `--fix` dropped
`export` from types that sit inside exported ones:

- `DaemonConfig`, in `LoadedConfig.config` (`apps/daemon/src/config/load.ts:276`). `MirrorConfig`,
  `AssetsConfig`, `SweepConfig` and `DeliveryConfig` sit inside it.
- `AccountKind`, `AccountInput` and `AccountResult`, in the `Accounts` methods
  (`apps/daemon/src/accounts/types.ts`).
- `Root`, in `StorageReport`. `Unfurl`, in `UnfurlResult`.
- `Fetched`, `Conditional`, `Looked` and `Body`, in the dav client's methods
  (`packages/adapters/destination-webdav/src/dav.ts`).

It compiles. But code that needs to name one of these, such as a test that builds a `DaemonConfig`,
now has to write `LoadedConfig["config"]` or put the export back. And the next `knip --fix` takes it
away again. No package entry file was touched: knip does not report entry exports, so the public API
of every package, including what the Raycast extension uses, is unchanged.

Fix: set `"ignoreExportsUsedInFile": { "type": true, "interface": true }` in `knip.json`, and
restore the exports it would have kept.

### 6. The import rule does not match the convention it enforces

`eslint.config.js:38`: `DEEP` bans every `../../` in core, client, relay, cli and ui source. AGENTS.md
says, twice (lines 24–26 and 119–120), that "a crossing no alias covers stays relative". So does ADR
0025's closing line ("relative otherwise"). The commit subject says "where an alias covers the
crossing". The rule goes past that and also falls short of it:

- It bans what the convention allows. In client, `src/outbox/kinds/x.ts` cannot reach
  `../../errors` or `../../client`, which no alias covers (`batch.test.ts` does exactly that, and is
  exempt only because it is a test).
- It misses what the convention forbids. `packages/client/src/capture/attachments.ts:2` imports
  `../state/state`, which `#state/*` covers. The violation is older than this PR, and the rule does
  not see it. A bare `../..` or `../../` (an index import) also passes the pattern.

A path pattern cannot tell a covered crossing from an uncovered one, so a proxy is a reasonable
choice. The docs should say it is one.

Fix: in the alias paragraph, say that in these packages `../../` is out even where no alias covers
the crossing (add the alias, or restructure). Drop "a crossing no alias covers stays relative" for
these packages, or narrow it. Convert `attachments.ts:2` in the same change.

### 7. check-docs has no tests

`scripts/check-docs.ts` exports `checkReview`, `checkPlan`, `checkAdrNumbers` and `checkLinks`
for tests that do not exist. The PR says scripts/ has no test runner. Node's built-in `node:test`
needs no dependency, and #1 is exactly the kind of parser gap a table of real review variants would
have caught. The project rule is to add tests with a feature.

Fix: add `scripts/check-docs.test.ts` on `node:test`, with fixtures taken from the real variants
(grouped, ranged, prose, comment-only Resolution). Run it from `lint` or `check`.

---

## Minor

### 8. Observable tests lost their exemption from the subject rule

`eslint.config.js:154`: on main, the `packages/client/src/observable/*.ts` block came last, so
`observable.test.ts` could import `Subject`. The new `packages/client/**/*.test.ts` block comes after
it and adds `SUBJECTS` back. Checked with a scratch edit: `Subject` in `observable.test.ts` is now an
error. No test imports one today, so nothing breaks. It is a tightening the commit does not mention.
Add a `packages/client/src/observable/*.test.ts` block with `FRAMEWORKS` only after it, or keep it
and say so.

### 9. "Otherwise cut the word" does not fit two of the cases

`AGENTS.md:21`: for _only_, _always_ and _never_, cutting the word works. For a count or a named
caller, cutting a word still leaves the claim ("X calls this"). "Names a caller" also goes beyond the
plan's wording, and a type rarely enforces it. Say "cut the claim", or drop "names a caller".

### 10. `@raycast/utils` is hidden, not removed

`knip.json`: `ignoreDependencies: ["react", "@raycast/utils"]`. `react` is needed for the JSX
runtime, so ignoring it is right. `@raycast/utils` is a real unused dependency, ignored to avoid a
lockfile change. That is fine for this PR, but the ignore will outlive the reason. Record it in
`docs/todo.md`, or remove the dependency in its own lockfile commit.

---

## Non-issues

- **`routedHere`, `releasing`, `writeMark` unexported, not deleted.** The plan called them dead,
  but each is called inside its own file (`firing.ts:145`, `into-draft.ts:30`, `scroll-mark.ts:28`).
  Dropping `export` was the correct fix.
- **Package entry files are untouched.** knip does not report what an entry exports, so the
  `index.ts` of every package and the Raycast extension's imports are intact. Every workspace,
  Raycast included, has a `typecheck` script that `pnpm -r typecheck` runs, and the UI's runs
  svelte-check, so a Svelte component that imported a newly unexported symbol would fail. Nothing in
  the repo imports dynamically from a string.
- **knip entries.** `a-process-that-captures.ts` is spawned by path from `exits.test.ts`. The
  Raycast commands, Stryker configs and Vitest setup files come from knip's raycast, stryker and
  vitest plugins. `swagger-ui-dist` is vendored by a build script. `.claude/worktrees/` is
  gitignored, so knip run from the main checkout does not scan worktrees.
- **`#pool/*` in core.** It resolves in the daemon's esbuild bundle (`pnpm build`: no `#pool`
  specifier left in `dist/main.js`), in Vite and svelte-check for the UI, in vitest for the
  adapters that consume `@notemap/core/testing`, and across the full stack. The two imports in
  `types/api/pool.ts` are type-only. relay also has a `#pool/*`, which is fine: each package resolves
  its own.
- **Tests exempt from `DEEP`.** Tests reach fixtures outside `src/` and make crossings no alias
  covers. The core and client test blocks put `CORE_WORLD`, `FRAMEWORKS` and `SUBJECTS` back, and
  scratch edits confirm it: `node:fs` in a core test and `svelte` or `Subject` in a client test still
  fail.
- **Layering rules after the refactor.** Scratch edits to `core/src/pool/lines.ts`,
  `client/src/state/state.ts`, `client/src/observable/observable.ts` and `ui/src/lib/view.ts` raised
  the expected errors (`node:fs`, `svelte`, `Subject` outside observable/, `../../`), and
  `destination-fs`, which has no `imports` field, is left alone. All edits were reverted.
- **check-docs checks every doc link in the specs and CONTEXT.md**, which is wider than the plan's
  "`Shipped:` links". That is a superset of what was asked, and it passes today.
- **check-docs runs in CI.** `verify.yml` runs `pnpm lint`, which now ends with
  `node scripts/check-docs.ts`. Prettier now runs twice in CI (in lint and in format:check), which
  was already true before this PR.
- **max-lines.** It was added and reverted in its own commit (`261dda68`). No trace is left in
  `eslint.config.js` or AGENTS.md, and the "keep files small" rule stays prose.

---

## Resolution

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
