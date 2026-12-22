# Review: client split

**Date**: 2026-12-21
**Status**: Resolved
**Scope**: `main..agent/client-split` (PR 169): `packages/client/src/`, `stryker.base.mjs`, the plan
**Plan**: `docs/plans/done/client-split.md`
**Spec**: `docs/specs/client.md`

---

## Overall

The branch does what the plan set out to do. `state.ts` is split by concern, `createClient` wires
modules that hold what it used to, the root tests sit beside what they test, and the benchmark's
numbers fall as the plan hoped. The wiring keeps the order the old closure depended on, and
`pnpm check` and `pnpm test:stack` pass. One bug, #1, comes with the batch forms: a single call
that moves several rows on a page read by processed time could land one of them out of order.
`client.md` names nothing that moved, and nothing it describes changed.

---

## Bugs

### 1. A batch moving several rows on a page read by processed time could misorder one

`state/pages.ts` `placed`: the list form put each item in turn into a page that still held, at its
old place, a row the same call had yet to move. `intoPage` ranks every held row by the copy in
`state.items`, which for that row is already the new one, so the arrival compared against a rank
the row does not sit at.

```
feed by processed, newest first: x 50, b 40, z 35, y 30
settle [a at 34, b at 20] → a lands before b, whose new rank 20 is behind 34
→ b leaves for the end → x, a, z, y, b: a ahead of z
```

Placed one at a time, the same writes give `x, z, a, y, b`. A batch archive on a feed read by
processed time, or a read-back of several items whose processed time moved, is this case.

Fix: every row the call moves leaves the page before any lands, so each lands among rows that sort
by the copies they hold.

---

## Design

### 2. The memos trust that a copy of an item is never changed in place

`state/filters.ts` `folded`, `state/pages.ts` `ranks`, `drawings`, `state/retention.ts` `answers`
are keyed by object identity. An item changed in place would keep its old words and rank, and a
Map changed in place its old drawing. Nothing in the type stops that: `Item` is the generated
schema's, and mutable. A search of the client, the UI and the CLI finds no item, and no
`state.items`, written in place. Every write in the client goes through `cached`, which makes a new
Map.

### 3. `stillHeld` may be unreachable with rows held

`surfaces/reads.ts` `stillHeld` trims a late page to what the surface still holds, but only where
the surface's position moved while the read was out and no rejoin happened. No current path seems
to do that to a page that holds rows: a catch-up over an answered page rejoins and keeps the walked
position, and `enter` and `loadMore` refuse to start while a read is out. If so, it is dead code
that the mutation run could not reach.

---

## Minor

### 4. The plan counts three plans for Phase 6

The plan and `docs/plans/done/ui-split.md` said three. The audit carries four, since
folder-kinds-deliver-alike was added.

### 5. One moved test leaves its client open

`assets/attaching.test.ts`, "asks the transport where its bytes are": the client is built by hand
and never closed. It was the same before the move.

---

## Non-issues

- **The memos are module-level.** They are keyed by identity, and no two clients share an items
  Map or an item copy, so one client never reads another's answer.
- **A memo's own guard survives mutation.** Switched off, a memo gives the same answer, only
  slower. Each memo's invalidation is tested instead, and each test fails with it removed.
- **`readBack` settles what stands before forgetting what is gone.** The two sets of ids are
  disjoint, and each answer is judged against the state before either write, as before.
- **The subscriptions now start after hydration begins.** `sessions.changes` and `reach.changes`
  replay their latest value, and the first session value is the unknown one, which only forgets the
  limit. Nothing is missed.
- **`drawnFrom` hands out the memo's array.** Its one caller, `listOf`, copies it with `slice`.
- **The bench's walked page includes `state.set`.** The name says so, and retention's memo makes
  the set cheap.

---

## Resolution

1. **Fixed.** `placed` takes every moving row off a page first, then lands each.
   `state/pages.test.ts` "lands on a page read by when items were processed as each one placed in
   turn would" fails without that step. The benchmark's numbers are unchanged.
2. **Won't fix.** Making `Item` deeply readonly throughout the client and its shells is a change
   larger than this plan, for a mutation nothing makes. Each memo's comment states what it relies
   on.
3. **Won't fix.** Removing it needs proof that no path reaches it, not a search that found none.
   The plan records it under Phase 4.
4. **Fixed.** Both say four, and client-split names the plan before it.
5. **Fixed.** The client is built through `clientOver.closing`.
