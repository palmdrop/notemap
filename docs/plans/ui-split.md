# UI split

**Date**: 2026-12-17
**Status**: Todo
**Spec**: `docs/specs/shell.md`
**Closed**:

---

## Goal

> Queue and Feed draw their lists through one shared piece, `TagSet.svelte` is split along the
> concerns it mixes, `Queue.test.ts` is table-driven where cases differ only by input, and
> `apps/ui/src/lib/` is grouped into folders. A person using the shell notices no difference.

The last of four plans for Phase 6 of [audit-2026-12](audit-2026-12.md), after
[client-split](done/client-split.md). It also takes Phase 7's `Row.svelte` item and Phase 8's
`Queue.test.ts` item, which the Queue/Feed change rewrites anyway.

---

## Where it stands

- `components/queue/Queue.svelte` (700 lines) and `components/feed/Feed.svelte` (498) each hold
  their own list logic. The audit reports the overlap, and the implementer maps it before
  extracting anything. Their tests are 3,935 and 1,057 lines.
- `components/primitives/controls/TagSet.svelte` is 917 lines.
- `components/item/Row.svelte:110` runs `notices.history.findLast` for each row drawn.
- `apps/ui/src/lib/` is flat, with 183 entries apart from the `command/`, `installed/`,
  `sharing/` and `worker/` folders. `$lib` reaches it from everywhere, so moving a file rewrites
  imports across the app.
- Other UI branches are open in plans (`new-design-fixes.md`, `drag-in-attachments.md`). The
  `lib/` move conflicts with any of them, so it lands when none is open.

---

## Tasks

### Phase 1: Queue and Feed share their list

Depends on nothing.

- [ ] Create branch `agent/ui-split`
- [ ] Map what the two lists share and where they differ, under **Design** below, and commit it
      before the code. Where the two differ in a detail nobody would miss, one side wins and the
      logic is shared. Where the difference is something a person would notice, each surface keeps
      its own
- [ ] Extract it, as a module under `lib/` or a component, whichever the map shows. Each surface
      keeps what is its own
- [ ] `Queue.test.ts` is table-driven where cases differ only by input. Tests of the shared part
      move beside it, run once rather than per surface
- [ ] Verify: `pnpm check`
- [ ] Commit

### Phase 2: `TagSet.svelte` and the row

Depends on nothing.

- [ ] `TagSet.svelte` split along its concerns, named in **Design** first. Its tests follow the
      pieces
- [ ] A row reads its notice without walking the whole history: an index by item, kept by
      `notices`. A test that the right notice is drawn as notices arrive and leave
- [ ] Verify: `pnpm check`
- [ ] Commit

### Phase 3: `lib/` in folders

Depends on Phases 1 and 2, and on no other UI branch being open.

- [ ] Write the grouping under **Design**, folders by concern: the vocabulary of `CONTEXT.md`
      where it fits (routing, tagging, capture, the log…), then the shell's mechanics (motion,
      input, layout). Keep it short, and get no folder to a single file
- [ ] Move the files with their tests, and rewrite the imports. Add `$lib/<folder>` aliases only
      if ADR 0025's rule calls for them
- [ ] Verify: `pnpm check`, then build the UI and open it staged
      (`agent stage agent/ui-split`): the queue, the feed, an item, the route page, settings
- [ ] Commit

### Phase 4: close

- [ ] `docs/specs/shell.md` and `docs/specs/shell/*` updated where they name a file that moved
- [ ] [audit-2026-12](audit-2026-12.md): Phase 6's last three items, Phase 7's `Row.svelte`
      item and Phase 8's `Queue.test.ts` item ticked, each linking this plan
- [ ] Open the PR, review it into `docs/reviews/`, resolve the review

---

## Design

_(Each phase's split goes here before its code.)_

---

## Unknowns

- **How much Queue and Feed really share.** If the map shows little beyond markup, Phase 1
  shrinks to that, and the item says so in the audit.
- **Whether the `lib/` move is worth its churn.** If the grouping comes out unclear, or other UI
  work is open, Phase 3 is dropped here with the reason, and the rest of the plan stands.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

A refactor, guarded by the existing tests. A table-driven test checks the same cases as the tests
it replaces: count the cases before and after.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
