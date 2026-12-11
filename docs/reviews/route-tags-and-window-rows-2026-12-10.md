# Review: route tags, and the rows kept through their windows (PR #145)

**Date**: 2026-12-10
**Status**: Resolved
**Scope**: the whole of PR #145 (`agent/route-tag-question-at-once`, against `a3bda045`): `apps/ui/src/lib/{asked,firing,firings.svelte}.ts`, `apps/ui/src/components/{queue/Queue,primitives/controls/TagSet,capture/Capture,item/Tags}.svelte`, their tests, `apps/ui/src/testing/pool.ts`, `docs/specs/shell.md`
**Spec**: `docs/specs/shell.md` (the row in its window, the trigger tag's question, the shell drawing what it just did)

---

## Overall

The question-at-once half holds up. The earlier review's fixes are in, and nothing in the later
commit undoes them. The Queue half fixes the stale row correctly. The `held` subscriptions are
sound under Svelte 5: the effect tracks `windowed` alone, reads `seen` untracked, and
`SvelteMap.set` reads no signal. The awaited row fixes the developer's phone case, but only for
sends shorter than ten seconds. The `SENDING` cap gives up on any tag or capture still in the
outbox after ten seconds, and the bug returns. Two cases hit it: a capture carrying a photo,
whose bytes upload inside the capture's own drain, and a tag made offline. Holding the row from
the drain on, with no time limit, fixes both and needs no cap (1). Routes by hand appear to have
the same drop-and-redraw gap (2). Typecheck, tests and lint pass on the branch.

---

## Bugs

### 1. The ten-second `SENDING` cap brings bug (b) back for slow sends and offline tags

`apps/ui/src/lib/firing.ts:164-212`: `sent()` gives up after 10 s. `sayItFired` then returns
without a firing and lets go of the row. Two cases that happen in normal use:

```
phone capture with a photo + route/x
  → the capture op's drain uploads the bytes first (packages/client/src/assets/assets.ts `uploaded`)
  → over 10 s on a phone connection → sent() resolves false → release()
  → the capture lands; settle takes it off the queue in that emission
  → no firing, no awaited hold → the row vanishes before its window, as in (b)

tag route/x offline, reconnect after 10 s
  → sent() already gave up → drain on return → pool takes the item off the queue
  → row gone; the cancel shows only when the log is next polled, with most of the window spent
```

The cap also does nothing useful while waiting. Before the drain, the pool has not taken the
item off the queue, so holding it then keeps nothing on screen that would otherwise leave. And
where something else did take it off locally (a discard made offline after the tag), the hold
keeps a discarded row drawn.

The outbox already decides when the wait ends. A refused operation is never in `undrained`, and
`drop()` takes the operation out of the outbox and applies the pool's answer in one `state.update`
(`packages/client/src/outbox/outbox.ts:174-198`), so the emission in which the item leaves
`undrained` is the same one that takes its row off the queue. Svelte draws again on a microtask.
A hold taken synchronously inside that subscriber callback is therefore in place before the
queue is drawn without the row. A hold taken after an `await` is not, because the flush was
queued first.

Fix: drop `SENDING` and the timer, and take the hold where the item leaves `undrained`:

```ts
function landed(item: string): Promise<() => void> {
  return new Promise((done) => {
    let finished = false;
    const watching = client.undrained.subscribe((held) => {
      if (finished || held.has(item)) return;
      finished = true;
      // In the emission that takes the row off the queue: a microtask later,
      // the list would already have been drawn without it.
      done(firings.awaiting(item));
      queueMicrotask(() => watching.unsubscribe());
    });
  });
}
```

`sayItFired` becomes `const release = await landed(item); try { … } finally { release(); }`,
with no early return for a send that has not landed. Update its docblock: offline it waits rather
than staying quiet. Update `firings.awaiting`'s docblock (`firings.svelte.ts:166-170`) to "once
what carried the tag has reached the pool". Amend `shell.md:1632-1636` to say the row is kept
from the moment what carried the tag reaches the pool, not from the moment the tag is sent,
and that the wait for the send has no limit. Tests:

- `firing.test.ts:68` asserts the opposite of the new rule. Before `arrive()`,
  `firings.awaited` should be `[]`.
- Add a case where the capture's POST answers after more than 10 s (fake timers) and the firing
  still opens.
- Add a case where a tag made while unreachable has its route said once the pool is back.

---

## Design

### 2. A route by hand likely has the same drop-and-redraw gap

`apps/ui/src/components/quick/Quick.svelte:67-71`: `client.routing.route` calls
`deps.processed`. That updates the state, which takes the item off the queue, and then resolves
through several `await`s before `routedHere` opens the firing. Svelte's flush was queued at the
update and runs first. For the selected row, `heldRow` covers the gap. But on a phone the quick
route opens on an unselected row (Queue.test.ts:2811, "an index line swipes left to the route
without being selected"). So the row is dropped for one flush and drawn again, which is the
shape the developer saw with the tag sheet. The existing window test (Queue.test.ts:2412) opens
the firing before the queue changes, so it cannot see this. Not reproduced; this is from reading
the code.

Fix: first write a Queue test that routes an unselected row through Quick and asserts the row's
DOM node is the same one before and after (see 4). If it fails, wrap the call in Quick:
`const release = firings.awaiting(id); try { … routedHere(record); … } finally { release(); }`.

### 3. `firings.clear()` belongs with the other module-state resets

`apps/ui/src/testing/pool.ts:86-89`: `pool.ts` stands in for `$lib/client`. `firings` is UI
state, not the client's, and `src/testing/dom.ts:205-224` (the setup file's `beforeEach`) is
already where module-level UI state is forgotten (`forgetDescriptions`, `forgetEveryName`,
`clearDraft`, …). Move `firings.clear()` there and put `pool.ts`'s `afterEach` back to
`client.close()` alone, with its original comment. Once that is in, these per-file clears are
redundant: `Routing.test.ts:10-12` (the whole `afterEach`), `Item.test.ts:1012`,
`Queue.test.ts:2456` and `:2485`, and the `firings.clear()` lines in the `afterEach` hooks of
`Process.test.ts:52`, `StatusLine.test.ts:42` and `Quick.test.ts:20`. The two at the end of
Queue tests never ran when an assertion above them failed. Leave `firings.svelte.test.ts` as it
is: its own `beforeEach` runs under fake timers.

### 4. The awaited-row Queue test checks neither the timing nor the detach

`apps/ui/src/components/queue/Queue.test.ts:2532-2555` takes the hold by hand, before
`client.tag`, so it says nothing about when the real code takes it. That timing is the whole of 1.
And `not.toBeNull()` also passes for a row that was dropped and drawn again, which is the
detached-sheet bug the developer hit. Drive it through `tagged("one", "route/research")` with
`/routing` answering only when the test says so. Capture the row's node before the drain and
assert `toBe` that same node after it and after a `tick()`. Then answer with no records and
assert the row goes.

---

## Minor

### 5. `windowed` is parsed twice, and why it is a string is not said

`apps/ui/src/components/queue/Queue.svelte:188-220`: `(windowed === "" ? [] : windowed.split(" "))`
appears in both the effect and `inWindow`. Derive the list once:
`const keptIds = $derived(windowed === "" ? [] : windowed.split(" "));`. It recomputes only when
the string changes. Use it in both places. The string itself needs a one-line why that the code
cannot give: `firings.now` ticks every second, and a string compares equal, so the subscriptions
are not redone each tick.

### 6. "wait for the answers" says the keys are deferred; they are dropped

`docs/specs/shell.md:2912`: `` `⏎`, `⇥` and `↑↓` wait for the answers `` reads as if the keys
were queued. `onkeydown` swallows them (`TagSet.svelte:471-480`). Write: `` `⏎`, `⇥` and `↑↓` do
nothing until it asks ``.

### 7. Fake timers are not restored if the test fails

`apps/ui/src/lib/firing.test.ts:90-95`: `vi.useRealTimers()` runs only if `await saying`
resolves. Put it in a `try/finally`, or in an `afterEach` in the file, so a failure does not
leave later tests in the file on fake timers.

### 8. The test comment repeats the template's

`apps/ui/src/components/primitives/controls/controls.test.ts:634-635` restates the comment at
`TagSet.svelte:555-556`. Drop the one in the test.

### 9. `seen` never forgets which items were on the queue (from before this PR; widened by it)

`Queue.svelte:9`, `:158-180`: only the 500 cap ever deletes from `seen`. Take an item that was on
the queue once, whose window has since closed. Route it again from the feed or the item page (or,
now, send it a second trigger tag), and `seen.has` lets it into `inWindow`. The row is drawn back
on the queue, and the `first` check in the `asked` effect, which exists to stop exactly that, is
skipped. The awaited path extends this to the look-up. **No change in this PR**: raise it with
the developer as a follow-up. The fix is to forget an id once it leaves the kept set, and where
that happens needs designing.

---

## Non-issues

- **Writing `seen` from a subscription inside an effect**: the callback runs synchronously on
  subscribe, inside the effect. `seen.has` is untracked there, and `SvelteMap.set` only
  increments sources and reads none, so the effect depends on `windowed` alone and cannot loop.
  A new copy only re-renders when the object differs (`distinctUntilChanged` upstream,
  `prev !== value` in `SvelteMap`).
- **`sent()`'s `queueMicrotask` unsubscribe**: the subscriber can fire before `watching` is
  assigned. Deferring the unsubscribe is right, and the `finished` flag stops a second resolve.
- **Other stale copies**: the feed, the item page and the selected row (`heldRow`) all read
  `client.feed` or `client.held` live. `seen` is the only snapshot.
- **Batch tagging**: `StatusLine.svelte:172-197` opens a batch's firings in the `batches`
  subscriber, in the same emission that settles the batch. No gap.
- **`awaiting` leaking**: the release is in a `finally`, and every request under it is bounded by
  the client's timeout. A release that runs after `firings.clear()` on sign-out deletes an entry
  that is already gone.
- **An unrelated operation stuck on the same item**: the outbox chains operations by target, so
  the tag cannot reach the pool before it anyway. A refused one is never in `undrained`.
- **`shrink-0` only in field mode**: outside the `unfold` transition, `min-width: auto` already
  keeps a chip whole, so the class matters only in the one-row strip.
- **`taking` as a plain `let`**: nothing draws it. It only guards the `asking.then` callback.
- **`askAhead` asking again each time the line opens**: `described` returns the promise already
  in flight or held, and describing never leaves the daemon. Only a destination that refused is
  asked again.
- **Earlier commits**: the 2026-12-09 resolution still holds. Nothing in `b88450e6` contradicts it.

---

## Resolution

1. Fixed. `SENDING` and its timer are gone. `landed()` takes the hold inside the `undrained` subscriber, in the emission that takes the row off the queue, and `sayItFired` waits on it without a limit. The docblocks and `shell.md` say the row is kept from when what carried the tag reaches the pool. `firing.test.ts` checks that nothing is held before the send lands, that a capture whose POST takes 20 s still has its route said, and that a tag made offline has its route said once the pool is back. A Queue test fails when the hold is taken one microtask late (checked by hand).
2. Fixed. The gap was real. A Queue test routing an unselected row by hand saw the row dropped and drawn again. `routeHere()` in `lib/firing.ts` holds the item from the request until `routedHere` has drawn the route. Quick and the process surface both route through it now, and the spec names a route by hand as kept too.
3. Fixed. `firings.clear()` is in the setup file's `beforeEach` (`testing/dom.ts`), `pool.ts` is back to `client.close()` alone, and the per-file clears are gone. `Routing.test.ts` keeps its `afterEach` for `vi.useRealTimers()`.
4. Fixed. The test drives `tagged()`, with `/routing` answering when the test says so. It checks that the row is the same node (`toBe`) and was never taken out of the document (a `MutationObserver`). Then it answers with no records and the row goes.
5. Fixed. `keptIds` is worked out once. The `windowed` docblock says why it is a string.
6. Fixed. The spec now says "do nothing until it asks".
7. Fixed. An `afterEach` in `firing.test.ts` restores real timers.
8. Fixed. The test comment is gone.
9. Fixed here, at the developer's call. `seen` holds only what the queue draws: the rows on it, the kept ones, and the selected row. Anything else is forgotten, so the 500 cap is gone, and a window that closed while the queue was away is forgotten when it is drawn again. An item read after a reload is remembered only while it is still kept. Queue tests cover a route again after the row left, after the queue was away, after a reload read that outlived the window, and on a row still selected.
