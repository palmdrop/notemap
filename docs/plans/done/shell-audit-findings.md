# The web shell's audit findings

**Date**: 2026-12-16
**Status**: Done
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/capture.md`, `docs/specs/shell/row.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/settings.md`, `docs/specs/shell/actions.md`, `docs/specs/client.md` (Phase 6, if the client changes)
**Closed**: 2026-12-16

---

## Goal

> Every finding under "Found rewriting the web shell's specs" in
> [the audit](../audit-2026-12.md#open-items) is fixed, or dropped with a reason here, and an edit
> saved while its item is being routed always lands the person on their own words. Each fix has a
> test that fails with it reverted, and the spec says what is drawn.

The findings came from the agent rewriting the shell's specs. Two of them, the Cancel fall-through
and the manual command's `Done` label, belong to
[shell-follows-the-settled-design](shell-follows-the-settled-design.md) (#161), merged
before this plan starts. Its changes to `Process.svelte`, `sending.svelte.ts`, `lib/refused.ts`
and `lib/notices.svelte.ts` come first.

Line numbers below are the audit's, from before #161. **Check each finding against the code before
acting on it.** A finding that no longer holds is ticked `[-]` with what was found.

---

## Tasks

- [x] Branch `agent/shell-audit-findings`, on `main` with #161 in it _(2026-12-16)_

### Phase 1: what a row and a record say

Depends on nothing. Each item is a wording or a state that is drawn wrong.

- [x] **A withdrawn record reads as delivered on a feed row.** `components/item/Routing.svelte`'s
      one-line form does not draw `withdrawn`, which the item page's form does (around line 131).
      The one-line form draws it with the same word and mark.
- [x] **A pending record's page draws `nothing kept` under _as written_**
      (`components/record/Record.svelte` around 431–434, `Written.svelte` around 94–97). Nothing has
      been written yet, so nothing was kept. Draw what the record page says for pending elsewhere,
      or no _as written_ section at all. Pick whichever `row.md` and `routing.md` already describe;
      if neither does, leave the section out.
- [x] **The destination and account forms label fields by schema name**
      (`settings/DestinationForm.svelte:180`, `settings/AccountForm.svelte:135-137`), and a
      destination's facts by raw key (`settings/Destination.svelte:307-310`). Use `labelFor` from
      `$lib/vocabulary`, as the template form does.
- [x] **The capture box's empty-capture message is the raw constant `nothing to capture`**
      (`capture/Capture.svelte:520-526`). Say it in the words the capture page uses. Both come from
      one place, not two copies.
- [x] Specs: `row.md` (withdrawn on the one-line form; a pending record's page), `settings.md`
      (labels), `capture.md` (the empty-capture words)
- [x] Tests:
  - a withdrawn record's feed row says withdrawn;
  - a pending record's page draws no `nothing kept`;
  - each form labels a field by its `labelFor` label, not its schema name;
  - the box's empty-capture message matches the page's.
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [x] `git commit`

### Phase 2: the route page

Depends on #161, which reworks Cancel and Next in `Process.svelte`.

- [x] **Leaving the route page by `[`/`]`, Next item, the menu, or back on the first step does
      not ask**, while × and `esc` do (`process/Process.svelte`, around 141–144 and 168–171). Every
      way out goes through the same ask. One guard serves them all; it is not copied into each.
- [x] **The place step's `PathLine` takes the caret on a phone**, which raises the keyboard.
      `Where.svelte` passes `focus={!steps.onPhone}` to `DestinationLine`; `Place.svelte` does the
      same for `PathLine`, which may need the prop added.
- [x] **The double-tap handler at `Process.svelte:245` runs only on a phone, in a pane drawn only
      when wide**, so it never runs. Remove it (decided 2026-12-16): the item page is where words
      are edited.
- [x] Spec: `routing.md`, on leaving the page and on the caret on a phone
- [x] Tests:
  - each way out asks while a decision is unsent (table-driven over the ways out);
  - the place line does not take the caret on a phone, and does when wide;
  - no double tap on the route page edits the words.
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [x] `git commit`

### Phase 3: capturing

Depends on nothing.

- [x] **Notices raised by a drop on `/capture` reach no line.** Too many files, an unreadable one,
      or hidden files left out are raised, but `routes/+layout.svelte` draws the status line only
      on `/`, `/feed` and `/log`. Draw it on `/capture` too, unless that conflicts with what
      `shell.md` says the capture page is.
      _It conflicts: `shell.md` says a page with a docked bar has no status line and speaks on the
      line over its bar. The drop's notices are kept in the notices as before and also said on the
      capture page's own line, through the receiver (`tell` on `Receiver`)._
- [x] **Edit on a refused capture restores the draft and goes to `/`** (`lib/refused.ts`, around
      94–95). On a phone the queue has no box, so the words show only once the + is pressed. Go to
      `/capture` instead (decided 2026-12-16), where the box is, on every width, unless the capture
      page and the queue's box do not share the draft; then on a phone only, and say why in the
      spec.
      _They share one draft (`lib/draft.ts`), so `/capture` at every width._
- [x] Specs: `shell.md` (where the status line is drawn), `capture.md` (Edit on a refused capture)
- [x] Tests:
  - a drop on `/capture` that leaves out a hidden file shows the notice on the line;
  - Edit on a refused capture on a phone shows the restored words without a further press.
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [x] `git commit`

### Phase 4: working marks and the index view

Depends on nothing.

- [x] **`Box` and `BarAction` draw the spinner as soon as `working` is set**
      (`primitives/blocks/Box.svelte`, `BarAction.svelte`), without the wait
      `primitives/marks/Asking.svelte` keeps (`SHOWN_AFTER`, 250ms). Both use that mark, or its
      constant. No second copy of the delay.
- [x] **The index view says "Hold a row to select several."** (`queue/Queue.svelte`, around 614),
      but `queue/IndexLine.svelte` has no hold, so a phone cannot start a batch there. `IndexLine`
      takes the same hold `Row` does (decided 2026-12-16), through the gesture `Row` already uses,
      not a copy of it.
- [x] Specs: `shell.md` (when a working mark shows), `actions.md` (starting a batch from the index)
- [x] Tests:
  - neither `Box` nor `BarAction` draws the spinner before 250ms, and both do after (fake timers);
  - holding an index line selects it, and a second hold adds to the selection, as on a row.
- [x] Verify: `pnpm --filter @notemap/ui test` green; each new test fails with its change reverted
- [x] `git commit`

### Phase 5: editing an item while it is being routed

Depends on nothing. Diagnose before fixing. The target behaviour below was agreed with the
developer on 2026-12-16.

Reported by the developer, 2026-12-16: edit an item that is being routed and save, and you are
sometimes returned to the old, unrevised item. Sometimes, once the route goes through, you are
forwarded from the open item to the revision instead. Which one happens is not predictable.

What the code shows so far. An item inside its window is amended in place
([core.md](../../specs/core.md#editing), ADR 53), but once its delivery is claimed it is sealed, and
the same edit makes a revision: a new item. The client draws every edit as an amendment
(`packages/client/src/outbox/kinds/edit.ts`, `apply`). When the pool answers with a revision, the
settlement takes that guess back and adds the revision (`revised(...)`). The page is still on the
old id, so it now shows the old words. The window can close between opening the edit and saving
it, or between saving and the operation reaching the pool (the outbox). The edit bar's `Sealed:
saving makes a revision` line (`EditBar.svelte`) reads `editable(item)`, which does not change
while the edit is open unless the item is re-read. What forwards the page to the revision has not
been found.

- [x] **Reproduce both outcomes** in a test: an item in its window, opened for edit; the window
      closes and the delivery is claimed; then save. Once with the pool amending, once revising.
      Also a route that lands while the edit is open. Find what forwards the page to the
      revision. Write what was found here before changing anything.

      _Found, 2026-12-16. **Back to the old words** reproduces every time the pool answers
      `revised`: the client draws the edit as an amendment, the settlement reverts that guess on
      the old id and adds the revision, and the item page, still on the old id, draws the old words
      (`Item.test.ts`, "a save the pool makes a revision of…"). Whether the pool amends or revises
      turns on whether the delivery was claimed before the edit's transaction, which is the
      unpredictability. Separately, the edit bar's sealed line read `editable(item)`, which is
      `unprocessed`: any routed item read as sealed, including one still in its window that the
      pool amends in place. **The forwarding to the revision was not found**: nothing in the UI or
      the client navigates on `revisedInto`, and no test makes it happen. Nothing is removed for
      it; the page now follows the words deliberately, which a staged branch can confirm._
- [x] **The page follows the words**: when a save lands as a revision, the item page moves to the
      revision and the status line says the words were saved as a revision, and that what was
      routed stays as it was. When it lands as an amendment, the page stays. Nothing else moves the
      page; whatever forwards it now, found above, goes.
      _The item page has no status line (`shell.md`), so the revision's bar says it, as Manual's
      next item does, and the notice is kept in the notices. Nothing forwarding was found to
      remove._
- [x] **The edit bar says it as it happens**: while an edit is open, the bar's sealed line appears
      the moment the item is sealed, not only when the edit was opened sealed.
- [x] **A save that has not reached the pool yet** (offline, queued in the outbox): the page shows
      the guess, and follows to the revision when the answer comes, if it is still on that item.
      It does not move a person who has gone elsewhere.
- [x] Specs: `row.md` (editing a sealed item, and the save that becomes a revision), `routing.md`
      (editing inside the window), `client.md` if the client's settlement changes _(it did not: the shell reads the settlement through
      `revisedInto` and the outbox)_
- [x] Tests:
  - save after the window closed: the page shows the revision with the new words, and the line
    says so;
  - save inside the window: the page stays, amended;
  - the window closing while the edit is open shows the sealed line;
  - a queued save answered as a revision follows only if the page is still on the item.
- [x] Verify: `pnpm --filter @notemap/ui test` and `pnpm --filter @notemap/client test` green; if
      the client or its settlement changed, `pnpm test:stack`; each new test fails with its change
      reverted
- [x] `git commit`

### Phase 6: housekeeping

Depends on Phases 1–5, which touch some of the same files.

- [x] **The token gate's duration check skips `lib/`**: `tokens.test.ts` builds its file list
      from `components/`, `routes/` and `styles/`. Add `lib/`, and fix what it then finds.
- [x] **Dead props:** `item/Row.svelte` `cached` and `foot`, and `queue/Queue.svelte` `beside`.
      Remove each one that no caller passes (`Queue` is drawn bare in `routes/+page.svelte` and its
      fixture), along with the branches it guards. Check every caller first.
- [x] **Stale comments**, each checked against the code and fixed or removed:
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

  _Done 2026-12-16. Fixed: `Rail` (no box edges drawn; its dead `gap` prop went too), `Queue`
  (the row does not draw the key commands), `TagSet` (a filtered tag is edged, not underlined;
  the `+` is not the selected row's alone), `Gutter` (it draws nothing), `Stamp` (no gutter shows
  a mark), `Storage` (the grid comment named columns it no longer has; a held measurement draws
  the total before a walk lands), `Drained` (the pool counts the queue), `choose()` (it decides
  Discard and Manual too), `PathLine` `refused()` (the route page opens offline), `ghostFor` and
  `continuationOf` (remembered places are no longer listed), and the `esc` comment (going back
  is the header's). Kept, accurate: `Row.svelte`'s editable-shape comment. Found and not removed:
  `Row`'s `surface: "item"` is passed by no caller, and `continuing` in `lib/path-line.ts` is used
  only by its tests._
- [x] Verify: `pnpm check` green
- [x] `git commit`

### Closing

- [x] `pnpm check` green
- [x] Each finding in the audit's "Found rewriting the web shell's specs" list ticked or dropped,
      linking this plan
- [x] Status Done, Closed set, plan moved to `done/`
- [x] PR

---

## Unknowns

- **Where an edit saved while routing should land** (Phase 5). Agreed: the page follows the
  words, as Phase 5 says. If the reproduction shows a cause that makes that design wrong, raise it
  rather than bend the design.
- **The forwarding to the revision** (Phase 5). Not found by reading the code. If the
  reproduction cannot make it happen, stage the branch and ask the developer to show it.
- **Edit on a refused capture** (Phase 3). Decided: `/capture`. If the capture page and the
  queue's box do not share one draft, that changes the task, as it says.
- **Line numbers.** #161 moves code in `Process.svelte`, `refused.ts` and `notices.svelte.ts`.
  Find each finding by what it describes, not by its line.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Phases 1–4 and 6 are the shell's alone (`apps/ui`) and need no `pnpm test:stack`. Phase 5 may
change the client's settlement of an edit, and runs it if so.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
