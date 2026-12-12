# The client's cache and catching up

**Date**: 2026-12-12
**Status**: Todo
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`
**Closed**:

---

## Goal

> Every read writes the pool's answer into the client's cache under one rule, and a client that
> was asleep, or sharing its store with another process, draws what the pool holds without waiting
> for an unrelated read. Each bug below has a test that fails without its fix.

Phase 2 of [the audit](audit-2026-12.md). This bug class is behind the last three reviews:
[caught-up-leaves-unsent](../reviews/caught-up-leaves-unsent-2026-12-11.md),
[route-tag-question-at-once](../reviews/route-tag-question-at-once-2026-12-09.md) and
[route-tags-and-window-rows](../reviews/route-tags-and-window-rows-2026-12-10.md). Each fix so far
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

## Decisions to settle before Phase 2

These shape the API, so they are the developer's (AGENTS.md).

1. **One function for "a read's answer", in `state/`.** Proposed name: `readBack(state, items)`.
   It applies `answerStands` against the outbox's unsent set, settles what stands, and forgets
   an id the pool does not have. `reread`, `rereadAll`, `item()`, `routing.reread` and `walk`'s
   item half all go through it. `settle` stays as the single path for an operation's own
   answer. The name needs to come from CONTEXT.md vocabulary, or the glossary needs a term.
2. **What a watcher does when one read does not reach its mark (`more`).** Two options:
   - **(a) Read the surfaces again,** as a return from unreachable already does
     (`readAfterReturn`). This is one code path, cheap, and correct whatever was missed.
   - **(b) Page back through the log to the mark** and apply every action. This is exact, but it
     is unbounded after a long sleep, and nothing else in the client walks the log backwards.

   Recommendation: (a).
3. **Entries another process sent, once they leave this outbox.** When an entry restored from
   the shared store leaves through `reconciled()`'s "theirs" branch or through `forget()`,
   reread its targets through the rule in decision 1. The alternative is to narrow what counts
   as unsent to entries this process will settle. That touches every caller of `undrained` and
   moves the stale window rather than closing it. Recommendation: reread.
4. **A trigger tag waits for its own operation.** In `apps/ui/src/lib/firing.ts`, `landed()`
   waits for the item to leave `undrained`, so a second operation on the item holds the row and
   it slides out and back. The fix is to wait for the tag's own operation id to leave the
   outbox. This needs the client to say when one operation has gone. Proposed: an
   `outbox`-level "has this operation left" observable keyed by operation id, rather than
   widening `undrained`. The shape is settled with the developer.
5. **Renames.** Several names collide in the client:
   - `reconciled` means page placement in `state.ts` but re-reading the store in `outbox.ts`;
   - `watching` is both the transport wrapper and the action watcher;
   - `held` has six meanings;
   - `settle`/`settled` has five;
   - `sweep()` clashes with the glossary's **Sweep**;
   - `outbox.sending()` means "started in this process", while the state `"sending"` means
     "leased by anyone".

   Proposed names are written into Phase 6 once agreed. Only the colliding names are in scope;
   nothing else is renamed.

---

## Tasks

### Phase 0: branch

Depends on [#148](https://github.com/palmdrop/notemap/pull/148), which changes `outbox.ts`, being
merged.

- [ ] Create branch `agent/client-cache-and-catching-up` from `main` once #148 has merged

### Phase 1: the outbox's own bugs

Depends on Phase 0 only. Small; it settles the outbox before anything builds on it.

- [ ] **A store error after the pool accepted an operation is recorded as a refusal.** In
      `outbox.ts` `send()`, `drop` and the follow-up `enqueue` share the `try` with `deps.send`,
      so a store failure after landing undoes an operation the pool took. Only `deps.send` is
      the pool's answer. A failure after landing is reported, and the entry is settled as
      landed. Test: the store throws on `removeOperation` after a successful send, the
      optimistic change stands, and no refusal is recorded.
- [ ] **A tag or archive undo restores a snapshot.** `outbox/kinds/tags.ts` and `archive.ts`
      write back `previous.tags` or `previous.archivedAt`. When two operations on one item are
      unsent and the first is refused, the second's change is wiped out. Each undo reverts only
      its own change, as `edit`'s already does. Tests: tag A then tag B with A refused, and B
      stays; tag, then archive, with the tag refused, and the archive stays.
- [ ] Spec: `client.md` on what a refusal's undo reverts
- [ ] Verify: `pnpm --filter @notemap/client test`, typecheck, lint
- [ ] Commit

### Phase 2: one rule for a read's answer

Depends on Phase 1, and on decision 1.

- [ ] The function from decision 1, in `state/`, with unit tests:
  - an unsent operation keeps the optimistic copy;
  - an older answer loses to a newer copy;
  - an answer that stands is settled onto the right pages;
  - a missing item is forgotten.
- [ ] `reread`, `rereadAll`, `item()`, `routing.reread` and `walk`'s item half use it. `item()`
      still returns what the pool answered: the caller asked for the pool's copy, even when the
      cache keeps the optimistic one.
- [ ] Tests at the client level:
  - opening an item with an unsent tag keeps the tag drawn;
  - opening an item the pool has processed takes it off the queue;
  - `routing.reread` while a tag is unsent keeps the tag.
- [ ] Spec: `client.md` states the rule once, where it describes how the cache is written, and
      the per-path wording that disagrees with it goes
- [ ] Verify: client tests, typecheck, lint; `pnpm --filter @notemap/client mutation` over the
      changed files, reading every survivor in the new function
- [ ] Commit

### Phase 3: catching up

Depends on Phase 2, and on decisions 2 and 3.

- [ ] **The watcher applies only the newest page.** In `actions/watching.ts` `since()`, `more` is
      computed and then dropped before `applied`. When it is true, the decision-2 path runs.
      Test: 30 actions since the mark, with the oldest processing a queued item, and the row
      leaves.
- [ ] **The watcher swallows `applied()` errors after moving its mark.** Only `read()` sits in the
      `try`. An `applied` error goes to the client's `report`. Test: an `applied` that throws is
      reported.
- [ ] **Another process's entry leaves the outbox and nothing rereads.** In `outbox.ts`, the
      "theirs" branch of `reconciled()` and `forget()` hand their targets to the decision-1 read.
      Test: an entry restored from a shared store and leased by "another process" lands
      elsewhere and leaves through `reconciled()`, and the processed row leaves this queue.
      This is the case in review caught-up-leaves-unsent #1.
- [ ] Spec: `client.md`, on catching up, on a page that does not reach the mark, and on entries
      from another process
- [ ] Verify: client tests, typecheck, lint, mutation as in Phase 2
- [ ] Commit

### Phase 4: a trigger tag waits for its own operation

Depends on Phase 1, and on decision 4. Independent of Phases 2–3.

- [ ] The client says when one operation has left the outbox (decision 4)
- [ ] `firing.ts` `landed()` waits for the tag's own operation, taken at the gesture
- [ ] Test, UI level: tag the item with a trigger tag, then another tag; the row is not dropped
      and redrawn (review caught-up-leaves-unsent #3)
- [ ] Spec: `shell.md` where it describes a trigger tag's firing; `client.md` for the new
      surface
- [ ] Verify: `pnpm -r --no-sort --silent test`, typecheck, lint
- [ ] Commit

### Phase 5: small client bugs

Depends on Phase 0 only.

- [ ] **Sign-out on a cold start leaves pool settings in the store.** In `state/persist.ts`
      `whole()`, the `value !== held` filter drops the write of `undefined` when `held` was
      `undefined`. Use a skip of the first value, compared by value. Test: start cold, sign out,
      and hydrate again; no settings come back.
- [ ] **`rebuilt()` keeps destinations, templates and tags;** `client.md:112` and `:920` say they
      are dropped. Settle with the developer which is meant, then align the code or the spec.
      Test whichever holds.
- [ ] **`close()` does not flush the persist queue.** `persist` returns a way to wait for queued
      writes and to stop. `close()` awaits it, and a closed client writes nothing more. Test:
      writes queued before `close()` are in the store after it resolves.
- [ ] Spec: `client.md`
- [ ] Verify: client tests, typecheck, lint
- [ ] Commit

### Phase 6: renames

Depends on Phases 1–5, so the renames do not fight open work. Decision 5 settles the names.

- [ ] Each agreed rename, done mechanically across the monorepo, `apps/ui` included
- [ ] CONTEXT.md updated where a new name is a domain word
- [ ] Verify: `pnpm -r --no-sort --silent test`, typecheck, lint
- [ ] Commit, open the PR, review it with an Opus reviewer into `docs/reviews/`, resolve

---

## Unknowns

- **Can the reread after a refusal go through `answerStands`?** It should, since an optimistic
  change leaves `modifiedAt` alone and a refused entry is not unsent. If a kind turns out to
  move `modifiedAt` optimistically (the edit kind is the one to check), the refusal path keeps
  an unguarded settle and the plan says why.
- **Is `walk`'s item half separable from its page half?** `surfaces/reads.ts:186-213`
  interleaves the two. If separating them costs more than it removes, `walk` keeps its own
  loop over the shared predicate, and the other four paths still converge.
- **Does reading the surfaces again on `more` flicker the queue?** `readAfterReturn` re-enters
  the first pages. If it visibly redraws, Phase 3 instead re-reads only the items the page
  named, through `rereadAll`, and accepts that actions older than one page are missed until
  the next read.
- **Do other tests rely on the current unguarded writers?** Client and UI tests may assert
  that `item()` overwrites a pending copy. Each such test is read, not just updated: if it
  encodes intended behaviour, the decision is reopened.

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
