# The shell follows the settled design

**Date**: 2026-12-15
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/row.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/log.md`, `docs/specs/shell/actions.md`
**Closed**: 2026-12-15

---

## Goal

> The six places where the web shell disagreed with `docs/design/mobile/DECISIONS.md` and ADRs
> 71–76, and the developer chose the design on 2026-12-15, are drawn as decided. Each has a test
> that fails with its change reverted, and the spec says what is drawn.

The decisions are listed in [the audit's Phase 9](../audit-2026-12.md#phase-9-needs-a-decision). The
fourteen settled in the code's favour were recorded as ADR amendments, DECISIONS.md and spec edits
in PR #160. This plan covers the six settled in the design's favour.

---

## Tasks

- [x] Create branch `agent/shell-follows-the-settled-design` _(2026-12-15)_

### Phase 1: words and order (4, 5)

Depends on nothing. Small and independent.

- [x] **The item page draws tags before record lines**, as a row does: words, tags, then where it
      went (`components/item/Item.svelte`, around 229–296, and its comment at 233). ADR 73's
      amendment settles the order. _(2026-12-15)_
- [x] **Manual everywhere**:
  - the log draws a manual mark's entry as `manual`, not `done` (`components/log/LogRow.svelte:47-50`);
  - its cancellation reads `manual undone` rather than `undone` (`LogRow.svelte:138-141, 167-170`,
    `lib/said.ts:78`);
  - the manual command's label is `Manual` (`lib/command/item.ts:83`). _(2026-12-15)_
- [x] Specs:
  - `row.md` states the body's order (route in its window, rejected line, state word, tags, record
    lines) for the row and the item;
  - `log.md` names the manual mark's words. _(2026-12-15)_
- [x] Tests:
  - the item draws its tags above its first record line;
  - a manual mark's log row and its cancellation read `manual` and `manual undone`;
  - the command's label is Manual. _(2026-12-15)_
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted _(2026-12-15)_
- [x] `git commit` _(2026-12-15)_

### Phase 2: the route page's Next and Cancel (12, 13)

Depends on nothing. Both are in `components/process/`.

- [x] **Next only where something is typed**: on a question's typed answer, the place line, and a
      how step holding a typed field; a step only picked from draws none
      (`Process.svelte:335-385`, `steps.svelte.ts`). The steps already know each field's kind;
      what makes a how step "typed" is decided from that, not from the step's name.
      Decided by the developer 2026-12-15, a how step never holding a typed field: Next is on a
      step where something is typed or that holds more than one choice (a how step, a place step
      with more than one field); a step with a single pick moves on as it is picked. On 2026-12-16
      the developer added that a single-pick step draws Next once it holds a value, a default or a
      pick, so a step already answered can be moved past. _(2026-12-15)_
- [x] **Cancel inside the window goes back into the steps**: Cancel on the routed state, while the
      window is open, calls the route off and returns to the check with the decision intact, so it
      can be changed and routed again (`Process.svelte:323`, `process/sending.svelte.ts`
      `takeBack`). This also removes the audit's bug where the state row fell through to `Sending
      to X` after Cancel (`sending.svelte.ts:136-139`). _(2026-12-15)_
- [x] Cancel offered while the pool retries (after the window) still only calls the route off: the
      decision has reached the pool and there is no step to go back to. Its state row then says
      `Routing cancelled` rather than falling through to `Sending to X`. _(2026-12-15)_
- [x] Spec: `routing.md`, the bar on each step and what Cancel does _(2026-12-15)_
- [x] Tests:
  - a picked-only step draws no Next, and a typed one does;
  - Cancel in the window lands on the check with every fact as it was, and Route sends again;
  - Cancel while retrying stays on the routed state. _(2026-12-15)_
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted _(2026-12-15)_
- [x] `git commit` _(2026-12-15)_

### Phase 3: link previews and `copied` (18, 19)

Depends on nothing.

- [x] **A link preview is a link on the item and the route page, and not on a row**
      (`components/unfurl/Unfurl.svelte:83-84`): the surface that draws it says which. It follows
      only `http`/`https`, as every link in a capture does. _(2026-12-15)_
- [x] **`copied` is said on the status line and not kept**: it shows as the line's passing message
      and does not enter the session's notices (`lib/command/item.ts:42`, `lib/refused.ts:107`).
      `lib/notices.svelte.ts` has no notion of a notice that is not kept, so one is added there
      rather than special-cased in the line. _(2026-12-15)_
- [x] Spec: `shell.md`, under Content (the unfurl block) and under the status line and notices _(2026-12-15)_
- [x] Tests:
  - the preview is an anchor on the item and route page, and none on a row;
  - copying shows `copied` on the line, and the notices panel does not list it. _(2026-12-15)_
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted _(2026-12-15)_
- [x] `git commit` _(2026-12-15)_

### Closing

- [x] `pnpm check` green _(2026-12-15)_
- [x] The audit's Phase 9 items 4, 5, 12, 13, 18 and 19 ticked and linked here; the audit's open
      items for the Cancel fall-through and the manual command's `Done` label ticked _(2026-12-15)_
- [x] Status Done, Closed set, plan moved to `done/` _(2026-12-15)_
- [x] PR _(2026-12-15)_

---

## Unknowns

- **Cancel when the route page is not where the route was made.** A route made on the quick sheet
  or by a trigger tag has no steps to return to. Only a route made on this page, and still on it,
  goes back into the steps. Elsewhere Cancel calls it off as it does now. Fallback, if the page
  cannot tell where a route was made: Cancel goes back into the steps only while the page holds
  the decision it sent.
  _Resolved 2026-12-15 from the code: the route page offers Cancel only for the route it made
  itself (`Sending.#made`), and goes back into the steps only while its routed state for that
  route is drawn, which holds the decision as it was sent. Route it somewhere else too lets go of
  it._
- **A link preview on the item page and the double tap that edits the words.** The preview sits
  under the words. If a tap on it competes with the edit gesture on a phone, the link wins only on
  the preview itself. Settle this in the browser on staging before the test is written.
  _Resolved 2026-12-15 from the code, not yet on a phone: the double tap's handler (`doubled` in
  `lib/pick.ts`) already passes over a press inside an anchor, as it does for a link in the words,
  so a double tap on the preview is the link's and one elsewhere on the words still edits. Tested
  in jsdom; the staging check on a phone has not been made._
- **What counts as typed in a how step.** A how step can hold a mix of fields. Next is drawn if
  any field is typed. If that reads wrong in use, raise it rather than guess further.
  _Resolved 2026-12-15 by the developer: a how step holds only picks, so Next follows from how many
  choices a step holds, as Phase 2's first task says._

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Every change here is the shell's alone (`apps/ui`). Nothing crosses into `@notemap/client` or
`/v1`, so `pnpm test:stack` is not needed.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
