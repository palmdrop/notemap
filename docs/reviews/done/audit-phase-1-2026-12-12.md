# Review: Audit phase 1, four bugs

**Date**: 2026-12-12
**Status**: Resolved
**Scope**: `packages/client/src/outbox/`, `apps/daemon/src/utils/body.ts`, `apps/daemon/src/routes/`, `apps/ui/src/lib/markdown.ts`, `apps/daemon/src/work/runner.ts`, PR #148 against `main`
**Plan**: `docs/plans/done/audit-2026-12.md` (Phase 1)
**Spec**: `docs/specs/client.md`, `docs/specs/http-v1.md`, `docs/specs/shell.md`, `docs/specs/core.md`

---

## Overall

The four fixes match the plan. The outbox drain now always returns, every JSON route is capped
before parsing, and no `<img>` leaves `rendered()`. Typecheck, lint and `pnpm -r --no-sort --silent
test` are green locally, and CI (including `stack`) is green on the PR. The most important finding
is #1: image addresses now feed `links()`, so with link previews on, the image this PR stops
drawing is fetched by the daemon and drawn again in the preview card. On the runner: within one
daemon process, a slow first attempt never cost a later delivery its lease, because nothing else
claims delivery jobs during a batch and the store accepts `extend` and `complete` on an expired
lease that nobody has reclaimed. The extend matters only when a second process claims from the same
pool file. The release-on-throw half fixes a bug that is reachable in one process. Both halves are
worth keeping, but the test and the spec describe a failure the real store does not have (#3, #4).

---

## Bugs

### 1. With link previews on, a markdown image is still fetched, now by the daemon as well

`apps/ui/src/lib/markdown.ts` turns each image into an `<a href>`, and `links()` collects every
`a[href]`, which the new test "lists an image's address among the links" pins.
`components/unfurl/Unfurls.svelte` unfurls everything `links()` returns.
`apps/daemon/src/unfurl/unfurl.ts:99` answers an `image/*` response with `image: url.href`, and
`Unfurl.svelte:94` draws that as `<img src>`.

```
![](https://tracker.example/p.png) → <a href> → links() → /v1/unfurl fetches it (daemon IP)
  → answer { image: same url } → Unfurl.svelte <img src> → browser fetches it on open
```

Before this PR, with previews on, the browser loaded the image once. Now the browser still loads
it, and the daemon fetches it too. With previews off, the fix holds. shell.md's Shipped line ("so
opening a row no longer fetches from a third party") and the new rendering text are false while
the setting is on. Link previews are an explicit opt-in to fetching what links point at, so this
is arguably consistent, but the PR's promise does not say so. `lib/command/item.ts:126` also
picks up an image address now, as the first link to open. That is harmless.

Fix: mark converted images (for example `data-image`) and leave them out of `links()`, or say in
shell.md that an image's address is previewed like any link while link previews are on. Decide
which one is wanted.

### 2. A store failure on a capture's lease lets a tag on the same item overtake it

`packages/client/src/outbox/outbox.ts` `chain()` waits on `Promise.allSettled`, so a link whose
work failed does not stop the links behind it. Before this PR that path ended in the hang. Now it
runs to completion:

```
capture: leaseOperation throws → reported, capture stays pending
tag on the same item (chained behind it) → sent → pool answers 404 no-such-item
  → Refused: undo applied, entry recorded refused (terminal) → next drain sends the capture
```

The person's tag is lost. This contradicts client.md:1153 ("a `tag` never overtakes the `capture`
that created its item"). The new paragraph ("the operations queued behind it still go") states it
as intended. "Moves past one that fails" (client.md:1207) was written for a refusal or a parked
operation, where the pool is unreachable or has answered. Here the pool is reachable and has never
seen the capture. The trigger is rare (a local store write failing), and the overtaking predates
this PR, but the PR is the first change to specify it.

Fix: a send that fails on a store error stops the later links for its targets for the rest of
this drain, and the spec sentence says that instead.

---

## Design

### 3. The runner test's fake store loses a lease the real store would not

`apps/daemon/src/work/runner.test.ts` `claiming()`: `complete` refuses any lease past its
`expiresAt`, and its doc comment says "which is what a delivery whose lease expired is ended as".
The real store does not behave this way. `store-sqlite/src/jobs.ts` `extendLease` and `leasedJob`
(which `complete` reads) both accept an expired lease that nobody has reclaimed ("a lease ends by
being taken from you, not by the clock passing"). A delivery is ended as vanished only when a
*claim* finds it (`core/src/pool/work.ts` `claim`). The first new test therefore fails without the
fix only because of the fake. It shows the extend happens, but it argues for a failure the
production path cannot produce. The comment also claims something the code does not enforce
(AGENTS.md).

Fix: model loss as "taken by a claim". Better, add one test on the sqlite store fixture where a
second `claim` lands between the first attempt and the second. That is the case the extend
actually protects.

### 4. Bug #4 is mis-stated in the plan, the commit and core.md

The Shipped line ("so a slow attempt ahead no longer costs a delivery its lease") and the core.md
rule ("each lease is extended … rather than counted from the claim") describe a lapse that one
daemon process does not reach. The trace:

- There is one delivery runner per process (`main.ts:135`), and `runOnce` is serialised by
  `inFlight`. `drain()` chains after it, while `tick()` and the trigger-window `wake()` join it
  through `next()`.
- Inline attempts and batch routes do not claim jobs. `pool.work.claim` has exactly one caller,
  `work/runner.ts`.
- The mirror runner claims only `mirror`/`mirror-remove`, and `candidate` filters by kind.
- `withdrawWork` treats any lease on the row as held, whether or not it has expired, so a cancel
  cannot delete a job out from under the runner.

Two paths do reach it:

- **The mid-batch throw path is reachable in one process.** Before this PR, a throw from
  `complete` (a store error, `landingFor`) left the leases nobody had started on the rows. After
  300 s the runner's own next `claim` found them `reclaimed` and ended them as vanished. Each was
  abandoned as `unknown` and handed back to the person, although it was never tried. The release
  fixes this.
- **The extend protects against a second claimer.** In practice that is a second daemon on the
  same pool file. Nothing prevents one: there is no lock.

The spec should name what the extend protects against: another claimer reaching a later lease in
the batch. That is a different promise from "counted from the claim".

### 5. The runner change also covers mirror work, and only delivery is described

`startRunner` is shared, so the mirror runner (batch 16, 60 s lease) now makes one more write
transaction per job, and it releases unstarted mirror leases on a throw. Neither changes mirror
semantics: an expired mirror lease that gets reclaimed is retried anyway. But core.md speaks only
of deliveries, and mirror.md says nothing. One clause in core.md ("a host running any batch of
work…"), or a note in mirror.md, would cover it.

---

## Minor

### 6. "The entry stays as it was" is not true when recording the failure throws

`outbox.ts` `record()` calls `hold()` before the write. When the refusal write throws, memory
holds the entry as `refused`, the undo has been applied and dropped, and the store still holds the
entry leased as `sending`. In this process it is not retried. The next process to read the store
sends it again once `LEASE_MS` has passed, and it is refused again or it lands. That outcome is
acceptable, but client.md's new paragraph says the entry "stays as it was", and the new test
asserts only `reported` and not what is left in state or store.

### 7. Two guards have no test

`next.then(settled, settled)` in `chain()` is reachable only if `deps.report` throws, since the
new catch makes the work itself never reject. The `readOutbox`-throws path (lease lost) has no
test either. The leasing test and the record test both fail without the catch, so the main
mechanism is pinned.

### 8. "Abandoned unread" claims more than the streamed path does

`apps/daemon/src/utils/body.ts` (doc comment) and http-v1.md ("abandoned unread and never parsed")
say the oversized body goes unread. On the `Content-Length` path that is true. On a chunked or
unclaimed body, up to the cap plus one chunk is read and buffered before `cancel()`. "Never
parsed" holds on both paths.

### 9. Garbled sentence in http-v1.md

http-v1.md:2059: "`413` is the one status outside the rule below, with `body-too-large`, and
deliberately: …" reads as if 413 came with something, and it runs past the file's wrap width. The
other place (:2381, "`413` — `asset-too-large` and `body-too-large` — is the single deliberate
exception") reads cleanly. Reuse that shape here. The status table, `BODY_STATUS`, the
`UPLOAD_STATUS` comment and the OpenAPI 413s on all 19 body-reading routes are consistent.

### 10. A relayed item over 1 MiB can no longer be edited

Relays capture in-process (`packages/relay/src/relay.ts`), with no cap, and the preview path
already expects text over a megabyte (`routing.test.ts`, "cuts a long preview"). An edit
envelope carries the whole text, so such an item now gets `413 body-too-large` on every edit. This
is very unlikely, and `MAX_JSON_BODY_BYTES`'s comment ("Far over any note or edit") holds for
anything a client typed. It needs one line in http-v1.md, or nothing.

### 11. An image with no alt text inside a link puts the image's address in the link's words

`[![](https://a.example/x.png)](https://b.example)` draws a link whose text is `a.example`'s
address and whose `href` goes to `b.example`, which is a phishing-shaped mismatch. When the
image's `src` was blanked by micromark (`javascript:`), the anchor is left empty: invisible, but
still focusable. Inside a link, falling back to the link's own address, or to nothing, would be
saner.

---

## Non-issues

- **`<img>` parsed into the template before the rewrite.** `holder` is a `<template>`, whose
  content is inert, so nothing is fetched before the post-pass replaces it.
- **Raw HTML, reference images, autolinks.** micromark escapes raw HTML by default
  (`allowDangerousHtml` is off). Reference-style `![a][r]` produces the same `<img>` and is caught
  by the post-pass. Autolinks yield `<a>`, never `<img>`. micromark blanks any image `src` that is
  not `http(s)`, which is why the `javascript:` test ends with no `href` (or no element).
- **The sign-in reads its body before the throttle.** An oversized sign-in is refused 413 and is
  not counted as a guess. This is intended, and the comment there says so.
- **Routes that read no body are not capped.** They never read the stream, so there is nothing to
  bound. The asset upload is excluded by `carriesRawBody` and keeps its own streamed limit.
- **A `Content-Length` that is not a number.** `Number()` gives `NaN`, the comparison is false, and
  counting takes over. A lying-short length is bounded by the count too.
- **A lease lost at extend is skipped with a warning.** A refusal means the row no longer carries
  this lease: another claimer took it (and ended it as vanished, or holds it), or the job is gone.
  The job is not this runner's to bring back. Nobody else should, either, unless the other holder
  releases it. `started` counts it, so no release is attempted.
- **The work throwing after `started` is incremented is not released.** It was attempted, so it is
  correctly left to expire under the evidence rule.
- **`drop` and the follow-up `enqueue` in `send()`'s try.** A store error after the pool accepted
  is still recorded as a refusal. This is tracked in the plan's Phase 2 and out of scope here.
- **The 700 000-character `é` capture in `routing.test.ts` moved to `pool.capture`.** It is over
  the cap by design, and the preview behaviour under test is unchanged.
- **Shipped trail.** The plan is In progress, not Done. All four specs carry a dated 2026-12-12
  entry for their part.

---

## Resolution

1. **Fixed.** A converted image's link carries `data-image`, and `links()` skips it, so an image
   never reaches the daemon's unfurl or a preview card. Test: an image's address is left out of
   `links()`. shell.md's Shipped line and rendering text say so and read correctly again.
2. **Fixed.** A send that fails on a store call marks its items failed for the rest of the drain;
   what is queued behind it on one waits for the next drain. Test: a tag behind a capture whose
   lease fails is not sent, then is, in order. client.md no longer describes overtaking.
3. **Fixed.** The runner test's fake keeps a lapsed lease with its holder until a later claim takes
   it, as the sqlite store does, and its comment says that. The slow-first-attempt test is rebuilt
   around a second claimer arriving during the second attempt. It fails without the extend. It is
   on a fake pool, not the sqlite store: the behaviour under test is the runner's calls, and the
   store's own lease rules are already tested in `store-sqlite`.
4. **Fixed.** core.md (bullet and Shipped entry), the plan's Phase 1 line and the PR body now say
   the extend guards against another claimer reclaiming a lease that lapsed in a long batch, and
   that the release on a throw is the half one daemon reaches. The commits already pushed keep
   their old subject lines: the branch has an open PR and is not rewritten.
5. **Fixed.** core.md says "deliveries and mirror jobs alike"; mirror.md has a Shipped entry.
6. **Fixed in code.** The failure record is written before the undo, and if that write fails the
   entry goes back to what the store still holds, with its undo kept. client.md says so. Test:
   after a failed refusal write, memory and store both hold the entry as `sending`, and the
   optimistic change is not undone.
7. **Tested.** Both guards: the `readOutbox`-throws path after a lost lease, and a `report` that
   throws (which hangs the drain without `next.then(settled, settled)`).
8. **Fixed.** The `body.ts` comment and http-v1.md say that a length claimed over the cap is refused
   unread, and one with no length is read up to the cap and a chunk more.
9. **Fixed.** The sentence reuses the shape of the other 413 paragraph.
10. **Accepted, documented.** http-v1.md says an item over 1 MiB cannot be edited over HTTP. No code.
11. **Fixed.** Inside a link an image adds its alt text only. If the link has no words, its own
    address becomes them, and a link with no address either is removed. Tests for both.
