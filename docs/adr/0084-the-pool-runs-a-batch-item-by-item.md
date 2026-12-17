# 84. The pool runs a batch, item by item

**Date**: 2026-12-17
**Status**: Accepted. Supersedes part of [ADR 67](0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md)
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

ADR 67 gave the batch to the host. The daemon loops over core's `tag`, `untag`, `archive` and
`unarchive`, and core only records the batch id. The loop did not stay thin. The daemon's batch
route came to decide:

- that an id named twice is acted on once;
- which template the tag triggers;
- whether an item answers `tagged`, `skipped` or `reserved`;
- which pending reservation is the batch's own when it is sent again;
- that `already-archived` and `not-archived` are `skipped` rather than refused.

Those are domain rules. They are tested only over HTTP, and core's mutation run never sees them.
Where should they live?

---

## Decision drivers

- **Core holds the domain's decisions.** A rule about what a resent batch answers is the pool's
  business, whichever host asks.
- **A batch may partly fail** (ADR 67). Nothing here makes it atomic.
- **Core's rules are tested in core.** A rule kept in a route is out of reach of core's unit tests
  and its mutation run.
- **Core is a primitive API** (core.md). A confirmation step, a selection, or a limit on how many
  items one request carries is still not core's.

---

## Considered options

1. **Keep ADR 67: the daemon runs the batch.**
2. **Core runs the batch, item by item, and is not atomic.** The same loop moves into core, and the
   daemon parses the request and words each refusal.
3. **Core runs the batch in one transaction.** This is ADR 67's Option 3, which ADR 67 rejected.

---

## Decision outcome

Chosen: **Option 2**.

- **`pool.items.batch(batch, items, action)`** does one of `tag`, `untag`, `archive` or
  `unarchive` to each item, in the order first named, each id once. It answers one outcome per
  item: `tagged`, `untagged`, `archived`, `unarchived`, `skipped`, `reserved` with its record, or
  `refused` with core's refusal.
- **Each item lands or is refused on its own**, through the same per-item operation, so the rules
  those operations keep (a spent tag, a held trigger tag, a refused template) apply unchanged.
- **A batch is always a person's**, as an archive is.
- **The host keeps what is about the request**: the limit on how many ids one carries, turning a
  refusal into an error body, and cancelling many records, which is a loop over `cancelDelivery`
  with no rule of its own.

From ADR 67, this keeps:

- the client makes the batch id;
- every entry a batch writes carries it, and core never checks that it exists;
- a reservation keeps its batch on `applied` (the amendments).

It replaces ADR 67's "the daemon runs the batch" and "core never makes a batch". Core now makes
one, and still never reads a batch from the log.

### Consequences

- **Good** — the batch's rules are tested in core, against fakes of the per-item calls, and in the
  integration suite against a real store. Core's mutation run covers them.
- **Good** — the daemon's batch route does what its other routes do: parse, call, answer.
- **Bad** — core's API grows by one method that a host could have written from the others.
- **Neutral** — a batch is still not atomic. A pool that stops halfway has done half, and sending it
  again completes it.

---

## Pros and cons of the options

### Option 1 — keep ADR 67

- **Good** — core's API stays the four per-item calls.
- **Bad** — the rules about what a batch answers stay in the HTTP layer, where only HTTP tests reach
  them.

### Option 2 — core runs it, item by item

- **Good** — the rules sit with the operations they are built from.
- **Bad** — a wider core API.

### Option 3 — core runs it in one transaction

- **Good** — all or nothing.
- **Bad** — one refused item refuses the whole batch, which is what ADR 67 rejected it for. A
  trigger tag also asks a destination before writing, so one transaction would span that call.

## More information

[Plan: routes by resource, and the batch in core](../plans/done/routes-by-resource-and-batch-in-core.md).
