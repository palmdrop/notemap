# What staging found in the shell

**Date**: 2026-12-22
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/row.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/log.md`, `docs/specs/shell/settings.md`
**Closed**: 2026-12-22

---

## Goal

> The seven web-shell findings from staging folder-kinds-deliver-alike, client-split and ui-split,
> listed in [audit-2026-12](../audit-2026-12.md), are fixed as the developer confirmed them on
> 2026-12-22, each with a test that fails when its fix is reverted.

Every one of these is the same on `main`. All of the work is in `apps/ui` and the shell specs.
Nothing changes in `/v1`, the client or core, and nothing stored changes.

---

## Tasks

### Phase 1: the list and its marks

Depends on nothing. These four touch the listing (`components/list/listing.svelte.ts`,
`lib/list/held.ts`) and marking (`lib/batch/marking.svelte.ts`), so they land together.

- [x] _(2026-12-22)_ Create branch `agent/shell-staging-findings`
- [x] _(2026-12-22)_ **A batch holds nothing.** Rows a batch acts on move at once, the selected one included. The
      hold of `row.md` ("The selected row is held until the selection leaves it") is for work on a
      single row. Today two marked rows discarded together leave the selected one where it stood.
      Tests, on the queue and on the feed: a batch discard of two marked rows, one of them the
      selected one, takes both off at once. A single `D` on the selected row still holds it.
- [x] _(2026-12-22)_ **A hold marks the held row alone.** `marking.svelte.ts:103` carries the selected row into
      the marks when marking starts. That stays for a `mod`-click and goes for a hold, on a row
      (`Row.svelte:245`) and on an index line (`IndexLine.svelte:69`). Tests: with one row
      selected, holding another marks only that one. A `mod`-click on it marks both.
- [x] _(2026-12-22)_ **Coming back from an item puts the selection back.** Each surface, the queue and the feed,
      keeps its selected row in memory, as the queue's `seen` does, and puts it back on a
      `cameBack()` arrival. Reading `?selected=` (`Queue.svelte`) goes, since nothing has
      written it since #130. Any other arrival starts with nothing selected, as `shell.md` says
      it starts at the top. Tests, on the queue and on the feed: select a row, `o`, `esc`. The row
      is selected and `j` walks on from it. Arriving from the drawer selects nothing.
- [x] _(2026-12-22)_ **The index view draws search terms bold.** `List.svelte:112` hands the terms to the row
      only. `IndexLine` takes them too and marks them the way a row does. Test: a search on the
      index view marks the term on the line and nowhere else on it.
- [x] _(2026-12-22)_ Specs: `row.md`'s hold paragraph (`:144`) says a batch holds nothing. `row.md`'s search
      paragraph (`:290`) says the index line is marked, where it now says it is not.
      `actions.md:155` says a hold marks only the held row and a `mod`-click carries the
      selection. `shell.md:97` says a list come back to has its selection back.
- [x] _(2026-12-22)_ Verify: `pnpm --filter @notemap/ui test`. Revert each fix and watch its test fail.
- [x] _(2026-12-22)_ Commit

### Phase 2: `r` opens the quick route

Depends on nothing.

- [x] _(2026-12-22)_ `process` is bound to `r`, and `enter` still opens the quick route (`lib/command/bindings.ts:9`).
      `p` is freed. Check that nothing else takes `r` on any surface, in the bindings table and in
      any component that listens for keys itself. Tests: `r` on a selected row opens the quick
      route, and `p` does nothing.
- [x] _(2026-12-22)_ Specs: `routing.md:29`, `row.md:80` and `row.md:189` say `r`. Whatever else names the key,
      found by grep across `docs/specs/` and `apps/ui/src/` (hints, the keys help), changes too.
- [x] _(2026-12-22)_ Verify: `pnpm --filter @notemap/ui test`, and `grep -rn '"p"' apps/ui/src/lib/command`
      finds nothing for `process`.
- [x] _(2026-12-22)_ Commit

### Phase 3: a failed delivery's log entry

Depends on nothing.

- [x] _(2026-12-22)_ `LogRow.svelte:89` builds a `delivery-failed` entry's record as `pending`, so
      `lib/routing/routing.ts:116` draws a spinner on it forever. Instead the line draws no
      spinner and says `failed` where the spinner would be. The record's page still says how it
      stands now. This is a UI change only: core records nothing new. Test: a `delivery-failed`
      row draws no spinner and reads `failed`. A failed entry never reads its record (only a
      delivered one does), so there is no held-record case to test.
- [x] _(2026-12-22)_ Spec: `log.md`'s routing-kind paragraph (`:53`–`:62`) says what a `delivery-failed` line
      draws.
- [x] _(2026-12-22)_ Verify: `pnpm --filter @notemap/ui test`. Revert the fix and watch the test fail.
- [x] _(2026-12-22)_ Commit

### Phase 4: a destination whose check is rejected

Depends on nothing. Read the unknown below first.

- [x] _(2026-12-22)_ Settings draws a `rejected` probe apart from `unreachable`
      (`lib/destinations/destination-state.ts:34-35`). `unreachable` keeps `unavailable`, and
      `rejected` gets its own word, with the probe's words as its reason. Tests: the two read
      differently in the destination list and on the destination's page.
- [x] _(2026-12-22)_ Saving a destination, new or edited, whose probe answers `rejected` asks, with the
      probe's words, once saved: Change it or Keep it (`components/settings/DestinationForm.svelte`).
      A probe that answers `unreachable`, or one that cannot be made, does not ask. Routing stays
      ungated: the route picker is unchanged. Tests: a save whose probe is `rejected` asks, Keep it
      leaves, and Change it then Save changes what was made rather than making another. A save whose probe is `unreachable` does not ask.
- [x] _(2026-12-22)_ Spec: `settings.md`'s words paragraph (`:74`), the destination form, and the behaviour list
      (`:272`).
- [x] _(2026-12-22)_ Verify: `pnpm --filter @notemap/ui test`.
- [x] _(2026-12-22)_ The same save against a staged WebDAV destination whose root is missing (`agent stage`)
- [x] _(2026-12-22)_ Commit

### Phase 5: close

Depends on Phases 1–4.

- [x] _(2026-12-22)_ `pnpm check`
- [x] _(2026-12-22)_ Each audit line in [audit-2026-12](../audit-2026-12.md) ticked with this plan's link
- [x] _(2026-12-22)_ Open the PR, review it into `docs/reviews/`, resolve the review _([review](../../reviews/done/shell-staging-findings-2026-12-22.md))_

---

## Unknowns

- **The probe needs a saved destination.** `GET /v1/destinations/{id}/probe` takes an id, so a
  new destination's configuration cannot be probed before it exists. _Settled 2026-12-22: save,
  then probe._ On `rejected` the form stays open and shows the probe's words, offering **Keep it**
  or **Change it**. The destination is saved either way, which is what happens today without the
  question. No `/v1` route probes a configuration that is not saved.
- **The word for `rejected`.** _Settled 2026-12-22: `misconfigured`._
- **`r` may be taken.** Phase 2 starts by checking. If something takes `r`, stop and ask before
  rebinding either key.
- **Selection kept in memory and the hold.** _Settled in Phase 1: a row put back as selected is
  held where it stood, as it would have been had the person not left. That is what the
  `?selected=` reading did, and its test carries over._
- **The wide row's circle.** `actions.md` says a press on it "marks the row". It now marks that
  row alone, as a hold does, since it points at one row as a hold does. `mod`-click alone carries
  the selection.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Every test must fail with its fix reverted. Check that before each commit.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
