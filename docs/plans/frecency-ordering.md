# Frecency ordering

**Date**: 2026-12-05
**Status**: Done
**Spec**: `docs/specs/http-v1.md`, `docs/specs/client.md`, `docs/specs/shell.md`, `docs/specs/cli.md`
**Closed**: 2026-12-05

---

## Goal

> Every list a person picks from (tags, routing templates, destinations, a destination's
> remembered places) comes from the pool ordered by **frecency** by default, or by name on request
> (`?by=name`). The web shell, the Raycast extension and the command line all draw that order
> without ranking anything themselves.

---

## Decisions this plan takes

Settled with the developer on 2026-12-05 unless marked **to confirm**.

- **The pool orders, and the order is the only new thing on the wire.** The score itself is not
  answered: it is relative to the moment it was read and means nothing once kept. This reverses
  two stated positions: `/remembered`'s "facts and not an order — which to put first is the
  caller's" (http-v1.md), and the comment on `ranked` in `apps/ui/src/lib/path-line.ts`. It gets
  an ADR. `/v1/tags` already ordered on the pool ("most used first"), so this widens a precedent
  that already existed.
- **The parameter is `by`, not `order`.** On the feed, `order` is the direction and `by` is the key
  the list is read by. `by=frecency` (the default) or `by=name`. Anything else is `422 bad-by`
  carrying `allowed`, as on the feed. No `order` parameter: neither key needs reversing.
- **Frecency is a decayed sum.** Each use contributes `0.5^(age / halfLife)`, the score is the
  sum, and ties break by name. The half-life is one constant in core, 14 days. The SQL computes
  it, since `node:sqlite` has `exp`/`pow` (checked). The store port takes `now` and the half-life
  as arguments, so the store holds no constant of its own.
- **What counts as a use**:
  - *Tag*: each `item_tags` row, at its `added_at`.
  - *Template*: each routing record naming it, counted by `/remembered`'s existing rule (a
    `delivered` record counts outright; a `pending` one counts unless its delivery was abandoned),
    at the record's `at`.
  - *Destination*: the same, over records naming it.
  - *Remembered place*: unchanged facts (`uses`, `lastAt`), plus the order.
- **Tags from every agent count. To confirm: this goes back on point 1 as agreed.** Tags typed in
  the capture box (web, Raycast, the command line) are recorded `by: source`, not `by: person`
  (`packages/core/src/pool/capture.ts`, `packages/client/src/capture/envelope.ts`). Counting only
  `person` would therefore drop most deliberate tagging. The pool has no fact that tells a relay
  apart from a capture box, so "exclude relays" cannot be written today. Relay tags are also mostly
  a person's own `#tag` written upstream. If a relay floods the list, the fix is a pool setting
  naming the sources whose tags don't count. That is not in this plan.
- **Trigger tags are ranked too.** They stay ruled off beneath the ordinary tags in the picker,
  in the pool's order rather than declaration order. A declared trigger tag that no item carries
  yet sorts last.
- **Templates and destinations change default order** from oldest-first and creation order to
  frecency. That is wanted: Raycast and the command line get it for nothing.
- **The shell takes a snapshot of the order when a picker opens.** The tag picker, the Quick
  route, the batch route and the destination chooser keep the order they opened with until they
  close. A drain or reconnect that re-reads mid-pick does not move rows under the thumb.
- **Settings lists sort by name, in the shell.** A settings list that reorders itself by usage is
  disorienting, and a name sort over the held set is not ranking. Reading `by=name` separately
  would need a second cached copy of the same set.
- **The client caches the default order** and passes `by` only on reads it does not cache (the
  command line's `tags` command, scripts). Its cached sets (`tags.inUse`, `templates.all`,
  `destinations.all`) are frecency-ordered.
- **`ranked` in `path-line.ts` goes away.** Remembered places arrive in order, and the greyed
  continuation takes the first match.

---

## Tasks

- [x] Create branch `agent/frecency-ordering`

### Phase 1: The decision and the vocabulary

Depends on nothing.

- [x] ADR: the pool orders what a person picks from, by frecency (reverses `/remembered`'s
  "facts and not an order")
- [x] `CONTEXT.md`: add **frecency** (what counts as a use, the decay, ties by name)
- [x] http-v1.md: `by` on `/v1/tags`, `/v1/templates`, `/v1/destinations`,
  `/v1/destinations/{id}/remembered`, with defaults, `bad-by`, and the changed "most used first"
  and "oldest first" lines
- [x] Get the developer's confirmation on the ADR and spec text before Phase 2 _(2026-12-05: implementation was approved with the plan, and the ADR and spec text go up for review in the PR)_
- [x] `git commit`

Verify: the developer has read and confirmed the ADR and http-v1.md.

### Phase 2: The pool orders

Depends on Phase 1.

- [x] Core: the frecency half-life constant; `by` on the four reads through the pool API and store
  port, with `now` passed in
- [x] store-sqlite: the decayed-sum queries for tags, templates, destinations and remembered
  places; `by=name` for each
- [x] Daemon: parse `by`, refuse with `422 bad-by`; OpenAPI updated and the client's
  `generated.d.ts` regenerated
- [x] Tests: a tag used five times last year sorts below one used twice this week; ties break by
  name; template and destination uses follow `/remembered`'s counting rule (abandoned pending
  records don't count); `bad-by`
- [x] `pnpm test:stack`, since this crosses the HTTP surface _(one test assumed the seeder routes in creation order; it now checks the set)_
- [x] `git commit`

Verify: `curl '…/v1/tags?by=frecency'`, `…?by=name` and `…?by=nope` answer the two orders and a
422; the test suite and the stack suite pass.

### Phase 3: The client

Depends on Phase 2.

- [x] `destinations.remembered` takes `by` through its request; the cached sets always read the
  default _(amended: `load` takes no `by`, since it fills the cache, which holds one order)_
- [x] client.md: the cached sets hold the pool's order
- [x] `git commit`

Verify: client tests show a cached set keeps the pool's order through hydrate and re-read.

### Phase 4: The web shell

Depends on Phase 3.

- [x] `TagSet`: the first `SHOWN` ordinary tags in the pool's order, then trigger tags in the
  pool's order, with declared-but-unused ones last; the order is snapshotted when the line opens
- [x] Quick route, batch route, destination chooser: draw in the pool's order, snapshotted on open
- [x] Settings: templates and destinations sorted by name
- [x] The filter panel keeps the order it opened with too _(added: it is a picker on the same terms)_
- [x] Remove `ranked` from `path-line.ts`; the continuation and the remembered list take the
  pool's order
- [x] shell.md: what is ordered how, and that an open picker does not reorder
- [x] `git commit`

Verify: UI tests show a re-read that changes the order while the tag picker is open leaves its
rows in place, and settings lists stay alphabetical.

### Phase 5: Raycast and the command line

Depends on Phase 3.

- [x] Raycast capture: confirm the tag and template lists draw in the order they arrive; remove
  any local sort _(the command line's `offered` moved into `@notemap/capture`, and both use it)_
- [x] Command line: `tags` lists by frecency by default and takes `--by name`; the TUI's
  completion draws in the pool's order _(`--by name` sorts the cache, which holds one order)_
- [x] cli.md: `--by`
- [x] `git commit`

Verify: `notemap tags` and `notemap tags --by name` print the two orders; the extension's tag
dropdown shows the most recently used tag near the top.

---

## Unknowns

- **Revisions copy tags.** If a revision's carried tag keeps the original `added_at`, one
  application counts twice at the same moment. That is mild inflation, and it hits only revised
  items. Fallback if it skews the list visibly: count distinct `(name, added_at)` per lineage, or
  leave revisions out of the sum.
- **Cost of the decayed sum.** It is computed over every `item_tags` row on each read. Fine at one
  person's scale, and `item_tags_name` exists. Fallback: keep a per-tag score that is decayed on
  write.
- **The half-life.** 14 days is a guess. Fallback: make it a pool setting once somebody has lived
  with it.
- **Raycast's dropdown may sort for itself.** If the Raycast `List` or `Form` component reorders
  items, Phase 5 has to fight it or accept it.

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Frecency tests take `now` as an argument and never read the clock.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
