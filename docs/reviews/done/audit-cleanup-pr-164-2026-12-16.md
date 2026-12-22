# Review: the audit's deletions, Phase 8b and two open items (PR #164)

**Date**: 2026-12-16
**Status**: Resolved
**Scope**: `git diff main...agent/audit-2026-12` (`00ce9472..929dde27`)
**Plan**: `docs/plans/done/audit-2026-12.md`
**Spec**: `docs/specs/core.md`, `docs/specs/client.md`, `docs/specs/http-v1.md`, `docs/specs/mirror.md`, `docs/specs/shell.md`, `docs/specs/shell/capture.md`

---

## Overall

The deletions are clean. `pnpm check` is green. Nothing the code or a spec names is left pointing
at `measurePictures`, `unmeasuredPictures`, `startMeasuring`, `Unencodable`, the `enriched` outcome,
the drafts, or `pnpm reclaim`. The outbox claim holds: no store can hold a suggestion operation (see
Non-issues). Two things need attention. First, removing the start-up pass leaves the specs split on
who measures a picture after a rebuild: `mirror.md` and ADR 56 still say a rebuild measures again,
while `core.md` and the amendment now say nothing but a repeated upload does. Second, several of
the rewritten UI tests now check a prop echoed into a `data-*` attribute rather than the decision
they are named for. Deleting `font-semibold` from `Walked`, `Asking` and `LinkRow` leaves every test
green, including the two weights `shell/capture.md` and `shell.md` specify.

---

## Bugs

None.

---

## Design

### 1. A rebuild is still specified to measure pictures, and nothing is left to do it

`docs/specs/mirror.md:54-56` and `docs/adr/0056-the-pool-measures-a-picture-from-its-bytes.md:64-65`
say the mirror leaves dimensions out *because* "a rebuild measures them again rather than restoring
them". This PR adds the opposite claim. `docs/specs/core.md:370` says a repeated upload measures a
picture "and nothing else does", and the ADR 56 amendment (`:123`) says a picture held without
dimensions "stays that way unless the same upload is repeated". Neither touches the rebuild clause.

Rebuild is not built, so no code is wrong today. But the start-up pass was the general mechanism
that would have measured a rebuilt pool's pictures without the rebuild doing anything, and `headOf`,
the routine that read a held blob's head, went with it. As the docs read now, a pool rebuilt from its
mirror (the recovery path for the live pool) comes back with every picture unmeasured, and only
`mirror.md` claims otherwise.

The amendment also quietly drops a reason ADR 56 gave for re-asking at every start: "a better reader
may manage it". The ADR's own Revisit clause (`:113`, "if the 512 KiB head is seen to leave real
photographs unmeasured") now fixes only new uploads. Raising `HEAD_BYTES` would no longer reach a
picture already held.

Fix: decide who measures after a rebuild. If the rebuild should, say so in the amendment and
`core.md:370` ("an upload repeated … or a rebuild"). Otherwise `mirror.md:54-56` has to give
another reason for leaving dimensions out, and admit that a rebuilt pool's pictures stay unmeasured.

### 2. Rewritten UI tests that no longer check what they are named for

Re-running `primitives/composer`, `dropping`, `routing/PathLine.test.ts` and
`process/Process.test.ts` with `font-semibold` deleted from `Walked.svelte:62`,
`dropping/Asking.svelte:51` and `LinkRow.svelte:84` passes everything (292 of 293; the one failure is
an unrelated underline check). Test by test:

- `dropping/Dropping.test.ts:269-272`. `shell/capture.md:176` specifies "each name [is] bold, and
  nothing else is, so `and 12 more` never reads as a file". The old test checked exactly that.
  The new line `expect(getByText("4.md")).toBeDefined()` is a tautology, since `getByText` already
  throws when the text is missing, and the comment above it still claims the weight is checked.
  The count and the size right above it are tested by `tagName === "STRONG"`. Drawing the names as
  `<strong>` would let them be tested the same way, with no attribute added.
- `primitives/composer/composer.test.ts:6-20`. Named "a row walked onto is bold" and "… is held",
  the tests now assert `data-walk="on"`, `aria-selected` and `data-held` after passing `on: true` or
  `held: true`. Each is the prop read back. `Walked`'s own decision (on or along means bold, held
  means underlined) is no longer checked here. Only "carries no colour" still tests something.
- `capture/Capture.test.ts:336` and `item/Payload.test.ts:30`. The bold-filename assertion was
  deleted with nothing in its place. `shell.md:607` ("its filename in bold") and its acceptance
  line `shell.md:1018` ("draws a line with the filename in bold") specify it.
- `process/Process.test.ts:4552`. The weight assertion went, and so did the comment "The destination
  is told from the place by weight, not by a mark between them". No spec states that decision
  (`shell/row.md:437` does not), so this one is a judgement call, but it is now untested and
  unwritten.

These still check their decision: `Queue.test.ts` (which stamp is marked), `marks.test.ts`, both
`PathLine.test.ts` tests (which rows the line puts on the trail), and the `Process.test.ts` tests that
use `settled()` and `data-hit` (which row a typed line narrowed to). For those, the attribute is the
caller's decision and the class only maps it.

### 3. The attributes are derived beside the class, not driving it

State attributes are established here (`Row.svelte:406` `data-marked`, `Gutter.svelte:19`
`data-cursor`, `register/Body.svelte:41` `data-selected`), so adding more is in keeping. The problem
is the wiring. Each new attribute is computed next to the class instead of being where the class
comes from:

- `Walked.svelte:59` and `:62` compute the same condition twice, `on ? "on" : along ? "along"`
  for the attribute and `on || along` for the class. The two can drift, and a test of one says
  nothing about the other (#2).
- `LinkRow.svelte:131,141` set `data-hit` on the outer element, while `:84` puts the weight on an
  inner span. Both come from the `strong` prop. The prop is named for how it looks and the
  attribute for what it means.
- `Stamp.svelte:26-32` names its attribute after the presentation, `data-weight="bold|normal"`,
  under a commit titled "tests read a row's state rather than its weight" (`65f6e1f2`). The state is
  marked or unmarked while marking; `Row.svelte` already calls it `data-marked`.
- `Where.svelte:115`: `data-settled` is a constant on a block that only exists once settled. It is a
  test landmark, not a state. A `role="group"` with an `aria-label` would give the tests the same
  handle and give a screen reader one too.

Driving the style from the attribute (Tailwind v4's `data-walk:font-semibold`,
`aria-selected:`, `data-[weight=bold]:`) would give each state one source, and a test of the
attribute would then test what the rendering reads. Nothing in `apps/ui` uses data variants yet, so
this is a convention to agree on, not a fix to slip in.

---

## Minor

### 4. `shell.md` still says the suggestion operations have no encoder

`docs/specs/shell.md:43-44`: "`Item` carries no enrichment field and the two suggestion operations
have no encoder". The operations are gone. The reason enrichment is out of scope is now only the
first half.

### 5. "Artifacts for a delivery" is no longer an outcome anyone can report

`docs/specs/core.md:541` and the comment on `CompletionRefusal` at
`packages/core/src/types/api/refusal.ts:357` give "artifacts for a delivery" as an example of
`wrong-outcome`. With `enriched` gone, no `WorkOutcome` carries artifacts. Before this PR, `complete`
threw on one before reaching the check, so the comment was never backed by a test either. The
pointer-for-a-mirror-write example is the one that is real.

### 6. `client.md` says the vocabulary does not grow with routes, then says it will

`docs/specs/client.md:500` says the list is "not something that grows as routes are added". Three
lines down, `:502-503` says "A decision on a suggestion joins the list when core accepts one". The
second sentence is a plan, not something the spec currently is. Either drop it or say it as the
spec's own intent (the list will gain it), not as something that follows from core.

### 7. The preload regex depends on attribute order

`apps/ui/src/tokens.test.ts:137` only finds a preload whose `rel` comes before its `href`. A fourth
preload written `href` first would be skipped silently. The `length > 0` guard only catches the case
where every preload is missed.

### 8. loading-and-motion #17 is marked Fixed for a duplication that was kept

`docs/reviews/loading-and-motion-2026-09-25.md:283` says "**Fixed 2026-12-16.** The font URL is still
written twice". The template's word for "kept, now guarded" is Mitigated.

---

## Non-issues

- **No persisted outbox can hold a suggestion operation.** `enqueue` applies at `outbox.ts:397`
  before `record` at `:415`, and has done since the outbox first appeared (`d7c7626a`). `Landed.next`
  goes back through `enqueue` (`:311`). The memory, IndexedDB and filesystem stores are written
  only by `record`. `packages/capture`, the CLI (`commands/outbox.ts`, `drain.ts`) and Raycast only
  read the store or go through the client. A kind the registry does not know would throw a
  `TypeError` at `registry.ts:30`, but that is already true of any unknown kind, and this one cannot
  be on disk.
- **`Unencodable` leaving the public exports.** `@notemap/client` is `private` and consumed only as
  `workspace:*` (`apps/cli`, `apps/raycast-extension`, `apps/ui`). Nothing outside the repository can
  import it.
- **`Handler.apply`/`send` required.** This makes `client.md:503`'s "a kind declared without an
  answer fails the build" true for apply and send. Before, they were optional.
- **`client.md`'s count.** "Seven" matches the list and `HANDLERS` in `registry.ts:18-26`.
- **The ambiguous-prefix test (`Process.test.ts`).** It used to check the button's own `className`
  while the bold sat on an inner span, so it passed whatever happened. It is meaningful now.
- **The new "no `Vault / undefined`" test fails with the fix reverted.** Checked by dropping the
  `path === undefined` guard at `decision.svelte.ts:446`.
- **Nothing stored changes shape.** No index or migration served `unmeasuredPictures`.
  `WorkOutcome` is never persisted; jobs store `JobResolution`. Dimensions stay nullable.
- **ADR 56 amended in place.** Other ADRs do the same (34, 67, 71–76, 79, 80). The original text stands
  and the status line points at the amendment.
- **`caught-up-leaves-unsent-2026-12-11.md:117` still names the deferred kinds.** It is a Non-issue
  entry describing the code as it was then.

---

## Resolution

Resolved 2026-12-16 on the same branch.

1. **Fixed.** A rebuild measures each picture as it stores it again: `core.md`'s assets section and
   the ADR 56 amendment say so, and the amendment says what is given up: an improved reader, or a
   larger head, reaches new uploads only, and a one-off pass over held pictures is the way back if
   that is wanted.
2. **Fixed.** The bold names are `<strong>`, and the tests check the element: the drop dialog's
   names (and `and 2 more` is not one), a file line's name in `AttachmentLine`, and the destination
   on a routing line, now stated in `shell/row.md`. Each fails with `<strong>` put back to `<span>`.
   `composer.test.ts` tests `Walked`'s own mapping: on is the selected row, along is drawn on the
   trail without being selected, held stands apart from both.
3. **Fixed.** The attribute is what the class reads: `data-walk:font-semibold` and
   `data-held:underline` in `Walked`, `group-data-hit/link:font-semibold` in `LinkRow` (its prop
   renamed `hit`), and `data-[marking=marked|unmarked]` in `Stamp`, which names the state rather than
   the weight. `Where`'s settled block is a `group` labelled `chosen` rather than a test-only
   marker. Data variants were already in use (`data-failed:`, `data-loaded:`); the built CSS carries
   every new one.
4. **Fixed.** `shell.md` says the client has no operation for deciding a suggestion.
5. **Fixed.** `core.md` and `refusal.ts` give a delivery's outcome for a mirror write as the
   example, which `tests/integration/src/work.test.ts` covers.
6. **Fixed.** The sentence about a suggestion decision joining the list is gone.
7. **Fixed.** `tokens.test.ts` reads each `<link>` whole and checks `rel` and `as` in any order;
   a preload written `href` first and naming a missing file fails it.
8. **Fixed.** Marked Mitigated.

