# The client's cache and catching up

**Date**: 2026-12-12
**Status**: Done
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`
**Closed**: 2026-12-12

---

## Goal

> Every read writes the pool's answer into the client's cache under one rule, and a client that
> was asleep, or sharing its store with another process, draws what the pool holds without waiting
> for an unrelated read. Each bug below has a test that fails without its fix.

Phase 2 of [the audit](../audit-2026-12.md). This bug class is behind the last three reviews:
[caught-up-leaves-unsent](../../reviews/caught-up-leaves-unsent-2026-12-11.md),
[route-tag-question-at-once](../../reviews/done/route-tag-question-at-once-2026-12-09.md) and
[route-tags-and-window-rows](../../reviews/done/route-tags-and-window-rows-2026-12-10.md). Each fix so far
handled one instance; this plan handles the class.

---

## How the cache is written today

There are two kinds of write, and the code does not tell them apart.

- **An operation's own answer.** The pool replies to something this process sent. This answer is
  authoritative for that operation, and `settle` (cache it, then put it on the right pages)
  is correct. The callers are the outbox kinds' `landed.settle` and `routing.landed`.
- **A read.** This process asked what the pool holds. The answer may predate an operation still
  to send, or a newer copy already held. `answerStands` is the guard against both. Its callers
  apply three different rules:

| Path | Guard | Pages reconciled |
|---|---|---|
| `client.ts` `rereadAll` | `answerStands`, and skips unsent | yes (`settle`) |
| `surfaces/reads.ts` `walk` | `answerStands` | yes |
| `client.ts` `reread` | none | yes (`settle`) |
| `client.ts` `item()` | none | **no** (`cached` only) |
| `client.ts` `routing.reread` | none | **no** (`cached` only) |

The consequences:

- Opening an item while a tag on it is unsent replaces the optimistic copy, so the tag vanishes
  until it lands.
- A copy fetched as processed stays on the queue, because `item()` never reconciles pages.

An optimistic change does not move `modifiedAt` (checked in `outbox/kinds/tags.ts`), so
`answerStands` holds for any read made once no operation on the item is unsent. That should let
one rule serve every read, including the reread after a refusal (see Unknowns).

---

## Decisions (settled 2026-12-12)

1. **A read's answer is a read-back.** A new glossary term, **Read-back**: what the pool answered to
   a read, which replaces the cached copy only where nothing the read did not see is waiting. One
   function in `state/` applies it: `answerStands` against the outbox's unsent set, `settle` what
   stands, forget an id the pool does not have. `reread`, `rereadAll`, `item()`, `routing.reread`
   and `walk`'s item half all go through it. `settle` stays the one path for an operation's own
   answer. CONTEXT.md gains the term in Phase 2, and the code and spec use it.
2. **A watcher whose read does not reach its mark reads the surfaces again**, through the path a
   return from unreachable already takes (`readAfterReturn`). It does not page back through the
   log. _Re-decided 2026-12-12, option (a): that path reads again only a surface drawn from the
   cache, so it is forced for every drawn surface here, the pool's own answers included: the same
   walk from an empty page. Refined within that intent after the review's third pass (#17): a page
   the pool answered is joined to its walked tail, as arriving at the queue does, so a deep surface
   keeps its depth, marks and selection; the whole page kept beside a filtered one is read too
   (#19)._
3. **An entry another process sent is re-read when it leaves this outbox.** Its targets go through
   the read-back when it leaves through the outbox's re-read of the store or through `forget()`.
   What counts as unsent is not narrowed.
4. **The client answers when one operation has gone.** It is a method taking an operation id, and
   it resolves once that operation has landed or been refused. `firing.ts` takes the id at the
   gesture and waits on it. `undrained` is not widened.
5. **Renames:**

| Today | Where | Becomes |
|---|---|---|
| `reconciled(state, id)` | `state/state.ts` | `placed` |
| `reconciled()` | `outbox/outbox.ts` | `fromStore` |
| `watching(transport, …)` | `client.ts` | `reporting` |
| `sweep()` | `client.ts` | `drainAndRefresh` |
| `outbox.sending()` | `outbox/outbox.ts` | `sendingHere` |
| `held` / `settle` / `settled` beyond the above | client | renamed case by case where they collide; `settle` keeps meaning an operation's own answer; each rename listed in the PR |

The action watcher keeps `watching`.

6. **A changed pool identity drops destinations, templates and tags too**, as `client.md` and
   ADR 23 say. `rebuilt()` follows the spec, and the spec does not change.
7. **An answer that lands draws what is still to send over it** *(decided 2026-12-12, option (a),
   from the review's finding 15)*. Where an operation lands while others on the same item are
   still to send, the cache draws the pool's answer with their optimistic changes applied again on
   top, in outbox order, by each kind's own apply. A read-back still never replaces a copy with
   operations still to send.

---

## Tasks

### Phase 0: branch

Depends on [#148](https://github.com/palmdrop/notemap/pull/148), which changes `outbox.ts`, being
merged.

- [x] _(2026-12-12)_ Create branch `agent/client-cache-and-catching-up` from `main` once #148 has merged

### Phase 1: the outbox's own bugs

Depends on Phase 0 only. Small; it settles the outbox before anything builds on it.

- [x] _(2026-12-12)_ **A store error after the pool accepted an operation is recorded as a refusal.** In
      `outbox.ts` `send()`, `drop` and the follow-up `enqueue` share the `try` with `deps.send`,
      so a store failure after landing undoes an operation the pool took. Only `deps.send` is
      the pool's answer. A failure after landing is reported, and the entry is settled as
      landed. Test: the store throws on `removeOperation` after a successful send, the
      optimistic change stands, and no refusal is recorded.
- [x] _(2026-12-12)_ **A tag or archive undo restores a snapshot.** `outbox/kinds/tags.ts` and `archive.ts`
      write back `previous.tags` or `previous.archivedAt`. When two operations on one item are
      unsent and the first is refused, the second's change is wiped out. Each undo reverts only
      its own change, as `edit`'s already does. Tests: tag A then tag B with A refused, and B
      stays; tag, then archive, with the tag refused, and the archive stays.
- [x] _(2026-12-12)_ Spec: `client.md` on what a refusal's undo reverts
- [x] _(2026-12-12)_ Verify: `pnpm --filter @notemap/client test`, typecheck, lint
- [x] _(2026-12-12)_ Commit

### Phase 2: one rule for a read's answer

Depends on Phase 1. Decision 1.

- [x] _(2026-12-12)_ **Read-back** in CONTEXT.md (decision 1)
- [x] _(2026-12-12)_ The read-back function, in `state/`, with unit tests:
  - an unsent operation keeps the optimistic copy;
  - an older answer loses to a newer copy;
  - an answer that stands is settled onto the right pages;
  - a missing item is forgotten.
- [x] _(2026-12-12)_ `reread`, `rereadAll`, `item()`, `routing.reread` and `walk`'s item half use it. `item()`
      still returns what the pool answered: the caller asked for the pool's copy, even when the
      cache keeps the optimistic one.
- [x] _(2026-12-12)_ Tests at the client level:
  - opening an item with an unsent tag keeps the tag drawn;
  - opening an item the pool has processed takes it off the queue;
  - `routing.reread` while a tag is unsent keeps the tag.
- [x] _(2026-12-12)_ Spec: `client.md` states the rule once, where it describes how the cache is written, and
      the per-path wording that disagrees with it goes
- [x] _(2026-12-12)_ Verify: client tests, typecheck, lint; `pnpm --filter @notemap/client mutation` over the
      changed files, reading every survivor in the new function
- [x] _(2026-12-12)_ Commit

### Phase 3: catching up

Depends on Phase 2. Decisions 2 and 3.

- [x] _(2026-12-12)_ **The watcher applies only the newest page.** In `actions/watching.ts` `since()`, `more` is
      computed and then dropped before `applied`. When it is true, the decision-2 path runs.
      Test: 30 actions since the mark, with the oldest processing a queued item, and the row
      leaves.
- [x] _(2026-12-12)_ **The watcher swallows `applied()` errors after moving its mark.** Only `read()` sits in the
      `try`. An `applied` error goes to the client's `report`. Test: an `applied` that throws is
      reported.
- [x] _(2026-12-12)_ **Another process's entry leaves the outbox and nothing rereads.** In `outbox.ts`, the
      "theirs" branch of `reconciled()` and `forget()` hand their targets to the decision-1 read.
      Test: an entry restored from a shared store and leased by "another process" lands
      elsewhere and leaves through `reconciled()`, and the processed row leaves this queue.
      This is the case in review caught-up-leaves-unsent #1.
- [x] _(2026-12-12)_ Spec: `client.md`, on catching up, on a page that does not reach the mark, and on entries
      from another process
- [x] _(2026-12-12)_ Verify: client tests, typecheck, lint, mutation as in Phase 2
- [x] _(2026-12-12)_ Commit

### Phase 4: a trigger tag waits for its own operation

Depends on Phase 1. Decision 4. Independent of Phases 2–3.

- [x] _(2026-12-12)_ The client method that resolves when one operation has landed or been refused (decision 4)
- [x] _(2026-12-12)_ `firing.ts` `landed()` waits for the tag's own operation, taken at the gesture
- [x] _(2026-12-12)_ Test, UI level: tag the item with a trigger tag, then another tag; the row is not dropped
      and redrawn (review caught-up-leaves-unsent #3)
- [x] _(2026-12-12)_ Spec: `shell.md` where it describes a trigger tag's firing; `client.md` for the new
      surface
- [x] _(2026-12-12)_ Verify: `pnpm -r --no-sort --silent test`, typecheck, lint
- [x] _(2026-12-12)_ Commit

### Phase 5: small client bugs

Depends on Phase 0 only.

- [x] _(2026-12-12)_ **Sign-out on a cold start leaves pool settings in the store.** In `state/persist.ts`
      `whole()`, the `value !== held` filter drops the write of `undefined` when `held` was
      `undefined`. Use a skip of the first value, compared by value. Test: start cold, sign out,
      and hydrate again; no settings come back.
- [x] _(2026-12-12)_ **`rebuilt()` keeps destinations, templates and tags,** where `client.md` and ADR 23 say a
      changed pool identity drops them (decision 6). It drops them. Test: an identity change
      leaves no destinations, templates or tags cached.
- [x] _(2026-12-12)_ **`close()` does not flush the persist queue.** `persist` returns a way to wait for queued
      writes and to stop. `close()` awaits it, and a closed client writes nothing more. Test:
      writes queued before `close()` are in the store after it resolves.
- [x] _(2026-12-12)_ Spec: `client.md`
- [x] _(2026-12-12)_ Verify: client tests, typecheck, lint
- [x] _(2026-12-12)_ Commit

### Phase 6: renames

Depends on Phases 1–5, so the renames do not fight open work. Decision 5.

- [x] _(2026-12-12)_ Each agreed rename, done mechanically across the monorepo, `apps/ui` included
- [x] _(2026-12-12)_ CONTEXT.md updated where a new name is a domain word
- [x] _(2026-12-12)_ Verify: `pnpm -r --no-sort --silent test`, typecheck, lint
- [x] _(2026-12-12)_ Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve

---

## Unknowns

- **Can the reread after a refusal go through `answerStands`?** It should, since an optimistic
  change leaves `modifiedAt` alone and a refused entry is not unsent. If a kind turns out to
  move `modifiedAt` optimistically (the edit kind is the one to check), the refusal path keeps
  an unguarded settle and the plan says why. _Resolved 2026-12-12: yes. Only an optimistic capture
  sets `modifiedAt`. It was stamped with its capture time, which the pool does not answer it with:
  the pool stamps `modifiedAt` on its own clock. An optimistic capture is now stamped before any
  instant the pool can stamp, so every answer stands against it (review #4)._
- **Is `walk`'s item half separable from its page half?** `surfaces/reads.ts:186-213`
  interleaves the two. If separating them costs more than it removes, `walk` keeps its own
  loop over the shared predicate, and the other four paths still converge. _Resolved 2026-12-12:
  separable. `walk` reads back the page's items first, then builds the page from what stood._
- **Does reading the surfaces again on `more` flicker the queue?** `readAfterReturn` re-enters
  the first pages. If it visibly redraws, Phase 3 instead re-reads only the items the page
  named, through `rereadAll`, and accepts that actions older than one page are missed until
  the next read. _Resolved 2026-12-12: `readAfterReturn` reads again only a surface drawn from the
  cache, so decision 2 was re-decided to force it for every drawn surface. It does not flicker:
  a UI test holds the rows still on the queue to the same elements in the same order. A surface
  walked past its first page is cut back to it._
- **Do other tests rely on the current unguarded writers?** Client and UI tests may assert
  that `item()` overwrites a pending copy. Each such test is read, not just updated: if it
  encodes intended behaviour, the decision is reopened. _Resolved 2026-12-12: none encoded intended
  behaviour. Seven tests passed only on fixtures a pool could not answer: an item read answered
  with a routing record or an empty list, an empty feed beside a queue of two, a newest-first feed
  served oldest-first, and an item in a route's window answered with no routing. The fixtures were
  corrected._

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

Every new test must fail with its fix reverted. Check that before committing, and say which ones
were checked. A race test asserts that the mechanism ran, not only the end state (see the
caught-up review, #4–5).

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Then add a `Shipped:` entry to every spec listed above**, dated, describing at a high level what landed and linking back to this plan. No implementation details, no granular tasks. A plan marked Done whose spec has no matching `Shipped:` entry is an error the `review` skill will flag.
