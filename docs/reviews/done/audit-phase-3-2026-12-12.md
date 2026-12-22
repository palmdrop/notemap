# Review: Audit phase 3, checks for the rules agents keep breaking

**Date**: 2026-12-12
**Status**: Resolved
**Scope**: PR #149, `agent/audit-2026-12-phase-3` against `origin/main`: `package.json`, `pnpm-lock.yaml`, `eslint.config.js`, `knip.json`, `.github/workflows/verify.yml`, `scripts/check-docs.ts`, `packages/core/package.json`, `AGENTS.md`, and the files knip touched
**Plan**: `docs/plans/done/audit-2026-12.md` (Phase 3; on `agent/audit-2026-12`, PR #148)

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
(`(1) … (3)–(8) are fixed`). `docs/reviews/done/path-picking-and-enter-2026-10-16.md` is **Status**:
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
10. **Fixed.** The developer decided to remove it: `@raycast/utils` and its knip ignore went in `f0e651ea`.

---

## Second pass (2026-12-12)

**Scope**: the commits after `e9c09856`, up to `92e44ae2`: `eslint-rules/aliased-crossing.js` and
its tests, the 72 converted imports, the redone knip lockfile (`d523741d`), the `@raycast/utils`
removal (`f0e651ea`), the `scripts/check-docs.ts` changes and their tests, the Resolutions written
into ten reviews (`66e401f0`), and the five plan corrections (`576d4168`).

`pnpm check` and `pnpm test:stack` (23 files, 98 tests) both exit 0.

The lockfile is clean, and the 72 conversions resolve to the same modules they did before. The
Resolutions hold up when checked against the code. The problems are in the two checks
themselves. The new ESLint config crashes when ESLint is not run from the repo root (#11). The
template's new `**Kind**: design` line exempts every review written from it (#12).

**Bugs**

### 11. eslint.config.js reads package.json relative to the working directory

`eslint.config.js:10`: `aliasedFolders` calls ``readFileSync(`${pkg}/package.json`)`` and
`resolve(pkg, …)` with a repo-relative `pkg`, so both resolve against `process.cwd()`. Run ESLint
from anywhere but the repo root and the config fails to load:

```
$ cd packages/client && ../../node_modules/.bin/eslint src/capture/attachments.ts
Error: ENOENT: no such file or directory, open 'apps/cli/package.json'
```

ESLint 10 finds the root config from a subdirectory. The editor integration also does this when
its working directory is a package. On `main` the config reads no files and works from
anywhere. Now every lint fails, not just the new rule. `pnpm lint` runs from the root, so CI and
`pnpm check` never see it.

Fix: resolve against the config file, e.g. `resolve(import.meta.dirname, pkg)` for both the read
and the folders.

### 12. The template's `**Kind**: design` line exempts every new review

`docs/reviews/_template.md:5` is a live line, `**Kind**: design <!-- optional: … -->`, not a
comment. `checkReview` (`scripts/check-docs.ts:84`) skips any review where
`/^\*\*Kind\*\*:[ \t]*design\b/m` matches the raw text. A review written from the template that
keeps the line is exempt from both Resolution rules. Probed: the template with Status Resolved and
no Resolution returns no problem.

The exemption also trusts the header. The template's comment says a design review has "no
numbered findings", but nothing checks that, so a review with `### 1.` findings can add the line
and skip both rules. The match runs on the raw text, not on `prose()`, so the line also counts
when it is inside a fence or a comment (probed).

Fix: don't rely on the header. Skip only a review whose `findingNumbers` is empty, which is what
the three design reviews have in common (0 numbered findings each), and drop the `Kind` line from
the template and the three reviews. If the header stays, comment it out in the template, match it
against `prose(text)`, and still require that there are no numbered findings.

**Design**

### 13. The UI's `$lib` is not checked, and the aliased folders are a hand-kept list

`eslint.config.js:20`: the UI gets `["components", "testing"]`. `$lib` is SvelteKit's alias for
`src/lib` and the UI's most-used one (665 uses), and AGENTS.md's `$folder in the UI` includes it.
`DEEP` used to fail `../../lib/…` in the UI. Now `import … from "../lib/view"` in
`apps/ui/src/routes/x.ts` lints clean (probed). This loosens the old rule, the commit doesn't
mention it, and it contradicts AGENTS.md's "Lint fails a relative import into an aliased folder
… in `apps/ui`".

Both lists are kept by hand: the four packages (`ALIASED`) and the UI's two folders, which are
written again instead of read from `kit.alias` in `vite.config.ts`. They match today. But a package
that gains an `imports` field, or a new `$alias`, is silently left unchecked.

Fix: add `lib`, and derive the UI list from the kit alias map. Derive the package list by
scanning workspace `package.json` files for an `imports` field. Or narrow the AGENTS.md sentence
to what is checked.

### 14. check-docs counts "Still open" as answered, which pushes reviews to a status with no rules

`resolvedNumbers` takes any numbered entry as an answer, whatever its label. A review that is
honestly Open, with one entry per finding and some marked **Still open** or **Unverified**, fires
`review-open-but-fully-resolved`. Probed: `loading-and-motion` and `shell-minor-changes` both
fire with Status Open. `66e401f0` moved them to Partially addressed. The template allows that
status, and the checker checks nothing for it: it is not `open` and does not match `RESOLVED`. A
Partially addressed review with no Resolution passes (probed).

So the first rule's false positive pushes reviews toward the one status with no rule. Today's two
are labelled correctly. The next one may not be.

Fix: an entry labelled Still open or Unverified does not count as answered. Partially addressed
needs a Resolution, the same as Resolved.

### 15. Two shipped plans were set to In progress to clear the check

`576d4168` sets `mobile-first-rethink.md` and `asset-upload-and-images.md` to **In progress**.
Neither has work in progress:

- `mobile-first-rethink.md:118`, Phase 0's `- [ ] Commit`. The plan shipped as #130, squashed
  into `3e0ddc2b`, which is that commit. `[x]` citing `3e0ddc2b` is accurate. "In progress"
  is not.
- `asset-upload-and-images.md:277` is a recorded caveat ("not load-bearing for this slice"), not a
  task. As a checkbox it makes the plan look unfinished.

The commit message is honest about why. The result still says work remains when none does.

Fix: Status back to Done. Tick the commit with `3e0ddc2b`. Turn the caveat into prose (or `[-]`
with its reason).

**Minor**

### 16. Rule gaps no test pins

None of these fire in the tree today:

- `ImportExpression` and `TSImportType` are not visited. `import("../state/state")` and
  `typeof import("../state/state")` from `capture/` lint clean (probed).
- `aliasedFolders` assumes every `imports` value is `./src/<folder>/*.ts`. A non-pattern value
  (`"#x": "./src/x.ts"`) yields `src` itself and silently checks nothing. A conditional object
  crashes the config load. Nested aliased folders are matched by `find`, so the result depends on
  key order.
- An alias that maps `*.ts` cannot reach a `.d.ts` in its folder (ADR 0025's own `#api/generated`
  example), but the rule still flags `../api/generated` from outside `api/`. It flags an import
  that no alias can express.
- `inside` tests `from.startsWith(sep)`, which `relative` never returns on posix. On win32 a
  cross-drive `relative` returns `D:\…`, which counts as inside. `isAbsolute(from)` is the
  intended check.

The 8 RuleTester cases cover the core of the rule, but none of: `import type`, a dynamic import, a
sibling folder sharing a prefix (`state` vs `statement`), a deep import within the importer's own
aliased folder, or the `package.json` → folders mapping.

### 17. Three Resolution entries are labelled wrong

- `shell-minor-changes` #5 is **Fixed** while saying "I did not check the second half". Split it
  as `offline-attachment` #6 does.
- `job-subject-union` #5 is **Unverified** because "the PR #9 description … is not in the repo".
  `gh pr view 9` has it, and its section "One shape change, which 'no behaviour change' does not
  cover" is the fix. It is **Fixed**.
- `job-subject-union` #4 cites `work.test.ts:258`. The test is at `:259`.

### 18. This review's #10 Resolution is stale

#10 says "Won't fix here … the developer decides it separately". `f0e651ea` then removed
`@raycast/utils` and its knip ignore. Update the entry.

**Non-issues**

- **The 72 conversions are behaviour-neutral.** For each of the 16 files in `6bb173d9`, every
  specifier before and after was resolved, relative ones against the file and `#` ones through
  the package's `imports`. The sets are identical, with a net 72 new `#` specifiers. Typecheck,
  tests and the stack suite are green.
- **What the rule checks and how fast.** `import type`, `export { … } from` and
  `export * from` are flagged, in `.ts`, `.svelte.ts` and `<script>` blocks in `.svelte` (probed).
  A deep import within the importer's own aliased folder (`core/src/types/api` → `../domain/ids`)
  is allowed, as it should be. `package.json` is read once per config load, and the per-file cost
  is one `resolve`.
- **The `@raycast/utils` lockfile change is what pnpm produces.** From `37334b2b`,
  `pnpm --filter ./apps/raycast-extension remove @raycast/utils` on pnpm 11.20.0, in a scratch
  clone, gives a lockfile and manifest byte-identical to `f0e651ea`. A plain `pnpm install` on the
  parent moves nothing. `pnpm dedupe --check` on the parent lists the same tinyglobby and vite
  `picomatch` moves among others, so the remove re-resolved part of the graph. The commit message
  lists each moved line correctly. Ranges are `^4.0.4` (tinyglobby) and `^4.0.5` (vite), and
  vitest stays on 4.0.5. At HEAD, `pnpm install --frozen-lockfile` passes and a plain install
  leaves the lockfile byte-identical.
- **The Resolutions in `66e401f0`.** 27 **Fixed** entries were checked against their cited lines
  or commits, across all ten reviews: capture-draft 4, 6; collapsed-routing-records 1, 2, 5, 6,
  7, 8 (in `474e8217`'s diff); feed-jump 1, 6, 8; held-row 5, 6, 7, 10; job-subject-union 1, 4;
  karakeep 3, 8, 13; loading-and-motion 8, 11, 16; offline-attachment 2, 11; raycast 6;
  shell-minor-changes 2, 6. Each shows the fix. held-row 1, 2 and 4 cite a green typecheck and
  lint, which is the right evidence because those findings were compile and lint errors. All
  three **Still open** entries (loading-and-motion 9, 17; shell-minor-changes 13) and the
  **Unverified** entries describe the tree accurately. Each says what was looked at and what was
  not. None is inference presented as evidence, apart from the labels in #17.
- **`[-]` in the plans.** All three uses quote the plan's own text: "Postponed … Carried in
  `docs/todo.md`" (the todo is at `:191`), "not done, and not doable here", and "not taken".
  Postponed and moved to the todo counts as dropped from the plan.
- **check-docs' `\d{4}` guard** drops an entry list that holds a date. That only reads fewer
  numbers as answered, which makes the open-but-resolved rule fire less, not let a review through.

---

## Resolution (second pass)

11. **Fixed.** `eslint.config.js` resolves every path against `import.meta.dirname`. `eslint src/capture/attachments.ts` runs clean from `packages/client`, and `eslint src/lib/view.ts` from `apps/ui`.
12. **Fixed.** The `**Kind**: design` line is out of the template and the three reviews, and `checkReview` exempts a review with no numbered findings instead. Only real headings count: a heading inside a fence or a comment does not. Fixtures cover the no-findings review, the fenced and commented headings, and a review with findings that stays checked.
13. **Fixed.** The packages come from the workspaces' `imports` fields (`eslint-rules/aliases.js`, `workspaceAliases`). The UI's aliases come from `apps/ui/aliases.js`, which `vite.config.ts` also imports, plus `src/lib`. The rule checks `$lib` now: `import … from "../lib/view"` from `apps/ui/src/routes` fails. No relative import into `src/lib` existed outside it, so 0 files were converted. AGENTS.md's sentence is true as written.
14. **Fixed.** Resolved fails where an entry is Still open, Unverified or Open. Partially addressed needs a Resolution and either such an entry or a finding with no entry. Open with every finding answered and none unsettled still fails. Fixtures cover each. Statuses followed the entries: `collapsed-routing-records`, `held-row-and-a-fresh-queue` and `installable-shell-pr-131` are Partially addressed, and `memos-relay` is Resolved (all ten entries are Fixed or Won't fix). `editing-and-classification` ("Deferred, planned") and `frecency-ordering` ("Mostly fixed") are Partially addressed for reasons the labels cannot show, so they are in the check-docs baseline.
15. **Fixed.** Both plans are Done. `mobile-first-rethink`'s Phase 0 commit is `[x]`, citing `3e0ddc2b`. `asset-upload-and-images`' caveat is a plain bullet with its text kept. Its `Closed:` field was empty before the first change, so there was no date to put back.
16. **Fixed.** `import()` and `typeof import()` (and `import("…").X`) are checked. A non-pattern value is checked as an exact path, a condition follows `import` then `default`, and anything else is skipped. `inside` uses `isAbsolute` instead of `startsWith(sep)`. RuleTester cases cover `import type`, a dynamic import, both type forms, a sibling folder sharing a prefix, a deep import inside the importer's own folder and an exact file; `eslint-rules/aliases.test.js` covers the value shapes and the workspace read. The Windows branch has no test: `RuleTester` runs on this platform's `path`. The `.d.ts` case from the same finding is unchanged.
17. **Fixed.** `shell-minor-changes` #5 is split as `offline-attachment` #6 is. `job-subject-union` #5 is Fixed, per `gh pr view 9`, and its #4 cites `:259`.
18. **Fixed.** Entry 10 above.
