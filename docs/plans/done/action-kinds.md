# What a kind of action is, said once

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/log.md`, `docs/specs/client.md`
**Closed**: 2026-12-26

---

## Goal

> Which kinds are failures, which end a route and which are about a routing record is answered by
> `@notemap/client` alone, everything the web shell does with a kind is one exhaustive table in
> `apps/ui/src/lib/log/kinds.ts`, and no inline chain of kind literals is left in the UI's log,
> status line or record — with nothing a person sees changed.

Settled in a grilling session (2026-12-26):

- **The client owns the classification.** `@notemap/client` and `apps/ui` do not depend on
  `@notemap/core` and speak `/v1` only, and the client spec puts rules every shell needs in the
  client. New `packages/client/src/actions/kinds.ts`, exported from the client's index:
  - failure kinds, `delivery-failed`, `work-failed`, `work-abandoned`, with a predicate;
  - route endings, `routed`, `delivery-cancelled`, `work-abandoned`, with a predicate: a pure kind
    set. `delivery-failed` no longer ends a route — core logs `work-abandoned` in the same
    transaction whenever it gives up (`packages/core/src/pool/work.ts`, `concluded`), and has since
    the first release, so the abandon closes the route (not as landed: the fallback under
    Unknowns was taken);
  - routing kinds, `routed`, `delivery-failed`, `delivery-cancelled`, `delivery-withdrawn`,
    `delivery-reinstated`, with a predicate;
  - the failure code the pool tries again (`unreachable`, core's `DELIVERY_FAILURE.unreachable`),
    with a predicate over an action's failure detail, replacing the UI's `RETRIED`.
  Each set is a tuple `as const satisfies readonly ActionKind[]` plus one predicate.
- **The daemon keeps its own `WARNINGS`** (`apps/daemon/src/log/actions.ts`): the host's side of the
  wire. Untouched.
- **A `delivery-failed`'s notice keeps its wording**: retrying when its code is the retried one,
  rejected otherwise (`docs/specs/shell.md`, "A failure says whether it is over"). What changes is
  only which entry closes the route and counts as a batch's failed ending: the `work-abandoned`
  beside it. Where that moves a notice, a count, or a firing's closing by even one poll, stop and
  report rather than ship a visible change.
- **One exhaustive table in `lib/log/kinds.ts`**, `satisfies Record<ActionKind, …>`, one entry per
  kind: its word on a row (where not the default), its fact, whether it is said as a notice, and its
  log view (absent = not drawn). It replaces `FACTS` and `known` (`lib/log/actions.ts`), `SAID`
  (`lib/log/action-log.ts`), `UNDRAWN`/`drawable` and the word map (`kinds.ts`). The unbuilt kinds
  (`suggestion-*`, `artifact-*`, `enrichment-requested`, `delivery-held` where it has no fact) get
  an explicit entry whose fact is the flattened detail — the behaviour they have today.
- **`VIEWS` and the drawn check are derived from the table**; `views.ts`'s `Covering` type goes. A
  test pins the routing view to the client's routing kinds. View order and each view's kinds stay
  what they are now (the URL carries kinds).
- **Every inline literal chain asks the client or the table**: `LogRow.svelte` (the five-way routing
  check, the failure accent), `Record.svelte:330` (the endings that left no record: the route
  endings without `routed`), `StatusLine.svelte`, `action-log.ts`'s `ENDS` and `retried`, `actions.ts`'s
  `FAILURES`. Comparisons against one kind for its own wording (`=== "routed"` to say `manual`)
  stay.
- **Out of scope**: `packages/client/src/state/catching-up.ts`'s sets, which say what to read again,
  not what a kind is.

---

## Tasks

### Phase 1 — the client's classification

- [x] Branch `agent/action-kinds` from `main`
- [x] `packages/client/src/actions/kinds.ts` and its test; exported from the client
- [x] `docs/specs/client.md` names what the client says about a kind
- [x] `pnpm check`; commit

Verify: `pnpm --filter @notemap/client test` green; the test names each set's members.

### Phase 2 — the UI reads it, and one table

Depends on phase 1.

- [x] Table in `lib/log/kinds.ts`; `actions.ts`, `action-log.ts`, `views.ts`, `groups.ts` read it
- [x] `action-log.ts` closes and ends a route on the client's endings; `retried` reads the client's
      predicate; `RETRIED` goes
- [x] `LogRow.svelte`, `Record.svelte`, `StatusLine.svelte`, `BatchEntry.svelte` and any other
      site `rg -n '"(routed|delivery-[a-z]+|work-[a-z]+)"' apps/ui/src --glob '!*.test.ts'` finds
      ask the client or the table
- [x] Tests: the table covers every kind (by type); routing view equals the client's routing kinds;
      a final failure followed by its abandon closes the firing and counts one failed ending, not
      two (`action-log.test.ts`, `batch-log.test.ts`); existing suites unchanged
- [x] `docs/specs/shell.md` and `docs/specs/shell/log.md` describe the endings as they now are, if
      their wording names `delivery-failed` as what ends a route
- [x] `pnpm check`; commit

Verify: `pnpm check` green; the `rg` above finds only single-kind wording comparisons; the UI
log, status line and batch suites pass with assertions unchanged.

---

## Unknowns

- Whether a batch or a firing counts the final `delivery-failed` and its `work-abandoned` as one
  ending today by record, or relies on `delivery-failed` arriving first. Fallback: if moving the
  ending to the abandon changes a count or a notice anyone sees, keep `delivery-failed` in the
  endings with the retried predicate beside it, and say so in the PR. **Taken.** The daemon also
  retries `delivery-unprepared`, whose `delivery-failed` has no abandon beside it, so a pure kind
  set left that route in flight beside a `Rejected` notice. `ROUTE_ENDINGS` keeps
  `delivery-failed`, and `endsRoute(action)` leaves out one with the retried code.
- Whether the client's `ActionKind` (generated from `/v1`) lists every kind core's `ACTION_KINDS`
  does. Fallback: it is what the UI already types against; the exhaustive table follows it.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
