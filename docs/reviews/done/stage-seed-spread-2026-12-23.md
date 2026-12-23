# Review: A stage's captures spread back from the day it is built (PR #179)

**Date**: 2026-12-23
**Status**: Resolved
**Scope**: `tests/seed/src/{seed,fixtures,picture}.ts`, `.claude/stage/`, `git diff agent/date-bands...agent/stage-seed-spread`
**Plan**: `docs/plans/stage-seed-spread.md`

---

## Overall

The change does what the plan asks: dated queue captures, notes and templates, clamped to `now`,
links by opt-in, and drawn PNGs. The UTC arithmetic and the PNG encoder are correct. One real bug:
a capture dated relative to `now` cannot be seeded twice, because its capture time changes from
run to run and the pool refuses an id it holds at another time. This breaks the README's
"seeding the same pool twice changes nothing". The rest are untested paths and doc drift.

---

## Bugs

### 1. A dated capture cannot be seeded twice

`tests/seed/src/seed.ts:186` sends the same `id` with `capturedAt: earlier(now, when)`. Core's
`isReplayOf` (`packages/core/src/pool/capture.ts`) compares the capture time, so:

```
second seed on a later day, or the same day after a capture clamped to `now`
  → same id, different capturedAt
  → capture-id-conflict, 409
  → seed throws
```

The stage starts from empty volumes and never hits it. `pnpm seed --fixtures` against a
development pool does, the second time.

Fix: a dated capture whose id the pool already holds is kept as first made.

---

## Design

### 2. The fixture's index ranges are claimed, not enforced

`tests/seed/src/seed.ts:84-87`: templates fire from 8, notes from 30, the queue from 100, and the
comments say each is "clear of" the next. Nothing checks it. A 23rd template takes the first note's
id, and a 71st note takes the first queue capture's. The seed then fails with a
`capture-id-conflict` that names neither.

Fix: the seed refuses a fixture holding more templates or notes than their range has ids for.

### 3. `offset` with a fixture overlaps the ranges (open question)

`offset` shifts every index, so a second set at, say, `offset: 95` puts its own captures and its
image's asset id on the first set's queue ids (`assetIdFor(102)` is both). Notes overlapped the
same way at `offset ≥ 23` before this change. No caller passes `offset`, with or without a fixture.
Should `offset` be dropped, scaled past the highest index, or refused alongside a fixture? It's a
design call, so nothing is changed.

### 4. A pool seeded before this change cannot be seeded again (open question)

The seed's own image (asset `…000000000007`) is now a drawn 1200×800 PNG named `picture-7.png`
instead of `pixel.png`. Re-uploading under the same id answers `asset-id-conflict`. With a fixture
holding `links`, the captures that used to carry a link no longer do, so their payload changes and
they answer `capture-id-conflict`. This affects development pools only, since stages are rebuilt
from empty. Should reseeding an older pool keep working, or is "seed a fresh pool" acceptable for a
dev tool? Left open.

---

## Minor

### 5. The PNG tests never check a CRC or the pixel data's length

`tests/seed/src/picture.test.ts:8`: `rowsOf` skips every CRC, and "draws a picture the size it is
asked for" reads IHDR's height back as `rows.length`. A CRC over the data alone, or an IDAT one
byte short, passes.

Fix: `rowsOf` refuses a chunk failing its CRC, and pixel data of the wrong length.

### 6. A template's and a note's `daysAgo`, `at` and `link` are read untested

`tests/seed/src/fixtures.ts:129,152`: the template test spreads `daysAgo` onto a fixture already
read, and the refusals cover only `queue`. Dropping `earlierAt` from notes or templates passed every
test.

Fix: a test that `readFixture` keeps them on both.

### 7. The seed's first queued capture carrying the link is untested

`tests/seed/src/seed.ts:237`: the README and the stage README say it is linked. Dropping
`{ link: true }` from `said(1)` passed every test.

Fix: the links test asserts the first queued capture is linked and the second is not.

### 8. Nothing reads `.claude/stage/fixtures.json` before a stage is built

The stage's seed container is the first thing to parse it. A malformed `at` or `daysAgo` there
surfaces as a failed stage build.

Fix: a seed test reads it through `readFixture`.

### 9. Comments that restate the code or name the rejected alternative

`tests/seed/src/seed.ts:127` (`whenFor`) and `:338` (`queueEach`) restate their code.
`tests/seed/src/picture.ts:35`'s "drawn rather than shipped" names the alternative.

Fix: removed and trimmed.

### 10. PR body and plan disagree with the branch

The PR body says the stage holds 17 queue captures, but `fixtures.json` holds 18 (20 with the
seed's two). The plan leaves "Staged … and looked at" unticked, but the PR body says it was.

Fix: PR body corrected, plan box ticked.

---

## Non-issues

- **UTC day arithmetic**: `Date.UTC` with a negative day rolls back months and years, and only
  `getUTC*` is read, so the host's zone never enters.
- **Clamped captures share `now` exactly**: they are all still today, and ties are ordered by id.
- **The PNG**: IHDR is 8-bit RGB, each row has filter byte 0, and each CRC covers type and data.
  This was checked independently with Python's `zlib.crc32` and `file`. At 4096×4096 it draws in
  about 1 s, at about 130 MB RSS, and comes out near 450 KB, well under the 256 MB upload default.
- **Asset ids**: queue pictures are at `assetIdFor(100 + i)` and the seed's image at
  `assetIdFor(7)`. Without `offset` (3) they never meet, and they sit in a UUID group apart from
  item ids.
- **Stage fakes**: `tests/stage/src/{arena,karakeep}/main.ts` read the fixture through
  `readFixture` and use only `destinations` and `templates`. The new fields parse.
- **A template's `daysAgo`, `at` and `link` are stripped before `POST /v1/templates`**: the
  daemon's template schema is strict, so the existing tests would fail if one leaked.
- **Wall clock**: every test of dated captures pins `now`. The rest seed fixed times.
- **Picture determinism**: an upload replay depends on identical bytes. "makes nothing twice when
  seeded again" uploads the seed's own image twice.
- **Log and processed times are not backdated**: `/v1` stamps them, and the developer agreed to it.

---

## Resolution

1. **Fixed.** `tests/seed/src/seed.ts:196-202`: a dated capture already in the pool is answered
   from `GET /v1/items/:id`, not captured again. Test: "keeps each capture as first made when
   seeded again on a later day". `tests/seed/README.md` says so.
2. **Fixed.** `tests/seed/src/seed.ts:84-101`: `FIRED_FROM` names the 8, and `checkFits` refuses
   more than 22 templates or 70 notes before anything is sent. Test: "refuses a fixture with more
   %s than it has ids for". `tests/seed/README.md` states the limits.
3. **Fixed.** `seed()` refuses an `offset` alongside a fixture. Test: "refuses an offset alongside
   a fixture". `tests/seed/README.md` says so.
4. **Accepted.** A dev pool seeded before this change is reseeded fresh; `tests/seed/README.md`
   says so.
5. **Fixed.** `tests/seed/src/picture.test.ts:17-31`.
6. **Fixed.** Test: "reads when a template's and a note's captures were made".
7. **Fixed.** The links test asserts on the seed's first two queued captures.
8. **Fixed.** Test: "reads the stage's fixture".
9. **Fixed.** Both removed, and the picture's doc trimmed.
10. **Fixed.** PR body updated, and the plan's staged box ticked.
