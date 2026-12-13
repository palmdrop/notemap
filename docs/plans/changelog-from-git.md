# A changelog generated from git replaces the specs' Shipped lists

**Date**: 2026-12-13
**Status**: Draft
**Spec**: `docs/running.md`

---

## Goal

> A spec describes the system as it is, with no history at its top. What shipped, and in which
> release, is `CHANGELOG.md`: written by `pnpm release` from the squash commits between two tags,
> each line linking its PR and its plan. No agent writes a changelog entry by hand.

Replaces the `Shipped:` item of Phase 4 in [the audit](audit-2026-12.md), and serves its "Done
plans indexed" item: every plan is reachable from the release that carried it.

Today the specs carry 343 Shipped entries over about 2,100 lines, read before the spec itself:
843 lines of shell.md, 515 of core.md. The squash commits already say the same thing in one line
each, with an area scope and a PR number, so the changelog is generated from them and the Shipped
prose is deleted, not rewritten. Git history and the plans keep it.

---

## Tasks

### Phase 0: branch and plan

- [x] Create branch `agent/changelog-from-git` _(2026-12-13)_
- [x] Commit this plan _(2026-12-13)_

### Phase 1: the generator, and the backfill

Depends on Phase 0.

- [ ] `scripts/changelog.ts`: given a range of tags, the release sections of `CHANGELOG.md`, from
      the first-parent commits on `main` between them. One section per tag, newest first, headed
      with the version and the tag's date.
- [ ] What it keeps:
  - every squash commit carrying a PR number, but not `chore(release)`;
  - a commit with no PR number only when it is `feat`, `fix`, `refactor` or `perf`.
- [ ] One line per commit: the subject as written, less its `(#n)`, then a link to the PR. Then a
      link to each plan the commit created or whose `**Status**` line it changed. A subject is
      never reworded.
- [ ] Backfill: `CHANGELOG.md` at the repository root, v0.1.0 to v0.21.0, plus one section for
      the commits before v0.1.0
- [ ] Tests beside the script, on a scratch repository built in the test: keeping and dropping,
      plan links, a range with no commits, a commit with no PR number
- [ ] Verify: `pnpm check`; the v0.20.0 and v0.21.0 sections read against
      `git log --first-parent --oneline` for the same ranges, line for line

### Phase 2: a release writes its section

Depends on Phase 1.

- [ ] `release.ts` writes the new version's section into `CHANGELOG.md` and commits it in the
      release commit, so the tag names a commit whose changelog already lists it. A failure after
      the write unwinds it, like the version bump.
- [ ] Verify: `pnpm release` against a scratch clone whose `origin` is a local bare repository.
      The release commit holds the bump and the section; nothing reaches GitHub

### Phase 3: the specs lose their Shipped lists

Depends on Phase 1, so no history is out of reach once the lists go.

- [ ] Delete the `**Shipped**:` list from the eight specs and from `docs/specs/_template.md`
- [ ] The six places in core.md, http-v1.md and mirror.md that say _future_, _planned_ or _not
      yet built_: each states plainly what is and is not built, in the section it concerns.
      Shipped was the only other signal for that, and it is going.
- [ ] `check-docs` fails on a `**Shipped**` line in a spec. That is the backstop for an agent
      following an older copy of a skill.
- [ ] Verify: `pnpm check`; the new rule fails with a Shipped line put back in one spec

### Phase 4: the rules that point at it

Depends on Phase 3.

- [ ] AGENTS.md:
  - Where things are written down: `CHANGELOG.md`, generated at release, never edited by hand.
    What shipped and when is that file and git history, never a spec.
  - A change that needs the operator to act at upgrade, beyond running the new image, says so in
    its PR title, and is raised with the developer before it lands.
  - Force-push is allowed on an `agent/*` branch after a rebase onto `main`, with
    `--force-with-lease=<branch>:<sha last pushed>`, and never on `main`. This applies in the
    Rules section, and in the Git reasoning, whose "before the PR opens, never after" goes.
- [ ] `docs/plans/_template.md`'s Notes, and the same statement in the ten plans that are not
      Done: update each listed spec in the same change, so it describes what landed. Done plans
      keep theirs, as history.
- [ ] `docs/running.md`'s upgrade section: read `CHANGELOG.md` between the release you run and
      the one you go to
- [ ] An ADR: specs describe the system as it is, and the changelog is generated from git. ADR 46
      says "the shipped log stays", so it gets a superseding note.
- [ ] The audit's Phase 4: the Shipped item ticked to this plan, and "Done plans indexed" marked
      as served by it
- [ ] Verify: `pnpm check`

### Phase 5: review

- [ ] Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve

---

## Unknowns

- **Which plan a commit belongs to.** A squash often touches several plans: the audit plan as well
  as its own, sometimes one it only mentions. The rule above (created, or Status changed) is a
  guess. Phase 1 checks it over the backfill. If it links the wrong plan often, the fallback is
  plans created by the commit only, and no link otherwise.
- **Subjects from before the conventions settled.** Some are weak: `fix/feat(ui): …`, `#45`
  inline, `feat(ui): improve ui details`. They go in as written. Rewording them would mean a
  hand-kept changelog again.
- **Rebase merges are enabled on the repository.** A PR merged that way lands as its separate
  commits, with no PR number on any of them, and most would be dropped or listed loose. Squash
  is what every PR has used so far. **The developer** may want rebase merging turned off, so
  squash is the only path.
- **A generated file that is tracked.** The global convention is that generated files are never
  tracked. This one is written only in the release commit and never edited, so it cannot drift
  from the tags it describes. Tracking it is what lets an agent read it without knowing to run
  a script. If that exception is not wanted, `pnpm changelog` prints the same thing on demand,
  and the release notes go to `gh release create` instead.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The generator is tested against scratch repositories built inside the test, never this
repository's own history, which moves.

---

## Notes

<!-- Always keep the three statements below at the bottom of the plan. -->

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.
