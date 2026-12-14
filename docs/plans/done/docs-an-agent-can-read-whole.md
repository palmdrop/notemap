# Docs an agent can read whole

**Date**: 2026-12-14
**Status**: Done
**Spec**: `docs/specs/core.md`, `docs/specs/sync.md`, `docs/specs/mirror.md`, `docs/specs/http-v1.md`
**Closed**: 2026-12-14

---

## Goal

> An agent arriving cold finds the package it needs from AGENTS.md, an ADR's status from one
> index, live plans and reviews without wading through finished ones, and specs that say where a
> part is not built. Every link in `docs/` resolves, and `pnpm check-docs` keeps it that way.

Phase 4 of [the December audit](../audit-2026-12.md), apart from the shell.md split and the CONTEXT.md
trim, which get their own plans. It also takes the audit's open item on sweeping the specs for parts
that are not built.

---

## Tasks

### Phase 1: small removals

Depends on nothing.

- [x] Create branch `agent/docs-an-agent-can-read-whole` _(2026-12-14)_
- [x] `.ignore` at the root naming `packages/client/src/api/generated.d.ts`. The audit wrote
      `client/src/…`; the file is under `packages/`. _(2026-12-14)_
- [x] Delete `.claude/RESUME.md` (2026-08-24, a rate-limit checkpoint). It was never tracked:
      `.git/info/exclude` kept it out, so the deletion is local and no commit carries it.
      _(2026-12-14)_
- [x] Verify: `rg -l paths packages/client/src/api` does not list `generated.d.ts`;
      `rg --no-ignore -l paths packages/client/src/api` does. `pnpm check` green, which shows
      tsc, eslint and prettier do not read `.ignore`. _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 2: links checked in every doc

Depends on nothing. Phase 3 depends on it: it is what proves the move broke no link.

- [x] `checkLinks` in `scripts/check-docs.ts` runs over every markdown file under `docs/`, plus
      `AGENTS.md`, `README.md` and `CONTEXT.md`. Today it covers the specs and CONTEXT.md only.
      `docs/exploration/` is frozen, and had none. Templates are skipped, for their placeholders.
      A brace list, `docs/specs/{core,shell}.md`, is checked file by file. _(2026-12-14)_
- [x] The rule is renamed from `spec-broken-link` to `broken-link` _(2026-12-14)_
- [x] Fix the links this finds outside `docs/exploration/`. A link to a file that no longer
      exists is pointed at what replaced it, or turned into plain text. There were 13: two
      placeholder ADR names, and reviews and plans naming a file to say it did not exist.
      _(2026-12-14)_
- [x] Test: a broken link in a plan, a review and an ADR each fail the check _(2026-12-14)_
- [x] Verify: `pnpm check-docs` green; the new tests fail with the wider scope reverted _(2026-12-14)_
- [x] `git commit`, with Phase 4: both change `check-docs.ts` _(2026-12-14)_

### Phase 3: finished plans and reviews moved out of the way

Depends on Phase 2. Move, not index: decided 2026-12-14.

- [x] Plans with Status `Done` or `Invalid` move to `docs/plans/done/`: 95 of them. Reviews whose
      Status opens with `Resolved`, `Addressed`, `Closed` or `Reconciled` move to
      `docs/reviews/done/`: 96. Anything else stays. _(2026-12-14)_
- [-] The trailing-space and free-text variants of Status are normalised first _(dropped — the
      sort reads the leading word of a trimmed Status, as `check-docs` already did, so they sort
      as they are)_
- [x] Every link to a moved file is rewritten: relative markdown links, from moved and unmoved
      files alike, and the root-relative `docs/plans/…` / `docs/reviews/…` paths. One-off script,
      not tracked: 220 files. _(2026-12-14)_
- [x] `check-docs` scans the `done/` folders too. The two baselined reviews are partially
      addressed, so they stayed where they were. _(2026-12-14)_
- [x] New rule: a closed plan or review outside `done/` fails, and so does an open one in it
      _(2026-12-14)_
- [x] Notemap's plan and review templates say the file moves to `done/` when it closes;
      `docs/README.md` says where closed ones are _(2026-12-14)_
- [x] AGENTS.md: a PR's plan is `docs/plans/<stem>.md` while open, `docs/plans/done/<stem>.md`
      once Done _(2026-12-14)_
- [x] Test: each direction of the new rule fails on a misplaced file, and the tests fail with the
      rule reverted _(2026-12-14)_
- [x] Verify: `pnpm check-docs` green; `ls docs/plans` lists only the open plans and the template
      _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 4: an ADR index

Depends on nothing.

- [x] `docs/adr/README.md`: one row per ADR, with number, title (linked), status, and what
      amends or supersedes it. Titles are already one-sentence decisions, so the title is the
      one-line summary. No separate summary column. _(2026-12-14)_
- [x] `check-docs`: every ADR file has a row, and every row's link resolves _(2026-12-14)_
- [x] Test: an ADR missing from the index fails. A row with no file is the link check's.
      _(2026-12-14)_
- [x] Verify: `pnpm check-docs` green; the tests fail with the rule reverted _(2026-12-14)_
- [x] `git commit`, with Phase 2 _(2026-12-14)_

### Phase 5: a map in AGENTS.md

Depends on nothing.

- [x] A table listing each package and app: one line saying what it owns, plus its entry file.
      25 rows: 21 packages and apps, and 4 under `tests/`. _(2026-12-14)_
- [x] The two main flows, Leaving and Asking, in CONTEXT.md's words, naming the folders each
      passes through _(2026-12-14)_
- [-] At most about 35 lines _(dropped — 44 with the table, which is one row per package; the
      flows and the table are what an agent arriving cold reads first)_
- [x] `check-docs`: every directory with a `package.json` under `apps/`, `packages/` and `tests/`
      has a row, and every row names a package and an entry file that exist _(2026-12-14)_
- [x] Test: a package missing from the map fails, a stale row fails, and the tests fail with the
      rule reverted _(2026-12-14)_
- [x] Verify: `pnpm check-docs` green _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 6: `docs/todo.md` cut to one-liners

Depends on Phase 3, since the links it rewrites point into the `done/` folders.

- [x] Each open item becomes one line. An item whose reasoning lives in a plan or review links
      it. An item whose reasoning lives nowhere else keeps at most three lines. _(2026-12-14)_
- [x] The two done items are removed _(2026-12-14)_
- [x] The rxjs item is corrected: the browser build tree-shakes, and the cost falls on the Node
      builds (CLI, Raycast) _(2026-12-14)_
- [x] **The developer reads the cut before it is committed.** This is their list. _(2026-12-14)_
- [x] Verify: `pnpm check-docs` green; the developer approves the diff _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 7: specs swept for parts that are not built

Depends on nothing. Last, because it is the only phase that reads code.

- [x] Six Sonnet agents, read-only, over core, client, http-v1, shell (in two halves), and cli,
      sync, mirror and security together. Every claim was checked against the code before
      anything was written. _(2026-12-14)_
- [x] Marked "Not built": core.md's file intake (an import path's recording time, a partly
      written file waited for, and its acceptance line); sync.md's purge tombstone; mirror.md's
      two sentences leaning on repair. client, http-v1, cli and security had none. _(2026-12-14)_
- [x] Two spec errors where the code is plainly right, corrected: core.md said three kinds
      declare `place-assets` (all four do), and http-v1.md named `PUT /v1/items/{id}` for an
      edit (it is `POST …/edit`). _(2026-12-14)_
- [x] Written into [the audit](../audit-2026-12.md), not fixed: `bad-since` accepts anything
      `Date.parse` reads; shell.md's second half describes replaced designs, left to the
      shell.md split, since rewriting them is that plan's work and "Not built" would misdescribe
      them _(2026-12-14)_
- [x] **Spec** above lists the swept specs that changed, with Last updated bumped _(2026-12-14)_
- [x] Verify: each mark checked by search, `pnpm check-docs` green _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Closing

- [x] The audit plan: Phase 4's items ticked, apart from the two with their own plans, and the
      open sweep item ticked; each links here _(2026-12-14)_
- [x] Status Done, Closed set _(2026-12-14)_

---

## Unknowns

- **Move or index (Phase 3).** Decided 2026-12-14: move. Moving makes `ls docs/plans` show live
  work, and makes a path say "history" before the file is opened. The cost is about 150 rewritten
  links, and every artifact-server URL for a moved file changes.
- **Statuses that do not sort cleanly.** "Partially addressed", "Addressed on the branch", "Draft"
  and "Open" stay where they are. Seven reviews are partially addressed, and some are probably
  finished in fact. Their status is corrected only where the audit or a later review shows it; the
  rest stay put.
- **Existing broken links (Phase 2).** Their number is not known. If it is large, the fix is split
  out of Phase 2: known breaks are listed as a baseline, as `check-docs` already does for older
  review problems, and burned down in a later commit.
- **`refs/claude/checkpoint-*`.** There are six local refs from old rate-limit checkpoints, one of
  them RESUME.md's. They are not in the repo's history, and deleting them is the developer's call.
  They are not touched here.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Every new `check-docs` rule has a failing case, and that case fails with the rule reverted.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any
sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was
added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`.
**Every spec listed above is updated in the same change to describe what landed**: the system as it
now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an
error the `review` skill will flag.
