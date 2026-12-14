# Review: discarded rows flashing back on the queue; Manual offline (PR #138)

**Date**: 2026-12-05
**Status**: Resolved
**Scope**: `packages/client/src/surfaces/reads.ts`, `packages/client/src/state/state.ts`,
`packages/client/src/client.ts`, `apps/ui/src/components/primitives/blocks/BarAction.svelte`,
`apps/ui/src/components/item/ItemBar.svelte`, and their tests
**Spec**: `docs/specs/client.md` › The queue, `docs/specs/shell.md` › Visual direction

---

## Overall

Both fixes go at the root cause. The flash came from the client's cache: `walk` wrote a read's
answer over an optimistic archive. It did not come from the UI's filtering. Making `walk` use the
watcher's rule (`answerStands`) is the right place for the fix. Manual offline was already refused
correctly everywhere and was only drawn wrong, so the fix belongs in `BarAction`. One real gap
remained. The rule was applied to items the answer named, but not to items an operation still to
send puts *on* a page. A row undiscarded, or captured, just before the queue is read again still
vanished and came back. That is the same defect in the other direction, and the spec bullet this
PR added already promised it was handled.

---

## Bugs

### 1. A read still takes off a row an unsent operation puts on the page

`packages/client/src/surfaces/reads.ts` `walk` — the page's ids come from the pool's answer, and
`rejoined` drops any row inside the fresh window that the answer does not name. The pool cannot
name an item whose unarchive or capture has not reached it yet.

```
undiscard on the item page → back to the queue → head read answers without the item
→ row dropped → unarchive lands → reconciled puts it back
```

The same happens to a capture still being sent when the queue is read to its end, and to the feed
read again after the pool comes back while captures made offline are still draining. This was
there on `main`. It is in scope because it breaks the rule the PR added to `client.md` ("a read
does not take back what moved on"), only from the other side.

Fix: after the page is folded, place every item with an undrained operation whose kept copy
belongs on the page, by rank, where the page reaches (`intoPage`).

---

## Design

None.

---

## Minor

### 2. `client.md` said "discarded" in the client's spec

The new bullet said "an item discarded as the queue is read again". The client spec says archive
throughout, and CONTEXT.md keeps *discard* for the UI.

### 3. `answerStands`' comment claimed less than it does

"Either moved on while the read was out" is wrong for an operation queued *before* the read
started, which also keeps its copy. That case is the one the PR fixes. The inline comment in `walk`
("except of a copy kept…") did not parse.

---

## Non-issues

- **Can a put-back from another device stay hidden?** Only while this client still has an
  operation on the item that has not been sent. That operation's own answer settles the item, and
  the pool's order of writes decides the result. It is the same trade `rereadAll` already made. The
  mirror case (another device archived an item that still has an undrained tag here) draws the row
  until the tag lands. That is the same trade.
- **Can a stale copy stick forever?** No. Optimistic applies never move `modifiedAt`. Archive moves
  only `processedAt`. The pool's `modified_at` is strictly increasing. So a held copy is only newer
  than an answer when the pool said so first. A refused operation leaves the undrained set and the
  next answer replaces its copy.
- **`rereadAll`'s refactor** — behaves the same. Its `unsent` check before `forget` is still needed.
- **ItemBar's Discard taking `why`** — Discard is never refused there. The pair is hidden once the
  item is settled.
- **`aria-disabled` rather than `disabled` on the item's Manual** — the press does nothing, and the
  `m` binding checks the refusal itself (`lib/command/dispatch.ts`).
- **`Item.test`'s "no request sent" assertion** — checked by making `BarAction` ignore `why`. The
  test fails then, so it holds.

---

## Open questions

- **Manual is live while reachability is not known yet**, right after a cold start, for up to the
  probe's three seconds. `client.md` says this is by design: the client starts optimistic, and a
  mark with no time "is not known yet". Greying every action that needs the pool on every cold
  start is a product call, not a fix to this PR.
- **The one grey.** `shell.md` (the queue's quick tier) speaks of "the one grey the shell admits
  for an inert control". The code has three: the row's swipe shelf `opacity-50`, `Box` `text-muted
  opacity-60`, and the bar `opacity-40`. This was already true before the PR. It wants a token and
  a decision about which grey it is.
- **On a phone nothing says why a bar action is greyed.** A title is a hover tooltip. The route
  page meets the requirement to say why through its `otherwise` band. The item page's bar doesn't.
  One option is an `onrefused` that writes the reason on the bar's line, as a main action that
  cannot be taken already does. That is a design decision.

---

## Resolution

1. **Fixed.** `withUnsent` in `reads.ts` places undrained items that belong on the page after every
   read. Tests in `surfaces/reads.test.ts` cover an undiscard still being sent while the queue is
   read again (asserting the row never leaves) and a capture still being sent on a queue read to
   its end. Both fail without the fix. The mock pool in `client.test.ts` › "leaves a capture beyond
   the loaded window" now includes the landed capture on the page that reaches it, as a real pool
   would. Before, it asserted the vanish. The `client.md` bullet now covers this direction.
2. **Fixed.** Says archived.
3. **Fixed.** Both comments reworded.
