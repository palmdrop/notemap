# Review: what staging found in the shell (PR #171)

**Date**: 2026-12-22
**Status**: Resolved
**Scope**: `git diff main...agent/shell-staging-findings`, all in `apps/ui/src` and the shell specs
**Plan**: `docs/plans/done/shell-staging-findings.md`
**Spec**: `docs/specs/shell.md`, `docs/specs/shell/row.md`, `docs/specs/shell/actions.md`, `docs/specs/shell/routing.md`, `docs/specs/shell/log.md`, `docs/specs/shell/settings.md`

---

## Overall

All seven fixes do what the plan asked on the paths it tested. The UI's typecheck, eslint,
prettier, `check-docs`, knip and all 1843 UI tests pass. Every new test I reverted failed, except the
two named under Design. Two bugs. First, `unheld` outlives the batch that set it, so a later single
`D` on the same row is not held. Second, a save's probe can take up to 20s, and the form calls
`done()` when the answer lands even if the person has already left, which pulls them back to
settings. Four places still contradict the code: `actions.md:171`, `CONTEXT.md`'s **Unavailable**,
`shell.md:100`'s "held where it stood" on a feed read by processed time, and `settings.md:116`'s
"leaves at once". Phase 5 is open: the audit lines are not ticked, and the staged WebDAV check has
not been run.

I checked findings 1 and 2, the double probe in 5, and finding 6 with throwaway tests in a separate
worktree. The worktree is now removed.

---

## Bugs

### 1. `unheld` outlives its batch: a later single action on the same row is not held

`apps/ui/src/components/list/listing.svelte.ts:125-129`, `:164-170`. `sending` sets
`unheld = selected`, and the flag is cleared only when `selected` changes. A batch that leaves its
rows in place keeps the selected row selected, and the flag stays. Examples are a tag with no
template (sent at once, marks kept) and a batch that failed (`catch` in `batched.svelte.ts:40`).

```
mark one, two (cursor on two) → t "reading" ⏎ → unheld = two → esc (marks cleared, two still selected)
→ D → copy excluded since unheld === selected → two leaves at once, selection jumps to three
```

Reproduced in a scratch test: after the tag batch, `D` on `two` leaves `three` selected. With the
`unheld` check reverted, `two` is held. `row.md` says a single `D` on the selected row holds it.

Fix: tie the flag to the batch's effect, not to the selection. The simplest version is to clear
`unheld` whenever a single-row command runs on the selected row: wrap the runs in `commands`, or
clear it in `select`/`deselect` and in the `commandsFor` callbacks. The alternative is to drop the
flag and have `sending` move the selection off the batched rows, which leaves no state behind. Add
the test above.

### 2. A save's late probe answer navigates after the form is gone

`apps/ui/src/components/settings/DestinationForm.svelte:138-144`. `submit` now awaits
`client.destinations.probe`. The daemon gives a probe up to `REACH_DEADLINE_MS = 20_000`
(`apps/daemon/src/routes/destinations.ts:50`). Cancel still works during that wait. If the person
presses Cancel and goes elsewhere, the probe's answer then runs `saved = true; done()`. `done` is
`Destinations.svelte`'s `back()`, a `goto(..., { replaceState: true })`. Reproduced: Cancel, move
the address to `/log`, release the probe with `ready`, and the address is
`/settings/destinations`.

```
Save → create ok → probe pending (slow WebDAV) → Cancel → drawer → /log → probe answers → done() → goto settings
```

Before this PR, `done()` ran right after create/update, which answer at once. The probe is what
opened the window.

Fix: track whether the form is still mounted (an `alive` flag cleared in `onDestroy`, or an
`AbortController` whose signal `checked` honours), and make `done()`/`refused` no-ops once it has
gone. Add a test that releases a held probe after Cancel.

---

## Design

### 3. The wide row's circle marks alone, and no test checks it

`apps/ui/src/components/item/Row.svelte:485`. Reverting the circle's `ALONE` to
`{ toggle: true, … alone: false }` leaves every UI test green. `actions.md` now says the circle
"marks that row alone, as a hold does". Fix: when wide, with a row selected, press another row's
circle and expect `1 selected`, mirroring the phone test at `Queue.test.ts:2312`.

### 4. `heard` is untested, and on an edit it is what keeps the list right

`apps/ui/src/components/settings/Destinations.svelte:104`, `:154`, `:163`. Deleting both
`onprobed={heard}` leaves every settings test green. For a new destination, the list's own effect
probes it anyway. For an edit it matters: a destination whose last answer was `rejected` or `ready`
counts as `SETTLED`, so nothing re-asks after the save, and without `heard` the list keeps the old
word. Fix: test an edit of a destination that read `misconfigured`, saved with a probe that now
answers `ready`. The list reads `available`.

### 5. Two probes per new destination, from two near-copies of the same probe call

`DestinationForm.svelte:153-164` (`checked`) duplicates `Destinations.svelte:93-101` (`probing`).
When `create` lands, `$destinations` changes, and the list's effect (`:118`) probes the new id
because `probed[id]` is unset. Meanwhile the form probes it too. Confirmed: one Keep-it flow sends
`GET /v1/destinations/new/probe` twice. A WebDAV or are.na check runs twice for each save. Fix:
`Destinations` passes the form a `check: (one) => Promise<DestinationProbe | undefined>` built on
its own `probing`, which already sets `reaching`, so the effect skips it. Then `onprobed`/`heard`
go away, and finding 4 becomes a test of that function.

---

## Minor

### 6. `shell.md:100` says a restored row is "held where it stood"; on a feed read by processed time it is not

`listing.svelte.ts:91-96` restores `selected` only. `stood` is per-mount, so on return the effect at
`:144` records the row's new index. Reproduced: on the feed read by processed time, select `two`,
leave, mark it processed, come back. The order is `two, three, one`, not `three, two, one`, and `j`
walks on from the top. The queue (ordered by capture) is unaffected, because `placeOf` and the row's
old place agree. Fix: keep `stood` in `left` alongside the id, or have `shell.md` say that the row
that was selected is selected again, without claiming where it is drawn.

### 7. `actions.md:171` still marks the selected row on any entry into the mode

"Entering the mode with a row already selected marks that row as well." Since this PR, a hold and
the circle do not. Fix: "Entering the mode with `mod` held…", or drop the bullet, since `:163-164`
now says it.

### 8. `misconfigured` is a new shell word missing from `CONTEXT.md` and the design notes

`CONTEXT.md:367-368` still says "**Unavailable** is a check that failed". `CONTEXT.md` gives the
shell's own word for **Retired** (`disabled`); this word needs the same. `docs/design/mobile/DECISIONS.md:40`
and `:204` say "a check that fails is unavailable". This PR edited the same file for `r`.
`docs/design/mobile/js/wide.js:3`, `:113` and `:162` still bind `p`. Fix: in `CONTEXT.md`'s
Unavailable entry, say a check the destination answered and refused is presented as
**misconfigured**. Update DECISIONS `:40` and `:204`, and rebind `p`→`r` in `wide.js`. If the
prototype counts as frozen, say so in DECISIONS.

### 9. `settings.md:116` says a non-`rejected` answer "leaves at once", but Save waits up to 20s first

Save keeps working until the probe answers. A destination that is asleep holds the form for the
daemon's full deadline before it leaves. Fix: have the spec say Save waits for the check, up to its
deadline. Or bound the form's wait (race the probe against a short timer and leave on expiry), which
also shrinks finding 2's window.

### 10. After a first save, the form still calls itself new

`DestinationForm.svelte:119` (title `new destination`) and `:190`
(`Guard about={editing?.name ?? "a new destination"}`). After Change it, the destination exists, and
an edit followed by Cancel asks about "Unsaved changes to a new destination". Fix: use `saving`
there too. A reload at `?new` also forgets `made` and would create a second destination. That is
acceptable, but worth knowing.

### 11. Phase 5 is still open

The audit lines in `docs/plans/done/audit-2026-12.md` are not ticked, and the staged WebDAV
missing-root save is unchecked. Neither is a code defect, but the PR shouldn't merge until both are
done.

---

## Non-issues

- **`const { pending, ...stands } = went` in `Routing.svelte`.** It drops the spinner while keeping
  the record's other fields, and lint accepts it. The test fails with the `happened` prop removed.
- **`left` is module state that tests never reset.** Every arrival that is not a back arrival
  deletes it first, so one test file cannot leak a selection into the next first render.
- **A restored selection the client no longer holds.** It stays selected but undrawn, `j` starts
  from the top, and `esc` lets it go. This only happens after eviction or deletion.
- **`knownRoots` counts the made destination after Change it.** It is the same as editing, where a
  destination's own root is already familiar.
- **No `r` conflict.** Neither the bindings table nor any component's own key handling takes `r`.
  `title="Route (r)"` is the only hint, and it is updated.
- **IndexLine's `{#key said}` and `$derived(terms)`.** This is the same pattern as `Prose.svelte`.
  The key is needed because `{said}` updates its text node in place, which leaves the old ranges
  pointing at stale offsets.
- **Reverted fixes fail their tests**: batch-holds-nothing (2 tests), index highlight, the hold's
  `ALONE`, log `failed`, `made`, and the come-back tests for both surfaces.

---

## Resolution

Resolved 2026-12-22, on the same branch.

1. Fixed, without the flag. A batch that was asked about (a discard, or a tag that fires a template)
   steps the selection off the rows it takes as it is sent: to the first row after it the batch
   leaves, or else the last one before (`besideTaken`, `lib/list/held.ts`). Nothing outlives the
   batch. A plain tag batch takes nothing off and moves nothing. Tests: `besideTaken`'s three
   cases, and a tag batch, `esc`, `D` that still holds the row. The feed's processed-time test now
   has four rows, since with three the pinned neighbour and the held row draw alike.
2. Fixed. The form does nothing with a save or a check that answers after it is gone. A test
   releases a `ready` check after Cancel and a move elsewhere, and the address stays put.
3. Fixed. A test presses the circle on another row with one selected, and reads `1 selected`.
4. Fixed. A test edits a `misconfigured` destination whose next check answers `ready`, and its
   page reads Available.
5. Fixed. `Destinations` hands the form its own `probing` as `check`, which shares a probe that is
   already out. `onprobed` and `heard` are gone. The Keep it test asserts one probe per save.
6. The spec moved: a restored row is drawn where the list's order now puts it.
7. Fixed: `mod` entry carries the selection; a hold or the circle marks only its row.
8. Fixed: CONTEXT.md's Unavailable entry names `misconfigured` as the web shell's word; DECISIONS
   says so twice; the prototype's `wide.js` binds `r`.
9. Fixed: Save stays working until the check answers, and a form left meanwhile is not come back to.
10. Fixed: the title, the trail and the leave prompt follow the destination once made.
11. The staged WebDAV check is the developer's smoke test. The audit lines are ticked when the plan
    is Done.

