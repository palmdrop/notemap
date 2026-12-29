# The client reads today's count again when the day turns

**Date**: 2026-12-28
**Status**: Done
**Spec**: `docs/specs/client.md`, `docs/specs/shell.md`
**Closed**: 2026-12-28

---

## Goal

After the device's local midnight, `counts.capturedToday` never shows the count read for the day
before: it reads `undefined` from the turn until the pool answers for the new day, and the client
reads it again at the turn on its own, whether or not any shell surface is drawn.

Today the only re-read at the turn is an `$effect` in `apps/ui/src/components/frame/Glance.svelte`.
Glance is mounted only while it is drawn (on a phone, while the drawer is open), and the day it
compares against is the day it mounted, not the day the held count was read for. A tab left open
overnight and a drawer opened the next morning shows yesterday's and today's captures as today's.

## Decisions

These are settled. Do not reopen them while implementing.

- **The client owns it.** When to read again is the client's business, not a shell's. The fix
  lives in `packages/client/src/counts/counts.ts`; Glance's day-turn effect goes, and its date
  square stays driven by `today.now`.
- **An answer carries the midnight it was asked from.** `capturedToday` is the held `captured` only
  while that midnight is still the device's; once it is not, it reads `undefined`, so a stale
  number is never drawn while the read for the new day is out. The queue's count is unaffected.
- **A timer for the next local midnight, or a minute, whichever is sooner**, off the injectable
  clock, armed by each read and cleared by `client.close()`. Local date arithmetic (next day, hours
  set to zero), not `+24h`, so a DST day lands on midnight. A firing on the same day reads only the
  clock and re-arms; one on a new day moves the held day, `capturedToday` goes `undefined`, and the
  count is read again.
- **One clock.** `createClient` passes its `now` to the counts, so a test holds it as it holds the
  stamp of an operation.
- Nothing stored changes: counts are held in memory only.

## Unknowns

- **A suspended device.** Browsers schedule timers on a monotonic clock that, on Linux, macOS and
  Android, does not advance while the device sleeps, so a timer armed before a night's sleep can
  fire hours after wake. Settled two ways: being watched again (`client.watched(true)`, which the
  web shell calls when the tab becomes visible) looks at the clock and turns the day if it has; and
  the timer is never armed for more than a minute, which covers a desktop that sleeps with the tab
  in front and so never fires `visibilitychange`. Each look reads only the local clock.

## Tasks

- [x] Branch `agent/counts-day-turn` _(2026-12-28)_
- [x] `counts.ts`: hold the midnight beside the answer; `capturedToday` reads `undefined` once it
      is not the device's; arm a timer for the next local midnight after each read; at the turn,
      move the held day and read again; `stop()` clears the timer and arms no more _(2026-12-28)_
- [x] `client.ts`: pass the client's clock to the counts; stop them on `close()`; `ClientConfig.now`
      says what else it is the clock for _(2026-12-28)_
- [x] `counts.test.ts`, with a held clock and fake timers crossing midnight: the re-read asks with
      the new midnight as `since`; `capturedToday` is `undefined` between the turn and the answer;
      nothing is read after `close()`. Each fails with its fix reverted _(2026-12-28)_
- [x] `Glance.svelte`: drop the day-turn effect; `frame.test.ts` keeps the date turning and no longer
      expects Glance to load _(2026-12-28)_
- [x] `docs/specs/client.md`, `docs/specs/shell.md`: when the count is read again, and what it reads
      across the turn _(2026-12-28)_
- [x] `pnpm check`; commit _(2026-12-28)_
- [x] `watched(true)` on another day than the held count's turns it at once, and re-arms the timer;
      nothing before the first read; tests fail with the fix reverted; `client.md` says what covers
      a sleeping device _(2026-12-28)_
- [x] Review `docs/reviews/counts-day-turn-2026-12-28.md`: the timer is armed for at most a minute,
      so a device woken with the tab in front turns within one; tests behind `stop()`'s guard and
      the same-day re-arm; `HeldCounts.looked()` is `watched()` _(2026-12-28)_

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

---

## Notes

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
