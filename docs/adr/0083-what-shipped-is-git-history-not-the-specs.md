# 83. A spec describes the system as it is, and what shipped is git history

**Date**: 2026-12-13
**Status**: Accepted
**Deciders**: the developer, with the agent that audited the codebase

---

## Context and problem statement

Every spec opened with a `**Shipped**:` list: a dated entry per slice of work, linking the plan
that delivered it. By 2026-12-13 the eight specs held 343 entries over about 2,380 lines, and an
agent reading a spec read them first: 843 lines of `shell.md` before its first section, 515 of
`core.md`. An entry ran to about 510 characters at the median and 1,840 at the longest, and a
plan that touched three specs wrote three.

Notemap is built almost entirely by agents, so the history is read mostly by them. Where should a
record of what shipped live, if it costs nothing to read the spec without it?

---

## Decision drivers

- A spec is read whole, often, by agents whose context the history costs.
- The squash commit of each PR already says what changed, in one line, with an area scope and a PR
  number, and its title is held to saying the change rather than its source.
- A PR's branch is named for its plan, `agent/<plan-file-stem>`.
- A record written by hand beside the code is one more thing to keep true, and parallel PRs
  writing to the same list conflict.
- The developer upgrades a live pool by release ([ADR 81](0081-a-live-pool-changes-only-by-migration.md))
  and wants to know what a release carries before taking it.

---

## Considered options

1. **Delete the lists. What shipped is git history, and a release publishes its notes from it.**
2. **Move each list to a changelog beside its spec**, as the audit first proposed.
3. **One root `CHANGELOG.md`, written from per-plan fragments**, with the old entries rewritten
   to one line each.
4. **One root `CHANGELOG.md`, generated from git at release** and tracked.

---

## Decision outcome

Chosen: **option 1**. Every other option keeps a second copy of what the squash commits say.

- A spec describes the system as it is now. A part that is not built says so where it is
  described, since the lists were the only other place that said it.
- What shipped between two releases is `git log --first-parent --oneline <tag>..<tag>`. `pnpm
  release` publishes a GitHub release whose notes list the PRs merged since the previous tag.
- A PR's plan is named by its branch: `gh pr view <number> --json headRefName`.
- `check-docs` fails on a `**Shipped**` line in a spec.
- A change that needs the operator to act at upgrade says so in its PR title, so it reaches the
  release notes without anyone writing them.

### Consequences

- Good: the specs lose about 2,380 lines, and start with what they describe.
- Good: nobody writes a changelog entry, so none is missing, duplicated or in conflict.
- Bad: the history is no longer greppable beside the docs. An agent has to know to ask git, which
  AGENTS.md tells it.
- Bad: a part of a spec that is not built and was never said to be is now unmarked. The lists
  named some; the rest were only inferable from what the lists left out.
- Bad: subjects from before the conventions settled are weak, and stand as written.
- Neutral: a PR merged by rebase would land with no PR number and be missing from the notes, so
  the developer turns rebase merging off on GitHub.

---

## Pros and cons of the options

### Option 1: git history and release notes

- Good: no new file, no generator, no backfill. A few lines in `release.ts`.
- Bad: no release before v0.22.0 has notes unless the developer backfills them.

### Option 2: a changelog per spec

- Bad: keeps every entry and every duplicate, and moves the cost to a second file per spec rather
  than removing it.

### Option 3: fragments into one changelog

- Good: release-ordered, and one line per change.
- Bad: an agent writes each entry by hand, and the 343 old ones need rewriting by a model.

### Option 4: generated and tracked

- Good: found by an agent searching the repository.
- Bad: a generated file tracked, against the global convention, and a generator, its tests and a
  backfill to keep a copy of git. The plan links it would add are already reachable from the
  PR's branch.

---

## More information

- Supersedes the clause "the shipped log stays" in
  [ADR 46](0046-the-shell-is-one-face-one-size-ink-on-white-and-processing-is-a-surface.md).
- [The plan](../plans/done/shipped-is-git-history.md) that carried it out.
