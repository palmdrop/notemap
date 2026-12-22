# Review: Test duplication

**Date**: 2026-12-22
**Status**: Resolved
**Scope**: `git diff main...HEAD` on `agent/test-duplication` (PR #172): `apps/ui/src/components/process/`,
`components/routing/CandidateBrowser.test.ts`, `apps/daemon/src/routes/templates.test.ts`,
`tests/integration/src/templates.test.ts`, `tests/full-stack/src/session.test.ts`, and the plans
**Plan**: `docs/plans/done/test-duplication.md`

---

## Overall

The goal is met. `Process.test.ts` is ten files with one fixture factory and three tables. Template
tests sit at the layer that adds what they check, and full-stack keeps only the two cookie tests that
cross the binary. Only tests change. Each removal names its covering test, and each table and each
kept test was checked by breaking the behaviour it guards. Two removed tests turned out to guard
nothing (the Process "completes…" pair, and integration's "loses its establishment…"); both are
named as such in their commits. Nothing is broken. The main open point is #1: the browser's own
behaviour is still tested through Process rather than at `CandidateBrowser`.

---

## Bugs

None.

---

## Design

### 1. The browser's behaviour is still tested through the whole surface

`apps/ui/src/components/process/Process.place.test.ts`: the walk on `⇥`, the walk on `↑↓`, the
handful and `more`, the cache drawn while asking, "Nothing here matches" and `⏎` never committing
are all `CandidateBrowser`'s decisions. The plan's rule puts a test at the lowest layer that can see
what it checks, and that layer is `CandidateBrowser.test.ts`, which has a controlled harness now.
Phase 2 removed duplicates and moved nothing, so these stay where they were, and they are the larger
part of the place file's 973 lines.

### 2. Ordinary tags have no file of their own

`apps/ui/src/components/process/Process.templates.test.ts`: the plan's ten concerns have no home for
the composer's tag row, so its six tests ("draws a tag taken in its own row…", "the tags section is
open…", "a tag taken in the composer stays applied when the route fails", …) sit with templates and
trigger tags. They read as tag tests. The file is also the second largest, at 826 lines.

---

## Minor

### 3. Two stale doc comments carried over

`Process.where.test.ts:383` and `Process.words.test.ts:59` each had two doc comments stacked over
one declaration, and the first described nothing there. They came across from `Process.test.ts` as
they were.

### 4. Every pool now answers the preview

`apps/ui/src/components/process/process.fixture.ts` `serving`: the browsing, vault, template and
carrier pools used to leave the preview unknown and now answer it. No test asserted the absence, and
all 202 still pass, but the fixture's behaviour changed, which the Phase 1 commit says.

### 5. `capability()` takes no `accepts`

`process.fixture.ts` `capability`: the plan names "what it accepts" as an input. Every schema in the
tests accepts `text`, so it is fixed there rather than passed.

---

## Non-issues

- **Two fixture modules, not one** — mocking `$app/navigation` from a module that imports
  `Process.svelte` hangs the run, which was tried.
- **Table rows assert a little more than the test they replace** — e.g. the arrows row now checks
  Next is absent before the pick. Each such assertion held of the old test's setup too.
- **"says stranded where the destination was deleted under it" kept at the route** — no other test
  asserts `stranded` from the report.
- **About 150 template lines removed against an estimate of 600–1000** — core tests only the
  lifecycle and patterns. `apply`, `establish`, `fire` and `report` are checked by integration
  alone.
- **The removed Process "completes…" pair** — they passed with completion cut. The new
  `CandidateBrowser.test.ts` case is what checks completion now.

---

## Resolution

Resolved 2026-12-22, on the same branch.

1. Won't fix here. Moving tests between layers is outside a plan whose rule is to remove
   duplicates. It stays open as a follow-up; the place file would split along it.
2. Won't fix here. A `Process.tags.test.ts` would be a rename of six tests and touches nothing else.
   Left for the developer to call.
3. Fixed. The two stale comments are removed.
4. Won't fix. Answering more routes than a test needs changes no assertion, and one helper with
   one default reads more plainly than six that differ in it.
5. Won't fix. A parameter no caller passes would be noise; one takes it when a test needs another
   payload type.
