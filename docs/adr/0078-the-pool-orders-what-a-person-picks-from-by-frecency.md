# 78. The pool orders what a person picks from, by frecency

**Date**: 2026-12-05
**Status**: Accepted. Reverses the "facts and not an order" line of `/remembered`
([typed-routing-composer](../plans/done/typed-routing-composer.md)).
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

A person picks a tag, a routing template, a destination or a place far more often than they type
one, and on a phone the first handful of offers is the whole of what they see. Tags came most
used first, so a tag worn out last year stayed above the one in use this week. Templates came
oldest first, so the Quick route listed them in the order they were made. Destinations came in
creation order. Remembered places were answered as facts, and the web shell ranked them itself by
uses and then last use. The Raycast extension and the command line, which read the same lists,
ranked nothing at all.

Where should these lists be ordered, and by what?

---

## Decision drivers

- **Every client gets the same order.** The web shell, Raycast and the command line each draw
  these lists. A ranking in one shell is one the others would have to write again.
- **Recent and frequent both count.** Neither alone serves a vocabulary that drifts.
- **The pool holds the facts.** `item_tags.added_at` stamps every application, and routing records
  carry `at`, `template_id` and `destination`. Ranking needs no new recording.

---

## Considered options

1. **The pool orders by frecency, and a read may ask for name order instead.**
2. **The pool answers facts, and each shell ranks.** This is what `/remembered` did.
3. **The pool answers a score beside each row.**

---

## Decision outcome

Chosen: **the pool orders**. `GET /v1/tags`, `/v1/templates`, `/v1/destinations` and
`/v1/destinations/{id}/remembered` take `by`, either `frecency` (the default) or `name`. The word
is the feed's: there `order` is the direction and `by` is the key a list is read by.

Frecency is a decayed sum. Each use weighs `0.5^(age / half-life)`, the half-life is fourteen days
and lives in core, and a tie breaks by name. A use is:

- for a tag, its application to an item, by anyone, once even where a revision carried it over;
- for a template or a destination, a routing record naming it;
- for a remembered place, a routing record that used the value.

A record counts on `/remembered`'s existing rule: a delivered one counts, and a pending one counts
unless its delivery was abandoned. Name order ignores case and accents, in the pool and in every
client, by one rule in `@notemap/text`. *Amended 2026-12-05:* that rule also reads a final sigma
as a medial one ([ADR 70](0070-a-filter-may-name-words.md)).

Tags count whoever applied them. A tag typed in a capture box is recorded as the source's, so
counting only a person's applications would leave out most deliberate tagging. The pool cannot
tell a relay from a capture box either.

### Consequences

- **Good** — one ranking, written once, in every client.
- **Good** — a remembered place's cap now keeps the most relevant places, where it used to keep
  the most used.
- **Bad** — the order moves with time. A client holding a cached list holds the order of the last
  read, and a surface that re-reads while a picker is open must not reorder under the thumb. That
  is the shell's to guard against.
- **Bad** — a relay that tags everything it carries could crowd the top of the tag list. If that
  happens, a pool setting naming sources whose tags do not count is the answer.
- **Neutral** — the score is not on the wire. It is relative to the moment of the read and means
  nothing once kept.

---

## Pros and cons of the options

### The pool orders

- **Good** — Raycast and the command line get it without code of their own.
- **Good** — it is computed beside the data, as one aggregate per list.
- **Bad** — a shell that wants another order sorts for itself or asks again.

### Each shell ranks

- **Good** — the pool answers facts only, which is what `/remembered` claimed for itself.
- **Bad** — three clients, three rankings. A fair frecency needs every use's time, which no list
  carried: the facts a shell had were a count and a last time.

### A score on the wire

- **Good** — a client could merge lists from two reads.
- **Bad** — a number with no unit whose meaning decays. The next reader has to work out what it
  is relative to.

---

## More information

The plan, [frecency-ordering](../plans/done/frecency-ordering.md);
[http-v1.md](../specs/http-v1.md). Revisit the half-life once somebody has lived with it. Make it
a pool setting if it turns out wrong in both directions.
