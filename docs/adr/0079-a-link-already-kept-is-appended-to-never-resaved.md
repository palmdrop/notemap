# 79. A link Karakeep already keeps is appended to, never resaved

**Date**: 2026-12-09
**Status**: Accepted. Amended the same day (see the end), after review found the lookup sees less
than it was taken to.
**Deciders**: palmdrop, with Claude

---

## Context and problem statement

Karakeep deduplicates links. Posting a URL the user already keeps answers `200` with the existing
bookmark rather than making a second one, and on the way it **resaves** it: `createdAt` becomes now,
`archived` becomes false, and any `title` or `note` sent replaces the one there.

A capture that opens with a URL is the common case for this kind, and the link is often one already
kept. The capture's words are meant for the bookmark's note, which is also where a person writes in
Karakeep. How does a delivery reach a bookmark that is already there without losing anything on it?

---

## Decision drivers

- **Nothing a person put in Karakeep may be lost** — a note, an archive, the date it was first kept.
- **A retry must not repeat itself.** Delivery is retried on `unreachable`, and a response that never
  came back is the ordinary reason.
- **Fewer writes is fewer windows** between them.

---

## Considered options

1. **Create with the words as the note.** One request; on a link already kept it replaces the note
   and resaves the bookmark.
2. **Create without the words, then patch them in.** `201` sets the note, `200` appends to it. Keeps
   the note; still resaves the date and the archive.
3. **Look the link up first.** `GET /bookmarks/check-url`. Found: append the words to its note by
   `PATCH` and never create. Not found: create with the words as the note.

---

## Decision outcome

Chosen: **option 3**. It is the only one that touches nothing on a bookmark but its note, and the
lookup exists.

The words are appended after a line of `---`, and not at all where the note already holds them. That
is what makes a retry safe: a `PATCH` that landed without its answer arriving finds its words there
the second time. The same goes for a create whose answer was lost, which the retry's lookup then
finds.

### Consequences

- **Good** — a link delivered to Karakeep twice, or delivered to one already kept, adds words and
  nothing else. A retried link delivery cannot make a second bookmark.
- **Bad** — the note is read and then written, with no conditional update to guard the gap, so an
  edit made in Karakeep in between is overwritten. Accepted: the gap is one round trip.
- **Bad** — a link delivery is a lookup and then a write, and a found one a read as well.
- **Neutral** — `check-url` normalises (drops the fragment and a trailing `/`), so a capture of
  `…/a/` is appended to a bookmark of `…/a`. That is what a person would expect.
- **Neutral** — words already in the note are not appended again, even where a person wrote them
  there by hand.

---

## Pros and cons of the options

### Option 1

- **Good** — one request.
- **Bad** — loses a note on every link already kept, and moves the bookmark and unarchives it.

### Option 2

- **Good** — no lookup.
- **Bad** — still resaves: the date it was first kept is lost and an archived bookmark comes back.

### Option 3

- **Good** — touches only the note.
- **Bad** — depends on `check-url`, which a Karakeep old enough not to have it answers `404`, read as
  a refusal.

---

## Amendment, 2026-12-09: the lookup sees only what begins with its own form

`check-url` was taken to normalise both sides. It normalises only the link it is given, then looks
at the stored URLs that **begin with** that form, as they were stored. A link stored as a bare
origin, with an upper-case or non-ASCII host, or as `…/x/?q=1` is never found — and a create of the
same string matches it exactly and resaves it. Review reproduced that live: four of five shapes lost
the person's note and archive.

So the link sent is chosen so the lookup always finds it: the parsed URL where it begins with its
own normalised form, and that normalised form, fragment kept, where it does not. A create can then
only match a bookmark the lookup would have found, and the resave is closed.

What changes in the consequences:

- **Good**, narrowed — a link this kind made is always found again, so a retry cannot make a second
  bookmark of it.
- **Bad**, new — a person's own bookmark stored in a shape the lookup cannot see is not found. It is
  not touched either: the delivery makes a second bookmark beside it. Nothing is lost, which is the
  requirement; a duplicate is what is paid.
- **Neutral**, new — a link may be stored in a different spelling than the capture's: a bare origin
  gains its `/`, a host is lower-cased and punycoded, `…/x/?q=1` loses the `/`.
- **Changed** — "words the note already holds" means a whole block between rules, not any substring.
  A capture of `good` against a note `not good at all` is added.

## More information

[Plan](../plans/done/karakeep-destination.md), [API notes](../research/karakeep-api.md). Revisit if
Karakeep gains a conditional update, or a resave that leaves the date and the archive alone.
