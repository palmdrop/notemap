# What shipped is git history, not the specs

**Date**: 2026-12-13
**Status**: In progress
**Spec**: `docs/running.md`

---

## Goal

> A spec describes the system as it is, with no history at its top. What shipped, and in which
> release, is git history: the squash commits between two tags, and the GitHub release
> `pnpm release` publishes from them. No agent writes a changelog entry by hand.

Replaces the `Shipped:` item of Phase 4 in [the audit](audit-2026-12.md).

Today the specs carry 343 Shipped entries over about 2,100 lines, read before the spec itself:
843 lines of shell.md, 515 of core.md. The squash commits already say the same thing in one line
each, with an area scope and a PR number. A plan records its PR number where it ticks its tasks,
so a PR's plan is found by searching `docs/plans` for the number. The Shipped prose is deleted,
not rewritten; git history keeps it.

---

## Tasks

### Phase 0: branch and plan

- [x] Create branch `agent/shipped-is-git-history` _(2026-12-13)_
- [x] Commit this plan _(2026-12-13)_

### Phase 1: the specs lose their Shipped lists

Depends on Phase 0.

- [x] The Shipped lists are the only place some specs say a part is not built. Each such fact
      moves into the section it concerns before the lists go: mirror rebuild, verify and repair,
      and purge in core and mirror _(2026-12-13)_
- [x] Delete the `**Shipped**:` list from the eight specs and from `docs/specs/_template.md` _(2026-12-13)_
- [x] `check-docs` fails on a `**Shipped**` line in a spec: the backstop for an agent following
      an older copy of a skill _(2026-12-13)_
- [x] Verify: `pnpm check`; the new rule's test fails with the rule taken out _(2026-12-13)_

### Phase 2: a release publishes its notes

Depends on nothing.

- [x] `release.ts`, after the push, runs `gh release create <tag> --generate-notes`. GitHub lists
      the PRs merged since the previous tag by title, which is the squash subject. If it fails,
      the tag is already out, so nothing is unwound: the script prints the command to re-run. It checks `gh auth status` before it bumps
      anything _(2026-12-13)_
- [x] Verify: `pnpm check`. The release itself is verified by the next real one. GitHub's notes for v0.20.0 to
      v0.21.0, asked for without publishing, list its six PRs by title _(2026-12-13)_
- [ ] **The developer**, optionally, backfills the 21 existing tags with the same command. No
      agent publishes to GitHub

### Phase 3: the rules that point at it

Depends on Phase 1.

- [x] AGENTS.md:
  - Where things are written down: what shipped and when is `git log --first-parent` between
    two tags, or `gh release view <tag>`. A PR's plan is found by its number in `docs/plans`.
    A spec never carries it.
  - A change that needs the operator to act at upgrade, beyond running the new image, says so in
    its PR title, and is raised with the developer before it lands.
  - Force-push is allowed on an `agent/*` branch after a rebase onto `main`, with
    `--force-with-lease=<branch>:<sha last pushed>`, and never on `main`. In the Rules section,
    and in the Git reasoning, whose "before the PR opens, never after" goes. _(2026-12-13)_
- [x] `docs/plans/_template.md`'s Notes, and the same statement in every plan that is not Done:
      update each listed spec in the same change, so it describes what landed. Done plans keep
      theirs, as history. _(2026-12-13)_
- [x] `docs/running.md`: before upgrading, read the releases between the one you run and the one
      you go to _(2026-12-13)_
- [x] ADR 83: specs describe the system as it is; what shipped is git history. ADR 46's "the
      shipped log stays" gets a superseding note _(2026-12-13)_
- [x] The audit's Phase 4 Shipped item ticked to this plan _(2026-12-13)_
- [x] Verify: `pnpm check` _(2026-12-13)_

### Phase 4: review

- [ ] Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve

---

## Unknowns

- **Unbuilt parts the Shipped lists never named.** A spec describes what notemap is meant to do,
  and Shipped was the only record of how much of it exists. Phase 1 carries over every "not
  built" the lists state. A section that is unbuilt and was never said to be stays unmarked. The
  fallback is a sweep of the specs against the code, as an open item in the audit, not here.
- **Subjects from before the conventions settled.** Some are weak (`fix/feat(ui): …`,
  `feat(ui): improve ui details`). They stand as written.
- **Rebase merges.** A PR merged by rebase lands with no PR number on its commits, and is missing
  from the release notes. **The developer** turns rebase merging off on GitHub.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

<!-- Always keep the three statements below at the bottom of the plan. -->

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.
