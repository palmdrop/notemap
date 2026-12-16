# The web shell's audit findings

**Date**: 2026-12-16
**Status**: Todo
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/capture.md`, `docs/specs/shell/row.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/actions.md`
**Closed**:

---

## Goal

> Every finding under "Found rewriting the web shell's specs" in
> [the audit](audit-2026-12.md#open-items) is fixed, or dropped with a reason here. Each fix has a
> test that fails with it reverted, and the spec says what is drawn.

The findings came from the agent rewriting the shell's specs. Two of them, the Cancel fall-through
and the manual command's `Done` label, belong to
[shell-follows-the-settled-design](shell-follows-the-settled-design.md) (#161), and this plan
assumes #161 has merged. Its changes to `Process.svelte`, `sending.svelte.ts`, `lib/refused.ts`
and `lib/notices.svelte.ts` come first.

Line numbers below are the audit's, from before #161. **Check each finding against the code before
acting on it.** A finding that no longer holds is ticked `[-]` with what was found.

---

## Tasks

- [ ] Rebase onto `main` with #161 in it, or create branch `agent/shell-audit-findings` from it

### Phase 1: what a row and a record say

Depends on nothing. Each item is a wording or a state that is drawn wrong.

- [ ] **A withdrawn record reads as delivered on a feed row.** `components/item/Routing.svelte`'s
      one-line form does not draw `withdrawn`, which the item page's form does (around line 131).
      The one-line form draws it with the same word and mark.
- [ ] **A pending record's page draws `nothing kept` under _as written_**
      (`components/record/Record.svelte` around 431–434, `Written.svelte` around 94–97). Nothing has
      been written yet, so nothing was kept. Draw what the record page says for pending elsewhere,
      or no _as written_ section at all. Pick whichever `row.md` and `routing.md` already describe;
      if neither does, leave the section out.
- [ ] **The destination and account forms label fields by schema name**
      (`settings/DestinationForm.svelte:180`, `settings/AccountForm.svelte:135-137`), and a
      destination's facts by raw key (`settings/Destination.svelte:307-310`). Use `labelFor` from
      `$lib/vocabulary`, as the template form does.
- [ ] **The capture box's empty-capture message is the raw constant `nothing to capture`**
      (`capture/Capture.svelte:520-526`). Say it in the words the capture page uses. Both come from
      one place, not two copies.
- [ ] Specs: `row.md` (withdrawn on the one-line form; a pending record's page), `settings.md`
      (labels), `capture.md` (the empty-capture words)
- [ ] Tests:
  - a withdrawn record's feed row says withdrawn;
  - a pending record's page draws no `nothing kept`;
  - each form labels a field by its `labelFor` label, not its schema name;
  - the box's empty-capture message matches the page's.
- [ ] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [ ] `git commit`

### Phase 2: the route page

Depends on #161, which reworks Cancel and Next in `Process.svelte`.

- [ ] **Leaving the route page by `[`/`]`, Next item, the menu, or back on the first step does
      not ask**, while × and `esc` do (`process/Process.svelte`, around 141–144 and 168–171). Every
      way out goes through the same ask. One guard serves them all; it is not copied into each.
- [ ] **The place step's `PathLine` takes the caret on a phone**, which raises the keyboard.
      `Where.svelte` passes `focus={!steps.onPhone}` to `DestinationLine`; `Place.svelte` does the
      same for `PathLine`, which may need the prop added.
- [ ] **The double-tap handler at `Process.svelte:245` runs only on a phone, in a pane drawn only
      when wide**, so it never runs. See Unknowns.
- [ ] Spec: `routing.md`, on leaving the page and on the caret on a phone
- [ ] Tests:
  - each way out asks while a decision is unsent (table-driven over the ways out);
  - the place line does not take the caret on a phone, and does when wide;
  - the double tap: per what is decided under Unknowns.
- [ ] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [ ] `git commit`

### Phase 3: capturing

Depends on nothing, but needs the developer's answer on the refused Edit first (Unknowns).

- [ ] **Notices raised by a drop on `/capture` reach no line.** Too many files, an unreadable one,
      or hidden files left out are raised, but `routes/+layout.svelte` draws the status line only
      on `/`, `/feed` and `/log`. Draw it on `/capture` too, unless that conflicts with what
      `shell.md` says the capture page is.
- [ ] **Edit on a refused capture restores the draft and goes to `/`** (`lib/refused.ts`, around
      94–95). On a phone the queue has no box, so the words show only once the + is pressed. Do
      what the developer decides (Unknowns).
- [ ] Specs: `shell.md` (where the status line is drawn), `capture.md` (Edit on a refused capture)
- [ ] Tests:
  - a drop on `/capture` that leaves out a hidden file shows the notice on the line;
  - Edit on a refused capture on a phone shows the restored words without a further press.
- [ ] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [ ] `git commit`

### Phase 4: working marks and the index view

Depends on nothing. The index item needs the developer's answer (Unknowns).

- [ ] **`Box` and `BarAction` draw the spinner as soon as `working` is set**
      (`primitives/blocks/Box.svelte`, `BarAction.svelte`), without the wait
      `primitives/marks/Asking.svelte` keeps (`SHOWN_AFTER`, 250ms). Both use that mark, or its
      constant. No second copy of the delay.
- [ ] **The index view says "Hold a row to select several."** (`queue/Queue.svelte`, around 614),
      but `queue/IndexLine.svelte` has no hold, so a phone cannot start a batch there. Do what the
      developer decides (Unknowns).
- [ ] Specs: `shell.md` (when a working mark shows), `actions.md` (starting a batch from the index)
- [ ] Tests:
  - neither `Box` nor `BarAction` draws the spinner before 250ms, and both do after (fake timers);
  - the index view: holding a line selects it, or the hint is gone, per the decision.
- [ ] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [ ] `git commit`

### Phase 5: housekeeping

Depends on Phases 1–4, which touch some of the same files.

- [ ] **The token gate's duration check skips `lib/`**: `tokens.test.ts` builds its file list
      from `components/`, `routes/` and `styles/`. Add `lib/`, and fix what it then finds.
- [ ] **Dead props:** `item/Row.svelte` `cached` and `foot`, and `queue/Queue.svelte` `beside`.
      Remove each one that no caller passes (`Queue` is drawn bare in `routes/+page.svelte` and its
      fixture), along with the branches it guards. Check every caller first.
- [ ] **Stale comments**, each checked against the code and fixed or removed:
  - `Rail.svelte`;
  - `Row.svelte:184`;
  - `Queue.svelte:428`;
  - `TagSet.svelte:85,108`;
  - `Gutter.svelte:2-5`;
  - `Stamp.svelte:20`;
  - `Storage.svelte`;
  - `Drained.svelte:10`;
  - `choosing.svelte.ts` `choose()`;
  - `PathLine.svelte` `refused()`;
  - `lib/path-line.ts` `continuationOf`;
  - the `esc` comment at `Item.test.ts:762-767`.

  The audit names the files but not what each comment gets wrong. A comment that is accurate
  stays, with a line in the commit saying so.
- [ ] Verify: `pnpm check` green
- [ ] `git commit`

### Closing

- [ ] `pnpm check` green
- [ ] Each finding in the audit's "Found rewriting the web shell's specs" list ticked or dropped,
      linking this plan
- [ ] Status Done, Closed set, plan moved to `done/`
- [ ] PR

---

## Unknowns

Three need the developer's answer before the phase that holds them. Ask; do not guess.

- **Edit on a refused capture, on a phone** (Phase 3). Recommended: go to `/capture`, which has
  a box, instead of `/`. Alternative: stay on `/` and open the box as the + does. Fallback if no
  answer comes: leave it, and mark the task dropped "awaiting a decision".
- **The index view's hold** (Phase 4). Recommended: `IndexLine` takes the same hold `Row` does,
  so a batch starts the same way in both views. Alternative: drop the hint from the index view.
  Fallback: drop the hint, since a hint for a gesture that does nothing is the bug.
- **The route page's double tap** (Phase 2). The handler edits the item's words. Either it was
  meant for the wide pane, where a double click would edit as it does on the item page, or it is
  left over. Recommended: remove it; the item page is where words are edited. Ask if the item
  page's own double tap, settled by #161, suggests otherwise.
- **Line numbers.** #161 moves code in `Process.svelte`, `refused.ts` and `notices.svelte.ts`.
  Find each finding by what it describes, not by its line.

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
