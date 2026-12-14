# 81. A live pool exists, so what notemap stores changes only by migration

**Date**: 2026-12-12
**Status**: Accepted
**Deciders**: the developer, with the agent that audited the codebase

---

## Context and problem statement

[ADR 9](0009-versioned-api-mutable-until-first-real-pool.md) named its freeze trigger: "the day a
pool exists that would be upsetting to lose". That day has passed. The developer runs notemap in a
homelab and relies on it daily, and the pool holds data that exists nowhere else.

The docs still describe the project before that day:

- AGENTS.md says there are no live users and that features and APIs may change without
  migrations.
- [running.md](../running.md) says notemap has no migrations.
- ADR 9's consequences allow a schema change to be "drop and rebuild from the mirror".

Agents act on these. The 2026-12-12 audit proposed resetting the store's migrations and rebuilding
the pool from the mirror, citing exactly these lines.

What may change in what notemap stores, and how?

---

## Decision drivers

- One person's daily notes are in the pool. A lost or broken one is not recoverable from anywhere
  but a backup.
- The mirror is written and never read back ([running.md](../running.md)). A rebuild from it is a
  recovery, not an upgrade path, and it cannot restore what the mirror does not hold, such as the
  action log's history or the auth database.
- An upgrade runs unattended: the container starts the new image against the old volume. Whatever
  it needs has to happen in that start.
- Agents follow the docs as written, so a permission left in them gets used.

---

## Considered options

1. **Freeze what is stored, not the code.** Every format that holds data is changed only by a
   migration that runs on its own and keeps everything. Code, specs and `/v1` stay as free as they
   were.
2. **Freeze everything ADR 9 names, `/v1` included.** A breaking API change means `/v2`.
3. **Keep going as before, and take a backup before each upgrade.**

---

## Decision outcome

Chosen: **option 1**, because data loss is the harm that cannot be undone. Every client of `/v1` is
still the developer's own and ships from this repository, so a breaking API change costs a
redeploy, not a person's notes.

What is stored, and so covered:

- **The pool database** (`notemap.db`): a change is a new migration appended to the store's list.
  It never rewrites one that has run and never resets the list.
- **The auth database** (`auth.db`): the same.
- **The blob store and the asset registry**: no bytes are dropped by a format change.
- **The mirror's format**: a change keeps every record readable as a rebuild's source.
- **A client's store** (IndexedDB and the filesystem store): its outbox carries captures nothing
  else holds. A change upgrades in place, as the IndexedDB store's versioned `upgrade` already
  does, and never empties the outbox.
- **`config.toml`**: a field is never renamed or removed without the daemon still reading the old
  form, or refusing to start and saying exactly what to change. It never quietly runs on a
  default.
- **What a destination has written**: a change never rewrites or moves notes already delivered.

What this does not cover is code, the specs and `/v1` between the shells in this repository. Those
change as before, in one release, with every client updated in the same change.

A migration that cannot keep everything, such as a narrowed column or a dropped table, is not
written as a migration. It goes to the developer first, with what would be lost.

### Consequences

- **Good:** an upgrade is safe to run unattended, which is how the container already runs one.
- **Good:** agents get a plain rule in place of a permission that no longer holds.
- **Bad:** every change to a stored format costs a migration and a test of upgrading real data,
  where it used to cost nothing. Schema churn becomes expensive on purpose.
- **Bad:** the store's history keeps growing. [ADR 82](0082-the-stores-migrations-start-from-a-baseline-in-raw-sql.md)
  is how it is kept readable.
- **Neutral:** ADR 9's decision on `/v1` stands, but its freeze trigger is answered for data and
  not for the API. That half stays open until a client outside this repository depends on `/v1`.

---

## Pros and cons of the options

### Option 1: freeze what is stored

- **Good:** it protects exactly what cannot be regenerated.
- **Good:** it costs nothing where nothing is stored.
- **Bad:** it splits ADR 9's single trigger in two, so one half stays open.

### Option 2: freeze `/v1` as well

- **Good:** a single, simple rule.
- **Bad:** it buys nothing today. Every `/v1` client ships from this repository, and a `/v2`
  maintained beside `/v1` would double the HTTP surface for clients updated in the same release
  anyway.

### Option 3: back up and carry on

- **Good:** no cost per change.
- **Bad:** it leaves recovery to a manual step before each upgrade. It also leaves the docs telling
  agents that destroying data is acceptable, which is how the audit's proposal came about.

---

## More information

- This revisits the "Neutral" consequence of
  [ADR 9](0009-versioned-api-mutable-until-first-real-pool.md), that "pre-freeze schema migrations
  can be *drop and rebuild from the mirror*". That no longer holds.
- Plan: [schema-baseline](../plans/done/schema-baseline.md).

Revisit if:

- a pool is ever disposable again, such as a fresh install with nothing in it; or
- a client outside this repository depends on `/v1`, which settles the API half of ADR 9's trigger.
