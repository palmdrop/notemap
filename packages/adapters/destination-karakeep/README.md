# @notemap/destination-karakeep

A **destination** that is a [Karakeep](https://karakeep.app) account. A delivery arrives as a
bookmark, in the list the decision named or in none.

A destination of this kind **is the account**. The list is an argument, not a setting, which is what
makes it browsable and what lets a remembered place mean a list. Two lists on one account are one
destination, not two.

## The account

`[[accounts]]` with `kind = "karakeep"`, a `name`, a `baseUrl`, and `secretFile` or `secretEnv` —
exactly one. `baseUrl` is the address Karakeep is opened at in a browser, without `/api`: Karakeep is
self-hosted, so there is nothing to default to. The key is sent there, so treat the address as you
would the key.

The secret is an **API key**, minted in Karakeep under _Settings → API Keys_. A key with scopes needs
`bookmarks:readwrite`, `lists:readwrite` and `users:read`; `fullaccess` covers them. Checking a
destination asks who the key is and what lists there are, so a key without `users:read` or
`lists:read` fails the check. One that can read but not write passes it and fails its first delivery
with a `403` that names the scope.

## The one capability

`create`, taking an optional `list`: a list's ID. Browsing answers every list a bookmark can be added
to, each labelled by the path through its parents (`Reading / Papers`). Smart lists are left out,
being saved searches, and so are lists shared with you to read. The ID is what the field holds and
what survives a rename, so a template pinned to one does not rot.

The field holds **only a list Karakeep already has**, which is why a routing template offers no
pattern beside it.

## What a capture becomes

- A capture whose words **begin with a URL on a line of its own** is a **link** bookmark, and the
  rest of the words are its note. Karakeep fetches the page and titles it, so no title is sent.
- Anything else is a **text** bookmark of the whole capture.
- The capture's tags become Karakeep tags, attached by a person, and trigger tags stay behind.
- Attachments are refused for now. Artifacts and where the capture came from are left out.

## A link Karakeep already keeps

Every link is **looked up** first (`GET /bookmarks/check-url`). Karakeep matches a link without its
fragment and its trailing `/`, so `…/a/#b` finds a bookmark of `…/a`.

- **Not kept**: the bookmark is made, with the words as its note.
- **Kept**: nothing is made. The words are **added below its note**, after a line of `---`, and the
  bookmark is otherwise left exactly as it was: its date, whether it is archived, its title. Words
  the note already holds are not added again.

The lookup exists because posting a link Karakeep already keeps **resaves** it: it moves to the top,
comes out of the archive, and takes whatever note was sent in place of the one it had. This kind never
does that ([ADR 79](../../../docs/adr/0079-a-link-already-kept-is-appended-to-never-resaved.md)).

Reading the note and writing it back are two requests, and Karakeep offers no conditional write, so
an edit made to that note in Karakeep in the moment between them is lost.

A Karakeep too old to have `check-url` answers `404`, and every link delivery is refused saying so.

## Retrying

A link is safe to retry: the retry looks the link up, finds the bookmark the last attempt made or
added to, and finds its words already there. Adding to a list and attaching tags are idempotent.

**A text bookmark is not.** Karakeep has no idempotency key and does not deduplicate text, so a
create whose answer never came back is indistinguishable from one that never left, and the retry
makes a second bookmark. That window is the one
[ADR 41](../../../docs/adr/0041-a-delivery-that-cannot-be-confirmed-may-duplicate.md) describes for
are.na.

Once the bookmark is there, a list or a tag Karakeep **refuses** does not undo it: the delivery is
`delivered`, and its note says what did not go and why. `rejected` would claim nothing was
delivered and be abandoned at once.

## Looking for a delivery

`locate` asks after the bookmark the record names. Where the decision named a list, being in that
list is what counts: a bookmark taken out of a list goes on existing.

## What it will not do

- **It does not make lists.**
- **It never follows a redirect with the key attached.** A `3xx` is reported rather than chased.
- **It reaches nothing to describe itself or to preview.** A destination must be routable while
  Karakeep is asleep. A preview therefore shows a link as a new bookmark, not knowing whether one is
  already kept.

## Refused, or unreachable

| What happened                                              | Reported as                                        |
| ---------------------------------------------------------- | -------------------------------------------------- |
| The account is not declared, or its secret cannot be read  | `unreachable` to a delivery, `unusable` to a check |
| `401` — the key was refused                                | `unreachable` to a delivery, `rejected` to a check |
| `403` — a scope missing, a list you can only view, a quota | `rejected`                                         |
| `404` — the list is gone, or `check-url` is missing        | `rejected`                                         |
| `400` — Karakeep would not take it, or a smart list        | `rejected`                                         |
| `408`, `429`, `5xx` — busy, rate-limited or broken         | `unreachable`                                      |
| A list or tags refused after the bookmark landed           | `delivered`, its note naming what did not go       |
| The capture holds nothing, or carries attachments          | `rejected`                                         |
| The network could not be reached at all                    | `unreachable`                                      |
