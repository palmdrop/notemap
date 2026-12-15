# Specs describe only the current design

**Date**: 2026-12-14
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/core.md`, `docs/specs/client.md`, `docs/specs/http-v1.md`, `docs/specs/mirror.md`, `docs/specs/security.md`, `docs/specs/sync.md`, `docs/specs/cli.md`
**Closed**: 2026-12-15

---

## Goal

> Every spec states the design as it is now, once, without dated asides and without designs that
> were replaced; shell.md is split per surface; CONTEXT.md holds definitions and Avoid lists; and
> `pnpm check-docs` fails on a dated aside or a link to a heading that does not exist.

The specs carry history in their prose the way they carried it in their Shipped lists: about 440
dated asides ("*Added 2026-09-29*", "amended 2026-10-10", "decided 2026-08-06") and about 1,000
dates in all. Where a design was replaced, the old one often survives beside the new, and an agent
cannot tell which is current. The sweep of 2026-12-14 found a dozen such passages in the second
half of shell.md alone ([audit](../audit-2026-12.md), Phase 4). Nobody has looked for them in the other
specs.

This plan carries out the audit's two Phase 4 items that were marked for their own plans: the
shell.md split, and the CONTEXT.md trim.

Builds on [docs-an-agent-can-read-whole](docs-an-agent-can-read-whole.md) (#154, merged): its
link check and its `done/` folders.

---

## Tasks

Each phase from 3 on is its own PR, on its own branch off `main`, so a review covers one spec.
Phases 1 and 2 share the first branch.

### Phase 1: the guards

Depends on nothing.

- [x] Create branch `agent/specs-describe-the-current-design` _(2026-12-14)_
- [x] `checkLinks` checks the anchor of a link into a markdown file, and of a link within one,
      against that file's headings, using GitHub's slug rules. Hand-set `id`s count. Links from
      the `done/` folders are included. _(2026-12-14)_
- [x] Anchors already broken are fixed. There were two out of 323. _(2026-12-14)_
- [x] New rule `spec-dated-aside`: **any** date in a spec's prose fails, not only one beside a
      change verb. Measured against the specs, nearly every date was an aside, and many are bare
      — `*(2026-11-25)*`, "since 2026-09-24" — so a verb pattern would have missed them. Code,
      **Last updated**, **Prior decisions** and **Open questions** are exempt. A fact that needs
      a date names a release instead. _(2026-12-14)_
- [x] Every spec is in the baseline for `spec-dated-aside`. Each later phase deletes its own line,
      and the stale-entry check makes sure it does. _(2026-12-14)_
- [x] Tests: a broken anchor fails, here or in another file; punctuation, markup and repeated
      headings slug as GitHub slugs them; a date fails however it is set, and one in code, the
      header or the exempt sections does not. Each fails with its rule reverted. _(2026-12-14)_
- [x] Verify: `pnpm check` green _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 2: find the replaced designs

Depends on nothing. Phases 3 to 6 work from what it finds.

- [x] Six read-only Sonnet agents, one per spec, two for shell.md, one for the four small specs.
      Each listed every passage describing a design the code no longer has, and reasoning about
      reverted designs, with the code that shows the current one. _(2026-12-14)_
- [x] The riskiest findings checked by hand against the code; in each, the spec contradicted itself
      and the code matched its newer half. Two findings outside the specs go to the audit.
      _(2026-12-14)_
- [x] The findings are in
      [specs-replaced-designs-2026-12-14](../../reviews/done/specs-replaced-designs-2026-12-14.md): about
      85 for shell.md, 24 for core.md, 23 for http-v1.md, 6 for client.md, about 20 for the four
      small specs, one for CONTEXT.md _(2026-12-14)_
- [x] Verify: each finding names the code that shows the current design _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_

### Phase 3: shell.md, split per surface

Depends on Phases 1 and 2. The largest phase. If it does not fit one PR, it splits by surface.

- [x] The split, agreed 2026-12-14: `shell.md` keeps what crosses surfaces — the shape of the shell, reachable/pending/refused,
      the status line, draining, content, installed, tokens and visual direction. One file per
      surface goes under `docs/specs/shell/`: capture, the row and the item, actions and batch,
      tagging, settings, the log. A seventh, `routing.md`, holds the quick route, the route page and
      the place, which would otherwise have doubled the row's file _(2026-12-15)_
- [x] Each passage the Phase 2 review lists for shell.md is rewritten as the current design, or
      removed where the current design is already stated _(2026-12-15)_
- [x] Dated asides come out. A date stays only where it is a fact the reader needs, such as "a
      pool written before X reads Y". Reasoning follows the rule under Decisions. _(2026-12-15)_
- [x] Acceptance criteria follow their section into the new files, and the ones for replaced
      designs go _(2026-12-15)_
- [x] Every link into shell.md, from the repo's 176 files that name it, is rewritten to the
      section's new home. The anchor check proves it. Three links carried an anchor that moved; the rest name the
      file _(2026-12-15)_
- [x] Opus review agents, one per file or two, reads the old and the new side by side and lists any current behaviour
      the rewrite dropped. Each item is restored or justified. About forty points, all fixed by hand _(2026-12-15)_
- [x] Verify: `pnpm check` green; shell.md's baseline line deleted; every Phase 2 finding for
      shell.md resolved in the review _(2026-12-15)_
- [x] `git commit`, PR _(2026-12-15)_

### Phase 4: core.md and CONTEXT.md

Depends on Phases 1 and 2. CONTEXT.md comes with core.md because most of the behaviour leaving
the glossary lands in core.md.

- [x] core.md rewritten by an Opus agent from the review's findings; an Opus side-by-side review
      found no current behaviour dropped and five smaller points, all fixed, among them a false
      "Not built" on ADR 19's entry _(2026-12-14)_
- [x] CONTEXT.md trimmed by an Opus agent, 851 lines to 747. A behavioural sentence went only where
      a spec states it. Three moved into core.md (a relay holds nothing, the tag foot, enrichments
      unordered). Three stay, because the spec that owns them is on another branch: the Raycast
      draft (client.md), an access token's digest and a session's expiry (security.md).
      _(2026-12-14)_
- [x] No term is dropped or renamed. An Opus side-by-side review found one sub-term (**undrained**)
      and three definitions cut too far or wrong, all restored _(2026-12-14)_
- [x] Three code findings went to the audit _(2026-12-14)_
- [x] Verify: `pnpm check` green; core.md's baseline line deleted _(2026-12-14)_
- [x] `git commit`, PR _(2026-12-14)_

### Phase 5: http-v1.md and client.md

Depends on Phases 1 and 2.

- [x] Rewritten by one Opus agent per spec from the review's findings; http-v1.md gains a
      `### Sessions and access tokens` section for routes the spec never described _(2026-12-14)_
- [x] Opus side-by-side review: five points, all fixed by hand, among them client.md still saying
      the client holds no credential, and a wrong claim that a second queued edit revises a
      revision (it is refused `not-head`) _(2026-12-14)_
- [x] Verify: `check-docs` and prettier green; both baseline lines deleted _(2026-12-14)_
- [x] `git commit` _(2026-12-14)_
- [x] PR _(2026-12-14)_

### Phase 6: mirror, security, sync, cli

Depends on Phases 1 and 2. Small, so one PR.

- [x] Rewritten by Opus agents, one per spec (sync and cli together), working from the review's
      findings and a shared brief; reviewed side by side by another Opus agent, whose five points
      were fixed by hand _(2026-12-14)_
- [x] Two findings in the code, not the specs, went to the audit _(2026-12-14)_
- [x] Verify: `pnpm check` green; four baseline lines deleted _(2026-12-14)_
- [x] `git commit`, PR _(2026-12-14)_

### Closing

- [x] The audit's Phase 4 shell.md and CONTEXT.md items are ticked and link here _(2026-12-15)_
- [x] The spec template says a spec states the current design, undated, and where the reasoning
      lives _(2026-12-15)_
- [x] Status Done, Closed set, plan moved to `done/` _(2026-12-15)_

---

## Decisions

Both decided by the developer on 2026-12-14.

- **Where the reasoning goes.** Reasoning stays in the spec, undated, while it still explains the
  current design. Reasoning about a design that was later reverted goes, and so does reasoning
  that only argues its way back to the design that stands, since it spends a reader's context to
  arrive where the spec already is. Git has both. A new ADR is written only where a decision is
  the size of one, and the developer confirms each before it is written.
- **The shell.md split** is the one in Phase 3: cross-surface matters stay in `shell.md`, and the
  surfaces go to `docs/specs/shell/`.

## Unknowns

- **Anchors in finished plans and reviews.** Some point at sections of a design that was
  replaced, with no new home. Such a link is pointed at the file without the anchor, and the
  baseline stays for anchors that were already broken before this plan.
- **Size.** shell.md is 3,771 lines. A rewrite that loses current behaviour is worse than one
  that keeps stale prose, so each phase's side-by-side review is not optional. If Phase 3 runs
  long, it lands surface by surface, and the shell.md baseline line goes in the last of those
  PRs.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The behaviour here is `check-docs`. The specs' content is checked by the Phase 2 review and the
side-by-side review in each phase, not by tests.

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

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails
while it is left here.
