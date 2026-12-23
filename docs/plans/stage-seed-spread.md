# A stage's captures spread back from the day it is built

**Date**: 2026-12-23
**Status**: In progress
**Closed**:

---

## Goal

A freshly built stage holds a queue of about twenty captures spread back from the day it was built:
some today, some yesterday, one on each of several days this week, some across the last month and
year, and a few older than a year. The fixture's templates fire captures spread the same way. The
seed's own seven captures stay fixed, so the full-stack suite stays deterministic.

---

## Tasks

- [x] Branch `agent/stage-seed-spread`, stacked on `agent/date-bands`
- [x] The fixture reads `queue` (text, tags), and `daysAgo` and `at` (UTC) on a queue capture, a note
      or a template, refusing malformed ones
- [x] The seed captures each at that time, counted back from its `now` option (the clock where
      absent), never later than `now`; a template's own `daysAgo` and `at` are not sent to the pool
- [x] A fixture's `links` reaches only the captures that ask (`"link": true`) and the seed's first
      queued one; a queue capture may ask for a `picture`, drawn by the seed as a PNG landscape, and
      the seed's own image is one of those instead of a single pixel
- [x] `.claude/stage/fixtures.json` holds the spread, a few links, a few pictures and some
      captures of several paragraphs
- [x] `tests/seed/README.md` and `.claude/stage/README.md` say what is seeded and what cannot be
      backdated over `/v1`
- [x] Staged with `--definition-from` this branch, and looked at
- [ ] Rebased onto `main` once `agent/date-bands` lands, then a PR

---

## Testing

ALWAYS CREATE TESTS for the behavior implemented, unless appropriate tests already exist.

The seed's tests pin `now`. The stage's definition is read from `main`, so the fixture takes effect
on other branches' stages only once this lands.

---

## Notes

The log and the feed read by when processed stay on the day the stage is built: `/v1` stamps those
itself, and the seed writes over `/v1` and nothing else. Settled with the developer.

DO NOT IMPLEMENT until clearly stated by the developer.

When told to implement, create a branch named after the plan and work there. Once a phase — or any sensible set of changes — is done, check off the relevant tasks, `git commit`, and describe what was added.

When the plan is implemented, fully or partially, set **Status** to `Done` or `In progress`. **Every spec listed above is updated in the same change to describe what landed**: the system as it now is, not a log of the change. A plan marked Done whose spec does not describe what it built is an error the `review` skill will flag.

A plan marked Done moves to `docs/plans/done/`, and every link to it is rewritten. `pnpm lint` fails while it is left here.
