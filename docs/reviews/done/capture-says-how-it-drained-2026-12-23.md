# Review: A shell learns how its own capture ended (PR #178)

**Date**: 2026-12-23
**Status**: Resolved
**Scope**: `git diff main...agent/capture-says-how-it-drained`: `packages/client/src/outbox/**`,
`packages/client/src/types.ts`, `packages/client/src/client.ts`, `packages/capture/src/**`,
`apps/cli/src/commands/capture.ts`, `apps/raycast-extension/src/lib/submitting.ts`,
`apps/ui/src/**`, `docs/specs/{client,cli,shell/row}.md`, `CONTEXT.md`
**Plan**: `docs/plans/done/capture-says-how-it-drained.md`
**Spec**: `docs/specs/client.md`, `docs/specs/cli.md`, `docs/specs/shell/row.md`

---

## Overall

The change does what the plan says. Every path that takes an entry out of `state.outbox` records
its exit before the update that removes it: `forget`, `drop` → `leave`, the `unremoved` catch, and
the `fromStore` updater. `drained`'s synchronous subscriber therefore always finds the exit, and no
path leaves `drained` waiting forever. Hydrated ids are marked held before `ready` resolves, so
rejecting a never-held id breaks no caller. `undrained` as a Map works with every `.has` caller, and
nothing spreads it or iterates it expecting ids. `pnpm check` is green.

There are three things to fix. `landingWithin` leaves a timer running for the whole deadline after
it returns, and under Bun a `notemap capture --wait` that lands at once does not exit for up to 30
seconds (finding 1). This was already true of `landed.ts`, but the loop was rewritten and is now
shared. `dismiss` on an operation that has already left overwrites its exit, so a landed operation
can later answer `dropped` (2). The `unremoved` exit has no test, although the PR says it was
checked against a revert (3).

---

## Bugs

### 1. `landingWithin` leaves a deadline-long timer running, and the CLI waits on it before exiting

`packages/capture/src/landing.ts:26-30`. Each pass of the loop races `client.drain()` against a new
`pause(until - now())`, and nothing clears that timer when the race is won some other way:

```
--wait, drain lands in ~5ms → landingWithin returns landed → client.close()
→ a 30s setTimeout is still pending → main sets process.exitCode and returns
→ Bun keeps the process alive until the timer fires
```

I measured this. After `landingWithin(…, 30_000)` answered `landed` in 5 ms and the client was
closed, one more `Timeout` was active than in a baseline that only captures, drains and closes.
`bun -e` racing a resolved promise against a 3 s timer exits after 3.09 s. Each pass also starts
its own timer for the full remaining time, so a long wait builds up as many as `ms / every` of
them. Raycast's process is killed when it pops to root, so there it is only waste. `main`'s
`landed.ts` had the same race, so this is not a regression, but the PR rewrote and moved the loop.

Fix: make one deadline promise before the loop, reuse it in each race, and `clearTimeout` it (and
the `every` pause) before returning.

### 2. Dismissing an operation that has already left overwrites its exit

`packages/client/src/outbox/outbox.ts:259-274`, `:659`. `drop` writes `exits.set(id, exit)` whether
or not the entry was still held (`held === undefined`). `dismiss(id)` on an operation that has
already landed therefore rewrites its exit to `dropped`. I confirmed this with a probe test: after
`tag`, `drain` and `drained(id)` → `landed`, a `dismiss(id)` makes `drained(id)` answer
`{ kind: "dropped" }`. `dismiss("never")` also adds an exit for an id that was never held. That one
does no harm, because `held` still says no, but the map grows with junk. In today's shells only a
UI race could hit this: a dismiss click while the drain lands the entry.

Fix: record the exit only where the entry was in the outbox (`held !== undefined`), or never
overwrite one that is already recorded.

---

## Design

### 3. The `unremoved` exit is untested, though the PR says it was checked

`packages/client/src/outbox/outbox.ts:328`. With `exits.set(entry.id, LANDED)` deleted from the
`landedHere` catch, all 654 client tests still pass, and no other package's tests cover it. Without
that line, a landing whose store removal fails leaves `drained` waiting forever, the very failure
this change exists to prevent. The plan lists this path ("including when the store fails to
remove the entry"), and so does the PR's verification list. Every other exit I reverted failed a
test: `forget`, `fromStore`, `drop`, dismiss/opposition/recall as `landed`, the held check, the
earliest-`at` comparison and `sameSince`. So did the firing early return, the Queue real-age test
and `landingWithin`'s drain.

Fix: in `draining.test.ts`, add a store whose `removeOperation` throws once. Assert that `drained`
answers `landed`, and check that the test fails with line 328 removed.

### 4. "Dropped means unsent" and "refused stays until dismissed" are not what the code does

`CONTEXT.md:631-633`, `docs/specs/client.md:543-548`, and the `drained` doc in
`packages/client/src/types.ts`. There are two gaps:

- A refused entry can be dismissed, and opposition drops one too, because `enqueue`'s `opposed`
  filter excludes only `sending`. Either way it leaves with `dropped`, although it was sent. A
  `drained` asked after a refused entry is dismissed answers `dropped` and loses `refused`.
- "The outbox records each exit as it takes it, so the answer is never guessed from an operation
  being gone." The other-process case is exactly that guess: the operation is gone from the store,
  so it is taken as `landed`. The bullet above says so, so the "never" contradicts the spec's own
  bullet.

Fix: one of two ways. Say that `dropped` is "left without landing" and that a refused entry leaves
by dismissal or opposition. Or record a dismissed refused entry's exit as `refused` (which would
widen `Left`). Then drop the "never guessed" clause, or narrow it to "this process's own exits".

---

## Minor

### 5. `undrained` and `undrainedSince` are near-copies

`packages/client/src/outbox/undrained.ts:11-29`. `undrained(outbox)` is
`new Set(undrainedSince(outbox).keys())`. Its three callers (`surfaces/items.ts`,
`surfaces/reads.ts`, `actions/applied.ts`) only use `.has`. Per AGENTS.md ("Two near-copies of one
behaviour become one"), keep one: either the callers take the Map, or `undrained` is written in
terms of `undrainedSince`.

### 6. The CLI's exit-code list does not mention `--wait`'s refused or dropped

`docs/specs/cli.md:171-174`. Code `1` reads "nothing was held: … a capture the client refused".
`--wait` now also exits 1 for a pool refusal (true before this PR) and for `dropped` (new), and
the `--wait` bullet says so. Add both to the list, or reword `1`.

### 7. A wall-clock bound in `landing.test.ts`

`packages/capture/src/landing.test.ts:87-93`. `expect(Date.now() - started).toBeLessThan(500)`
leaves a 2× margin. With the loop's `drain` reverted, the test landed at about 1018 ms, through
the probe. A slow CI runner is unlikely to need 500 ms for a 30 ms gate and 10 ms ticks, but the
test does depend on timing. If it flakes, set the deadline below the probe's tempo and assert the
answer: `landed` with the loop's drain, `waiting` without it. Fake timers are the other option.

### 8. Weak assertion in the refused case

`packages/capture/src/landing.test.ts:49-50`. `toHaveProperty("failure")` passes even for
`failure: undefined`. Assert the value the pool's refusal maps to, as `draining.test.ts` does.

### 9. Unwrapped comment line

`apps/ui/src/lib/routing/firing.ts:182-183`. The edited sentence runs past the comment's column.
Re-wrap it.

---

## Non-issues

- **Rejecting a never-held id**: `drained` awaits `ready`, and `ready` calls `outbox.restored` with
  every hydrated id first. Every caller (`landingWithin`, `firing.ts`) passes an id its own client
  just minted. Another process's id is held once `fromStore` has read it, and no caller asks
  before then. `landingWithin` races `drained` in the same tick it creates it, so a rejection is
  never unhandled.
- **Unbounded `exits`**: `seen` already grows by one id per operation for the client's whole life,
  and `exits` is a subset of it whose values are two shared constants. Bounding `exits` alone
  saves nothing that matters. Bound both together if a web session ever shows it.
- **The `capture()` "was not held" throw**: a guard against `mutate`'s `undefined`, which a
  capture cannot produce because nothing opposes a capture. No test can reach it.
- **`forget(…, DROPPED)` in `enqueue`'s catch**: nothing can observe it, because `enqueue` throws
  and no caller ever has the id. Reverting it passes every test, as expected.
- **Client closed mid-wait**: a closed client's `drain()` resolves at once, `every` paces the loop,
  and it answers `waiting` at the deadline. Probe: 300 ms deadline, closed at 50 ms → `waiting` at
  301 ms. `drained`'s subscription stays pending, as the spec says it does.
- **Raycast tests stub `drained`**: they test `submitting`'s mapping from `Landing` to a line,
  which is the code under test. The `waiting: 1` stub in "while something else is still waiting"
  is now read by nothing, which is the point: it fails against `main`'s count-based `landing`.
- **`Row`'s `pendingSince`**: `List.svelte` is its only caller and is updated. `Item.svelte`'s
  `{@const}` directly inside `{#if}` is valid Svelte 5, and svelte-check passes.
- **`string` rather than `Timestamp`** for `undrained`'s values: `PendingOperation.at` is a
  `string`, and the client does not use core's branded type.


## Resolution

1. Fixed. `landingWithin` starts one deadline timer and one tick at a time, and clears both before it answers. A test checks that no `Timeout` handle is left once it has answered and the client has closed. It fails against the old loop, and fails again if the deadline's clear is removed.
2. Fixed. `drop` records an exit only for an entry still in the outbox, read just before it leaves, so dismissing one that has already left changes nothing.
3. Fixed. "says it landed while the store still holds it" in `outbox.test.ts` fails when that exit is removed.
4. Fixed in the code, not in the wording. A refused entry answers `refused` however it then leaves (dismissed, cancelled out, or gone from the store under another process), so `dropped` now means unsent, as the docs say. `client.md`, CONTEXT.md and `types.ts` say that a refusal outlives its leaving, and `client.md` no longer claims the answer is never read from absence. Two tests cover it, dismissed after landing and dismissed after refusal, and each fails against the old `drop`.
5. Fixed. `undrained` is the keys of `undrainedSince`.
6. Fixed in `cli.md`'s exit code `1`.
7. Kept. The loop lands in tens of milliseconds and the client's own retry takes about a second, so 500 ms leaves a wide margin on the fast side, which is the side that could flake.
8. Fixed: `failure: expect.any(String)`.
9. Fixed.
