# Tests that say a thing once

**Date**: 2026-12-22
**Status**: Done
**Closed**: 2026-12-22

---

## Goal

> The three open items of Phase 8 in [audit-2026-12](../audit-2026-12.md) are done:
> `Process.test.ts` is split by step and repeats nothing a narrower test already checks. Each
> template test lives at the layer that adds what it checks. Full-stack keeps only the session
> cookie tests that cross the binary. No behaviour changes, and every removed test is named in its
> commit with the test that still covers it.

Only tests change. No spec, no code under test, and nothing stored is touched.

---

## The rule for removing a test

A test stays at the lowest layer that can see what it checks. A higher layer keeps a test only for
what it adds:

- **The daemon's routes:** the status, the error code, headers such as `Location`, and reading the
  body, meaning that a field sent arrives.
- **Integration:** what the real store adds, such as constraints, transactions, and a read racing a
  write.
- **Full-stack:** what only the binary wires, such as config from the file reaching a response.
- **`Process`:** that a part's answer reaches the decision it sends. It does not re-check what the
  part decides.

When a test goes, its commit names the test that still covers it, as `file:line`. If no test covers
it, the test stays.

---

## Tasks

- [x] Create branch `agent/test-duplication`

### Phase 1: the Process fixtures, one factory

Depends on nothing.

- [x] One factory builds a capability's schema from its name, what it accepts and its properties.
      It replaces the hand-written `CREATE*`, `APPEND`, `CREATE_OR_APPEND*`, `CREATE_SPLIT`,
      `BOARD_*`, `PLACE_ASSETS` constants.
- [x] The `serving*` and `routing` helpers that differ only in what they serve become one helper
      with options, wherever that reads more plainly.
- [x] Verify: `pnpm --filter @notemap/ui test`. Process has the same test count before and after
      (`vitest list`).
- [x] Commit

### Phase 2: Process repeats nothing narrower

Depends on Phase 1.

- [x] Completion tests that `PathLine.test.ts`, `CandidateBrowser.test.ts`,
      `lib/destinations/candidate-list.test.ts` or `lib/routing/path-line.test.ts` already make
      go. Candidates:
      - the channel-browsing family from "completes a title typed…" to "says so where nothing
        typed matches" (`:1973`–`:2272`);
      - the path line's enter and mod-shift-enter cases (`:1506`, `:1532`).
      One test per wiring stays: a completion that reaches the route sent, and a resolution that
      reaches the route sent.
- [x] The leaving family is made table-driven, like `WAYS_OUT`:
      - the "…is nothing to lose" cases (`:3641`–`:3718`);
      - esc in the place line (`:3757`–`:3783`).
- [x] The phone's Next cases are made table-driven: the how step or the place step, with one choice
      or several, held or not (`:5181`–`:5325`).
- [x] Each table row asserts what the test it replaces asserted. For every table, break once the
      behaviour one of its rows guards, and watch that row fail.
- [x] Verify: `pnpm --filter @notemap/ui test`.
- [x] Commit, naming each removed test and what covers it.

### Phase 3: Process split by step

Depends on Phase 2.

- [x] The fixtures, the navigation mock and its `went` state go into a module beside the tests.
- [x] `Process.test.ts` becomes one file per concern:
      - where
      - how
      - the place
      - the check and its preview
      - the routed state and cancel
      - leaving
      - the words
      - templates and trigger tags
      - attachments
      - the phone's steps
      Each file mocks `$app/navigation` from that module, as `$testing/router` is used.
- [x] Verify: `pnpm --filter @notemap/ui test`. The total test count matches the end of Phase 2.
      Record the UI suite's wall time before and after in the commit.
- [x] Commit

### Phase 4: templates at four layers

Depends on nothing.

- [x] `apps/daemon/src/routes/templates.test.ts` is held to the route layer. A test that asserts
      core's decision goes when integration or core already asserts that decision. Examples are
      the records' expanded arguments and what a template fits. A test that asserts a field
      arriving from the body stays, narrowed to that field.
- [x] `tests/integration/src/templates.test.ts` and `packages/core/src/pool/templates/templates.test.ts`
      are compared case by case. Integration keeps what the store adds, and core keeps the rest.
      Where the same input gives the same answer at both layers, the integration case goes.
- [x] `store-sqlite`'s and `client`'s template tests are compared the same way. They are
      expected to overlap little.
- [x] Verify: `pnpm check`, and `pnpm --filter @notemap/core mutation` scores the same before and
      after on `pool/templates/`.
- [x] Commit, naming each removed test and what covers it.

### Phase 5: the session cookie, once

Depends on nothing.

- [x] `tests/full-stack/src/session.test.ts`'s "the cookie a daemon hands a browser" six:
      - Each attribute is already checked in `apps/daemon/src/routes/session.test.ts:158-210`.
      - Each origin's cookie options are already checked in
        `apps/daemon/src/config/load.test.ts`, through `cookieOptionsFor`.
      - Full-stack keeps what neither sees: an `https` origin in the config file gives
        `__Host-session` with `Secure`, and a plain-HTTP origin over a network gives neither.
- [x] Verify: `pnpm test:stack`, and `pnpm check`.
- [x] Commit, naming each removed test and what covers it.

### Phase 6: close

- [x] Each Phase 8 line in [audit-2026-12](../audit-2026-12.md) ticked with this plan's link.
- [x] Open the PR, review it into `docs/reviews/`, resolve the review
      ([review](../../reviews/done/test-duplication-2026-12-22.md)).

---

## Unknowns

- **A mock shared across files.** `vi.mock` is hoisted per file, and `went` is state the mock
  writes. Importing it from a shared module is how `$testing/router` works. If the hoisting
  refuses, each file declares the mock itself, built by a function from the shared module.
  _(Two modules: `app.fixture.ts` for `$app/*` and `went`, `process.fixture.ts` for the rest.
  Mocking from the fixture itself hangs, since it imports `Process.svelte`.)_
- **A Process test may be the only one of its wiring.** The completion tests in `Process` may be
  the only ones that see an answer reach the route sent. The rule keeps one per wiring. If a
  candidate turns out to be the only one, it stays, and the commit says why.
  _(The two "completes…" tests guarded nothing: they passed with completion cut. One
  `CandidateBrowser` test that tells completion from the walk replaced them.)_
- **A route test that looks like domain may be reading the body.** Examples are "files under the
  value a tag carries" and "routes from the template with the value". Each is narrowed to whether
  the value arrives, not dropped.
- **Whether `main.ts` hands the config's origin to the cookie is covered below full-stack.** If
  nothing else covers it, the two kept full-stack tests are what does. They stay whatever the
  count.
- **The audit's estimate of 600–1000 template lines may not hold.** It counted all four layers.
  The count is reported in the PR, and nothing is removed to reach it. _(About 150 lines.)_
- **Wall time.** Splitting lets Vitest run Process's files in parallel, but the pool's size may
  cap it. This is reported, not a goal. _(36 s to 29 s.)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

No behaviour changes, so there is no fix to revert. In its place, for each table that replaces
tests, break once the behaviour one of its rows guards and watch that row fail. For each removed
test, its covering test is named.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
