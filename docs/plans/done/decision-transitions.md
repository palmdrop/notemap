# The route page's Decision owns its transitions

**Date**: 2026-12-26
**Status**: Done
**Spec**: `docs/specs/shell/routing.md`
**Closed**: 2026-12-26

---

## Goal

> Nothing outside `apps/ui/src/components/process/decision.svelte.ts` assigns the route a
> decision holds — an outside write is a type error — and a template's resolve or a destination's
> description that arrives after the person picked something else changes nothing.

Settled in a grilling session (2026-12-26):

- The ten held fields (`applied`, `resolved`, `chosen`, `described`, `capability`, `args`,
  `places`, `forecast`, `placing`, `before`) become one private record, `#held = $state<Held>`,
  exposed as `get held(): Readonly<Held>` with `args` typed readonly as well. Readers say
  `decision.held.chosen`. `Sent`, `NOTHING`, `hold()` and `restore()` collapse onto it: a snapshot
  out, an assignment in.
- Transitions are synchronous methods on `Decision`: taking a template, its resolve arriving,
  settling on a destination (`settle`, which exists), its description arriving, a refusal, picking
  how, giving a field (`give`, which exists), unpinning the place, the place's forecast. Names
  are the implementer's to choose in the file's existing style; one method per thing that happens.
  `choosing.svelte.ts` keeps every client call and reports results in.
- A resolve or a description carries the template's or destination's id, and does nothing unless
  that one is still the one held. It says whether it applied, and `Choosing` stops its chain when
  it did not.
- UI-only state stays public fields: `said`, `busy`, `typed`, `editing`, `opened`, `words`,
  `wordsSent`, `refusing` (written through a transition where a refusal is the event).
- `Control.svelte`'s `bind:value={decision.args[...]}` becomes a value with `oninput` calling
  `give`. `Check.svelte`'s `bind:value={decision.words}` stays.
- The class keeps its name. `CONTEXT.md`'s **Decision** is a suggestion's resolution; add a line
  there telling the route page's `Decision` (the shell's draft of a route) apart from it.

---

## Tasks

### Phase 1 — the held record and its transitions

- [x] Branch `agent/decision-transitions` from `main`
- [x] `Held` record, `#held`, `get held()`; `hold`/`restore`/`release` over it; `Sent` and
      `NOTHING` folded in
- [x] Transition methods; every outside assignment in `choosing.svelte.ts`, `steps.svelte.ts`,
      `sending.svelte.ts`, `How.svelte`, `Place.svelte`, `Control.svelte` goes through one
- [x] Readers across `components/process/` (and anywhere else `rg 'decision\.'` finds) read
      `decision.held.*`
- [x] Stale guards on the resolve and the description
- [x] `decision.svelte.test.ts` beside it, under `$effect.root` (see
      `lib/routing/firings.svelte.test.ts` for the pattern): each transition and what it resets,
      the stale guards, hold/restore round trip, `request()` untouched vs corrected
- [x] A DOM test in the matching `Process.*.test.ts` for the race: take a template, pick a
      destination before the resolve lands, the destination stays. Fails with the guard reverted.
- [x] `CONTEXT.md` line; `docs/specs/shell/routing.md` says a late answer is dropped
- [x] `pnpm check`; commit

Verify: `pnpm check` green; `rg -n 'decision\.(applied|resolved|chosen|described|capability|args|places|forecast|placing|before) *=' apps/ui/src` finds nothing; the existing `Process.*.test.ts` suites pass unchanged apart from reads that moved to `held`.

### Where it landed apart from the above

- A resolve names the **taking** `take` hands back, not the template's id: one template taken, let
  go and taken again would otherwise let the first answer through. A template's refusal names it
  too. A description still names its destination.
- Folding a taken template's form read-only is a transition of its own, `pin`, after the
  description lands, as main did it. Folding it inside `describe` is the cleaner shape, but six
  `Process.attachments`/`Process.templates` tests pass only by acting on the form in the frames
  between the two, which no person can reach; changing that rewrites their assertions, and is left
  for its own plan.

---

## Unknowns

- Whether a held field is mutated in place somewhere (`decision.args[x] = …`, `opened.place = …`
  on a held object). Fallback: the type error finds it; route it through `give` or a transition.
- Whether `$state` on one record changes effect granularity enough to re-run the remembered-places
  effect more often. Fallback: read the fields it depends on into locals as it does now
  (`const { chosen, capability, line } = this`), which keeps the dependency per field.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The DOM suites (`Process.*.test.ts`) are the check that nothing visible changed: do not rewrite
their assertions, only the reads that moved.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
