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
`bookmarks:readwrite`, `lists:readwrite`, `assets:readwrite` and `users:read`; `fullaccess` covers them. Checking a
destination asks who the key is and what lists there are, so a key without `users:read` or
`lists:read` fails the check. One that can read but not write passes it and fails its first delivery
with a `403` that names the scope.

## The two capabilities

`create` and `place-assets`, both taking an optional `list`: a list's ID. `place-assets` carries the
capture's images and PDFs alone, one file bookmark each and no words, and says so of itself with
`x-notemap-carries: "assets"`. Browsing answers every list a bookmark can be added
to, each labelled by the path through its parents (`Reading / Papers`). Smart lists are left out,
being saved searches, and so are lists shared with you to read. The ID is what the field holds and
what survives a rename, so a template pinned to one does not rot.

The field holds **only a list Karakeep already has**, which is why a routing template offers no
pattern beside it.

## What a capture becomes

One capture may become several bookmarks.

- Every **line that is one URL and nothing else** is its own **link** bookmark. Karakeep fetches the
  page and titles it, so no title is sent. A URL inside a sentence stays part of the words.
- Every **image and PDF** is its own **file** bookmark, after the links, in the order they were
  attached. GIF, JPEG, PNG and WebP are images. Any other file is left out, and the delivery's
  note names it.
- **The words** go where they most likely belong, which is a guess: words under a link line, up to
  the next, are that link's note, and words above the first link are the first link's too. With no
  link line they are the first file's note, and with no file either they are a **text** bookmark of
  their own. Where the guess was wrong, move them in Karakeep.
- Every bookmark goes into the list and takes the capture's tags, attached by a person. Trigger tags
  stay behind.
- Artifacts and where the capture came from are left out.

A delivery that made one bookmark points at it. One that made several points at the first and keeps
every one's id beside it, and the record's link follows the first
([ADR 80](../../../docs/adr/0080-a-capture-becomes-a-bookmark-per-link-and-per-file.md)).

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

An uploaded file is read whole before it is sent, since a multipart body wants its parts whole.
Karakeep takes nothing larger than its own cap, 50 MB by default.

## Retrying

A link is safe to retry: the retry looks the link up, finds the bookmark the last attempt made or
added to, and finds its words already there. Adding to a list and attaching tags are idempotent.

**A text or file bookmark is not.** Karakeep has no idempotency key and deduplicates nothing but
links, so a create whose answer never came back is indistinguishable from one that never left, and
the retry makes a second bookmark. A delivery of several bookmarks makes them one at a time, so one
that fails part way and is retried makes its earlier files again — its links are found. That window is the one
[ADR 41](../../../docs/adr/0041-a-delivery-that-cannot-be-confirmed-may-duplicate.md) describes for
are.na.

Once a bookmark is there, a list or a tag Karakeep **refuses** does not undo it, and neither does a
later bookmark refused: the delivery is `delivered`, and its note says what did not go and why. `rejected` would claim nothing was
delivered and be abandoned at once.

## Looking for a delivery

`locate` asks after each bookmark the record names, and counts them. Where the decision named a list, being in that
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
| A later bookmark refused, earlier ones having landed | `delivered`, its note naming what did not go |
| `413` — a file larger than Karakeep takes | `rejected`, or `delivered` as above |
| The capture holds nothing Karakeep can keep | `rejected` |
| The network could not be reached at all                    | `unreachable`                                      |
