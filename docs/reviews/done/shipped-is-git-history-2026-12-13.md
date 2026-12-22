# Review: The specs' Shipped lists removed, and a release publishes its notes

**Date**: 2026-12-13
**Status**: Resolved <!-- Open | Partially addressed | Resolved -->
**Scope**: `git diff main...HEAD` on `agent/shipped-is-git-history` (PR #153, 7 commits, head `ee3339e2`)
**Plan**: `docs/plans/done/shipped-is-git-history.md`
**Spec**: `docs/running.md`, `docs/specs/*.md`

---

## Overall

The deletion is clean. All eight specs keep their title, Status, Last updated, the `---` and their
first section. I found no fact that existed only in a deleted Shipped entry and that a reader of the
spec still needs. The carried-over "not built" markers for mirror purge, rebuild, verify and repair
and for core purge match the code. The `checkSpec` rule is wired, and its tests fail when the rule is
reverted. `pnpm check` exits 0. The main problem is the lookup that replaces the plan links each
Shipped entry carried. "A PR's plan is the one in `docs/plans/` that names its number" finds nothing
for most PRs, and for #148 it finds the wrong plan. Second, the new rule that an unbuilt part says so
where it is described does not hold for parts `pool.ts` still answers `notImplemented`, and the audit
item the plan promised for that sweep was never added.

---

## Bugs

### 1. "A PR's plan is the one that names its number" does not find the plan

`AGENTS.md:116-117`, `docs/adr/0083-what-shipped-is-git-history-not-the-specs.md:27,53`. The ADR
gives a reason for the rule: "A plan records its PR number where it ticks its tasks". Nothing tells
an agent to do that. The plan template, the plan skill and the open-pr skill do not say it, and
history shows it is not done. Of the last 29 squash-merged PRs on `main` (#120–#152), 25 are named
by no plan. The lookup also gives wrong answers. `#148` matches only
`docs/plans/done/client-cache-and-catching-up.md:104`, which names it as a dependency. PR #148's
own branch is `agent/audit-2026-12`.

```
squash subject (#151) → grep docs/plans for "#151" → nothing
squash subject (#148) → grep docs/plans for "#148" → client-cache-and-catching-up.md (wrong plan)
```

Each deleted Shipped entry linked its plan directly. This lookup replaces those links, so with it
broken there is no path from a release note back to its plan. The PR's head branch is
`agent/<plan-file-stem>` by rule, and the open-pr skill links the plan in the PR body.
`gh pr view <n> --json headRefName` therefore finds the plan for every PR in that range.

Fix: point AGENTS.md and ADR 83 at the PR's branch name or body. If the PR number is to be recorded
in plans as well, make it a rule in the plan template.

---

## Design

### 2. Unbuilt parts are still unmarked, and the promised audit item was not added

`AGENTS.md:112-113` now states "A part that is not built says so where it is described". The specs
break that rule for parts whose method `packages/core/src/pool/pool.ts` answers
`notImplemented`. None of these were in a Shipped list, so nothing was lost, but the PR introduces
the rule:

- `core.md:1359` describes rebuild as an entry point that takes the mirror reader. Only
  `mirror.md:367` says it is not built.
- `core.md:1367` says "Re-enabling is one verify/repair run", but `maintenance.verifyMirror` and
  `repairMirror` are `notImplemented` (`pool.ts:173-174`).
- `core.md:1442` describes clearing the log as its own operation. `actions.clear` is
  `notImplemented` (`pool.ts:162`).
- `core.md` §Enrichment (520ff.) describes accepting and rejecting suggestions. `suggestions.*` and
  `enrichment.*` are `notImplemented` (`pool.ts:76-85`). Only `core.md:206` says "Nothing runs
  enrichment yet", and only for invalidation.
- `sync.md` Behavior: "A client can ask for everything that has changed since a point it names,
  including purges". `sync.changesSince` is `notImplemented` (`pool.ts:165`).

The plan's Unknowns say the fallback is "a sweep of the specs against the code, as an open item in
the audit, not here". `docs/plans/done/audit-2026-12.md` gained no such item. The `notImplemented` list
in `pool.ts` is the cheap first pass.

### 3. ADR 83 says rebase merging is turned off. It is not.

`docs/adr/0083-…:68-69`: "a PR merged by rebase would land with no PR number and be missing from the
notes, so rebase merging is turned off." `gh api repos/palmdrop/notemap` reports
`"allow_rebase_merge": true`. The plan hands this to the developer under Unknowns and has no task
for it, so nothing tracks it. Until it is off, the ADR states as fact something the repository does
not do, and one rebase merge drops a PR from the release notes.

---

## Minor

### 4. `docs/todo.md` points at a "Not shipped" that no longer exists

`docs/todo.md:94` says shell.md "today lists it under **Not shipped**". That line was in the
deleted shell list:

> `**Not shipped**: any way to ask for a revision — the queue offers the edit and holds
> unprocessed items only, and the feed offers none` (2026-08-24)

The pointer now dangles. `shell.md:1678` ("A sealed item is edited as a revision on its own page and
in the feed") also suggests the todo item is stale.

### 5. ADR 83 and the plan give line and length counts that do not match git

- "about 2,100 lines" (`0083:13`, plan Goal) and "2,389 lines" (`0083:62`) contradict each other.
  The Shipped lists account for 2,380 deleted lines. 2,389 is every deletion under `docs/specs/`,
  which also counts the template's 5 lines and the 4 lines rewritten with "Not built".
- "534 characters at the median and 6,300 at the longest" (`0083:15`) does not reproduce. Splitting
  the 343 entries on their dated bullets gives a median of 512 and a longest of 1,838 (1,849 bytes).
  No entry comes near 6,300.
- These check out: 343 entries; 843 lines of shell.md; 515 of core.md (514 plus the rewritten
  purge line); 21 version tags; six PRs between v0.20.0 and v0.21.0.

### 6. `checkSpec` matches only the exact `**Shipped**` form

`scripts/check-docs.ts:175`. `/^\*\*Shipped\*\*/m` misses `**Shipped:**` and a bare `Shipped:`. Those
are the forms an older skill's wording ("a dated `Shipped:` entry") is most likely to produce.
`markdownIn` skips `_`-prefixed files, so the rule never checks `docs/specs/_template.md`, the one
file an agent copies from.

### 7. `gh auth status` checks more than github.com and less than the release needs

`scripts/release.ts:83`. Recent gh versions (2.105.0 here) exit non-zero if any configured host or
account is in error, so a stale login on another host blocks a release. `--hostname github.com`
scopes the check. The command also does not show that the token can create releases. If it cannot,
the release stops after the push, which the retry message handles.

### 8. The `running.md` paragraph reads as if it applies to every release

`docs/running.md:216-219`.

- "From v0.22.0" assumes the next bump is minor.
- The `git log` route for earlier releases needs a clone, which an operator running the compose
  file does not otherwise have.
- "A release that needs you to act says so in the title of the PR that brought it" holds only from
  this PR on. v0.20.0's required stop-over is stated in running.md, not in a PR title.

### 9. mirror.md's date, and the line wrapping of the inserted markers

`mirror.md` keeps **Last updated** 2026-12-12 although its Purge, Rebuild, and Verify and repair
sections changed. The four inserted markers (`core.md:321`, `mirror.md:292,367,420`) leave lines
well past the wrap width of the prose around them.

### 10. The review skill loaded in this session still checks the Shipped trail

The installed `core:review` skill still has step 4, "Check the `Shipped:` trail … A Done plan whose
spec has no matching entry is a finding". The matching edits to the review, spec, plan, open-pr,
watch-pr and co-review skills are uncommitted changes in the agents repo's working tree. The new
plan Notes ("an error the `review` skill will flag") depend on those edits landing. `check-docs`
backstops spec files only, not review output. This is outside the PR's diff.

### 11. The PR title leaves out the force-push rule change

Under ADR 83 the squash subject is the whole release note. The title covers the Shipped lists and
the release notes. It says nothing about the change to the force-push rule in `AGENTS.md:37-38`,
which commit `ee3339e2` does mention.

---

## Non-issues

- **Deletion boundaries.** In every spec the hunk starts at `**Shipped**:` and ends at the blank
  line before `---`. Title, Status, Last updated, `---` and the first section are intact.
- **Facts in the deleted lists.** I grepped every deleted entry for not yet, not built, not
  shipped, deferred, unbuilt, nothing reads and still not. Each match falls into one of these
  groups:
  - Carried over: mirror rebuild, verify, repair and purge.
  - Superseded by later work: the CommonMark renderer, a pending mark, editing and tagging from the
    client, a client reading pool identity, and drawing surfaces from the cache.
  - Still stated in the body: suggestion decisions (`client.md:515`), the bindings page and
    palette (`shell.md:1759`), the field description not drawn (`shell.md:2726`), authorization
    deferred (`security.md:479`), and the delta wire (`sync.md` Open questions).
  - Never described in the spec: `record` and audio capture in the shell.
  - Tracked in an open plan: the NixOS laptop trial (`cli-tui.md:156`).
- **Carried-over claims against the code.** `items.purge` is `notImplemented` (`pool.ts:55`), and
  so are `verifyMirror` and `repairMirror` (`pool.ts:173-174`). No mirror reader or rebuild entry
  point exists, and no mirror-purge job kind exists. The markers are accurate.
- **`--generate-notes` with no earlier releases.** The repo has no GitHub releases.
  `POST /releases/generate-notes` for `v0.21.0`, with no `previous_tag_name` and nothing published,
  picks v0.20.0 and lists the six PRs. The first release will not list all of history.
- **`--verify-tag` after the push.** `git push --atomic` returns once the remote refs are updated,
  so the tag is on origin before `gh` runs.
- **Failure after the push.** `unwind` is `undefined` from `release.ts:126`, so `fail` only prints
  the retry command and exits 1. Nothing local is reset under a pushed tag. This is correct.
- **`checkSpec` tests.** I reverted the rule three ways: the check body, the `prose()` stripping, and
  the `checkDocs` wiring. A test failed each time. I restored the scripts with
  `git checkout -- scripts/`.
- **The force-push rule.** It agrees with the agents repo's open-pr, watch-pr and co-review wording.
  Nothing else in `docs/`, `CONTEXT.md` or `.claude/` still says "never force-push a branch with an
  open PR".
- **The ADR 46 note.** It adds a dated note and keeps the original clause, as AGENTS.md asks.
- **Other references to Shipped.** Outside Done plans, reviews and frozen docs, the only remaining
  ones are historical lines in `audit-2026-12.md`, plus `docs/todo.md:94` (finding 4).
- **`pnpm check`** exits 0.

---

## Resolution

<!--
Add once findings are addressed, and flip **Status** above. One numbered entry per finding,
mirroring its number. Mark each: Fixed / Mitigated / Won't fix (reason).
Until this section exists and **Status** is updated, the findings count as open.
-->

1. Fixed. AGENTS.md, ADR 83 and the plan name the PR's branch as the way to its plan:
   `gh pr view <number> --json headRefName`.
2. Fixed. core.md marks rebuild, the verify/repair run, clearing the log and enrichment as not
   built; sync.md marks delta reads. The audit has an open item for sweeping the rest.
3. Fixed. ADR 83 says the developer turns rebase merging off; the PR body asks for it.
4. Fixed. The todo no longer points at the deleted list.
5. Fixed. ADR 83, the plan and the PR body give about 2,380 lines, and about 510 and 1,840
   characters.
6. Fixed. `checkSpec` matches `**Shipped**:`, `**Shipped:**` and `Shipped:`, and checks the
   template. Each test fails with its part of the rule reverted.
7. Mitigated. `gh auth status --hostname github.com`. Won't fix the permission check: a token
   that cannot create a release fails after the push, which prints the command to retry, and an
   up-front scope check would only repeat gh's own error.
8. Fixed. running.md names releases after v0.21.0, gives the compare view for earlier ones, and
   says the PR-title promise starts after v0.21.0.
9. Fixed. mirror.md and sync.md are dated 2026-12-13, and the marked paragraphs are rewrapped.
10. Won't fix here. The agents-repo edits are the developer's to commit.
11. Fixed. The PR title names the force-push rule.
