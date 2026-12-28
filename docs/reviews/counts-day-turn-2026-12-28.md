# Review: The client reads today's count again when the day turns

**Date**: 2026-12-28
**Status**: Open
**Scope**: `git diff origin/HEAD...HEAD` (PR #195): `packages/client/src/counts/`, `packages/client/src/client.ts`, `packages/client/src/types.ts`, `apps/ui/src/components/frame/`
**Plan**: `docs/plans/done/counts-day-turn.md`
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`

---

## Overall

The move into the client is right, and the fixes work for a phone and for a tab that is hidden and
shown again. `pnpm check` is green. The Goal is broken in one case: a desktop that sleeps with the
tab visible. `capturedToday` only goes `undefined` when the timer fires or `watched(true)` is
called, and in that case neither happens in time, so yesterday's count sits next to today's date
(1). This is a regression from the Glance effect this PR removes. Two guards that each matter in
practice have no test behind them, and one of the new tests was written to cover one of them but
covers nothing (2).

---

## Bugs

### 1. A desktop that sleeps with the tab visible shows yesterday's count as today's

`packages/client/src/counts/counts.ts:75`, `:130`. The plan's own premise is that a timer runs on a
monotonic clock that stops while the device sleeps. Its answer to that is `watched(true)`, which the
web shell sends only on `visibilitychange` (`apps/ui/src/lib/client/reachable.svelte.ts:108`).
Closing a laptop lid or suspending the machine with the tab in front does not change visibility,
least of all on Linux, where nothing tracks occlusion. So nothing tells the counts the day has
turned:

```
read at 09:00 → timer armed for 15h → sleep 18:00–08:00 (9h of the 15h run)
→ wake 08:00, tab still visible: no visibilitychange, so looked() is never called
→ today.svelte.ts's 60s tick turns the date square to the new day within a minute
→ counts' `today` is still yesterday's midnight; capturedToday is still yesterday's `captured`
→ the timer fires at 14:00; yesterday's number shows as today's all morning
```

Before this PR a drawn Glance (always drawn on a wide screen) re-read within 60s of waking, because
its effect followed `today.now`. Now the wide screen shows the same stale number the plan set out to
remove, and it lasts for however much of the timer was left when the device went to sleep.

Fix: the client compares the day on a short interval that reads the clock without asking the pool,
the same thing `apps/ui/src/lib/time/today.svelte.ts` already does every 60s. Alternatively, it
re-arms the midnight timer in chunks of at most an hour. Either way the request still goes out only
when the day has actually changed. The plan's "no once-a-minute poll" reads as a rule against
polling the pool, and a clock comparison costs the pool nothing. If the developer wants to keep that
rule, the alternative is for the web shell to call `client.watched(true)` on `focus`/`pageshow` as
well. That is weaker, because a laptop woken with the window already focused fires neither.
`client.md` ("A device asleep at midnight holds the timer back, so being watched again looks at the
clock too") changes with whichever is chosen.

**Outcome:** fixed in `78f2f6c4`. The timer waits until the next local midnight or 60s, whichever is
sooner. On the same day it reads only the clock; the pool is asked only on a turn. `watched(true)`
still turns at once. Tested by waking past midnight with fake timers advanced only 60s, and by ten
minutes on one day asking the pool nothing. `client.md` updated.

---

## Design

### 2. Two guards nothing checks, one behind a test written to cover it

`packages/client/src/counts/counts.ts:74`, `:83`; `counts.test.ts:209`. Both survive being reverted:
the first with `counts.test.ts` green, the second with all 703 of the client's tests green.

- **`if (stopped) return;` in `armTurn`.** The test "leaves nothing armed once closed, though looked
  at again while a read was out" sets up the right state (a read out, `again` set by the turn) but
  never settles that read, so the re-read that would arm a timer after `close()` never runs. Remove
  the guard and it still passes, because `turn()` already cleared the timer. Without the guard, a
  CLI `capture --wait` closed while a counts read is out would arm a timer of up to 24h on a closed
  client, and the process stays open until midnight. The `stop()` doc comment ("Arms no turn of the
  day from here on") claims this guarantee, so by the AGENTS rule a test has to back it. Settle the
  held read (`night.answer(...)` or a rejection) after `close()`, then count timers.
- **`armTurn()` in `turn()`'s same-day branch.** The web shell calls `watched(true)` every time the
  tab is shown, and `looked()` → `turn()` clears the timer before it checks the day. If the branch
  did not re-arm, the first tab switch of the day would leave no turn armed. Add a test that is
  looked at on the same day and then crosses midnight.

Each should fail with its line reverted (AGENTS: "A new test must fail with its fix reverted"). The
plan's task line says every test was checked this way, and for the first test that is not true.

**Outcome:** fixed in `78f2f6c4`. Both guards now have tests, and each test fails with its line
reverted: close with a read out, then settle it and count timers; watched on the same day, then
cross midnight.

---

## Minor

### 3. `looked` is a second word for being watched

`packages/client/src/counts/counts.ts:52`. The client's word is `watched` (`Client.watched`,
`reach.watched`, `actions.watched`), and their siblings take `watched(yes)`. The counts get
`looked()`. A reader tracing `watched` through `client.ts:440` finds two names for one signal. Use
`watched()`, following its siblings, or check `CONTEXT.md` if "look" is meant to be a separate term.

**Outcome:** fixed in `78f2f6c4`; renamed to `watched()`.

---

## Non-issues

- **The queue's count survives the turn.** This is a plan decision: only `captured` is tied to a
  day.
- **`read()` sets `today` itself.** A read that runs after midnight but before the timer fires
  (for example from `stale()` after a drain) turns the day as a side effect. That is correct, and
  `distinctUntilChanged` stops a repeat emission on the same day.
- **DST.** `setDate(+1)` then `setHours(0)` lands on local midnight. Where midnight does not exist,
  JS resolves forward to the first valid instant. A timer that fires a moment early hits the
  same-day branch and re-arms.
- **The read after `close()` that the `again` flag queues.** It goes through the api, whose signal
  `close()` has already aborted, so nothing reaches the network.
- **`CountsDeps.now` is now required.** It has one caller, `createClient`, and that caller passes
  the client's clock.
- **`watched(true)` re-arms the timer even on the same day.** It recomputes the delay from the
  clock, which also corrects drift from a sleep that ended the same day.
- **Specs.** `client.md` and `shell.md` describe what landed, and the dash in `shell.md` matches
  Glance's `?? "–"`. Beyond (1), nothing in them is out of date.
