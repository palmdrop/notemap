# Spec: HTTP API (`/v1`)

**Status**: Draft — capture, feed, assets, the action log, the queue, the archive, classification,
editing, destinations, routing to one, pool settings, unfurling, storage and health are settled; the rest is stub
**Last updated**: 2026-12-12
**Shipped**:

- 2026-12-12 — **A JSON body over 1 MiB is refused `413 body-too-large`**, carrying `max`, on every
  route that reads one, the unauthenticated sign-in included. ([plan](../plans/audit-2026-12.md))

- 2026-12-09 — **`GET /v1/destination-kinds` answers a fourth kind, `karakeep`**, whose settings
  hold an account name and nothing else, and whose account carries a required `baseUrl`.
  ([plan](../plans/karakeep-destination.md))

- 2026-12-05 — **`by` on `/v1/tags`, `/v1/templates`, `/v1/destinations` and
  `/v1/destinations/{id}/remembered`: `frecency`, the default, or `name`.** The pool ranks what a
  person picks from, so every client draws the same order; `/remembered` is no longer facts
  without an order. ([plan](../plans/frecency-ordering.md),
  [ADR 78](../adr/0078-the-pool-orders-what-a-person-picks-from-by-frecency.md))

- 2026-11-19 — **`GET /v1/counts?since=` adds `captured`**, every capture from that instant on,
  revisions not counted (2026-11-24); anything that is not an instant is `422 bad-since`.
  ([plan](../plans/phone-first-shell.md))
- 2026-11-18 — **A row of `GET /v1/sources` carries `unprocessed`**, so the queue's filter counts a
  source by its own rows rather than by the whole pool's. ([plan](../plans/phone-first-shell.md))

- 2026-11-12 — **`batch` narrows `GET /v1/actions` to one batch's entries**, unvalidated, and
  `next` carries it. ([plan](../plans/batch-in-the-log.md))
- 2026-11-01 — **`words` filters `/v1/feed`, `/v1/queue` and `/v1/archived`**, and `next` carries
  it. Over 200 UTF-16 code units is `422 words-too-long`.
  ([plan](../plans/features-from-the-mobile-rethink.md),
  [ADR 70](../adr/0070-a-filter-may-name-words.md))
- 2026-11-01 — **`POST /v1/items/{id}/route` attempts nothing and answers a pending record with
  `until`.** The delivery waits the undo window, `routing.undoWindow` in the config, so `cancel`
  inside it calls the decision off before the destination hears of it. `422 rejected-by-destination`
  and `422 delivery-outcome-unknown` are no longer answers of the route; a refusal is read from the
  log. ([plan](../plans/features-from-the-mobile-rethink.md),
  [ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md))

- 2026-10-30 — **`POST /v1/batches` and `POST /v1/routing/cancel`.** A tag added or taken off, or
  an archive or unarchive, for many items in one request answered item by item. Many reservations called off in
  one request, each answered with its item. An action-log entry, and a routing record's `applied`,
  carry `batch` where a batch wrote it.
  ([plan](../plans/batch-processing.md))

- 2026-10-29 — **`POST /v1/items/{id}/tag` no longer answers `422 trigger-refused` where the
  template has already filed the item**, for a missing argument or anything else a firing would
  need. The tag is classification there.
  ([plan](../plans/trigger-tag-after-a-template-route.md))

- 2026-10-26 — **`POST /v1/routing/{record}/withdraw` and `/reinstate`, and `GET
  /v1/routing/{record}/presence`.** A record carries `withdrawnAt` and `pointers`;
  `WithdrawRefusal`, `ReinstateRefusal` and `LocateRefusal` joined the refusal table. ([plan](../plans/withdraw-a-routing-record.md), [ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md))

- 2026-10-21 — **`by`, `state`, `destination` and `source` on the feed; `source` on the queue and
  the archive; `processedAt` on every item.** `bad-by`, `bad-state`, `bad-destination`,
  `bad-source` and `unsupported-parameter` are new refusals, and `next` carries every one of the
  parameters. ([plan](../plans/feed-reading-options.md), [ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md))

- 2026-10-20 — **A capture may continue a line, and two `409`s name its head.**
  `source-item-diverged` and `continues-not-head` join the capture refusals, `existing` names the
  head of the line, the envelope takes `continues`, and an `Item` carries `continues` and
  `sourceWord` where it has them. Revising an item revised or continued since is `409 not-head`.
  ([plan](../plans/relay-re-reads-and-local-edits.md),
  [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md))

- 2026-10-19 — **Asked arguments on the wire.** Templates carry `asked`; `/tag`, a capture and a
  template `route` or `preview` carry `arguments` for them, a capture's keyed by tag.
  `argument-not-asked`, `argument-missing` and `asked-invalid` are new refusals. ([plan](../plans/template-arguments.md), [ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))

- 2026-10-14 — **`/candidates` takes `given[<field>]`.** A field naming what its answer depends on
  in `x-notemap-candidates-given` is asked with those arguments, each filled; `422 given-missing`
  and `422 given-undeclared` refuse a request carrying anything else, before the destination is
  asked. ([plan](../plans/task-conversion.md), [ADR 62](../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md))

- 2026-10-12 — **`GET /v1/storage`, `POST /v1/storage/measure` and `POST /v1/reclaim`.** Where the
  pool, the blobs, the mirror and the daemon's own database are, what each takes, and the space free
  per root — read on the spot, walking nothing. A measurement is asked for, remembered with the
  instant it was taken, and absent until one is; the reclaim is token-allowed, takes exactly what
  the measurement called reclaimable, and says what it took. ([plan](../plans/what-notemap-takes-on-disk.md), [ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md))

- 2026-10-09 — **`GET /v1/items?id=…`.** Several items in one read, in the order asked, leaving
  out what the pool does not hold; at most 100. See [live-arrivals](../plans/live-arrivals.md).

- 2026-10-08 — **An `Asset` says a picture's dimensions.** `dimensions: { width, height }`, read
  by the pool from the bytes as the picture is drawn, and absent where they could not say.
  ([ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md))

- 2026-10-07 — **`GET /v1/assets/limits`.** What an upload may be — `maxUpload`, the number a
  `413 asset-too-large` names as `max` — so a caller refuses a file before holding or sending it.
  See [attachments-of-any-kind](../plans/attachments-of-any-kind.md).
- 2026-09-30 — **`GET /v1/counts`.** How much the pool holds, counted rather than paged:
  `queue`, every item `GET /v1/queue` would answer. See
  [ADR 54](../adr/0054-the-shell-speaks-from-a-status-line.md).
- 2026-09-28 — **`tag` filters the feed, the queue and the archive.** Repeated,
  every one must be carried, and carried by `next`; a blank one is `422 tag-invalid`. A row of
  `GET /v1/tags` carries `unprocessed` beside `items`. See
  [filter-by-tag](../plans/filter-by-tag.md).
- 2026-09-24 — **`GET /v1/unfurl`.** What an external link points at — its title, description,
  image and site name, from Open Graph or the common tags pages use instead — read by the daemon behind a
  strict guard and held in memory, never pool state. A target that could not be read is an ordinary
  answer; a bad or internal address is refused, and so is the whole route while the pool setting
  `unfurl` is off. See [ADR 51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md) and
  [clickable-links-and-link-previews](../plans/clickable-links-and-link-previews.md).
- 2026-09-24 — **`GET` and `PATCH /v1/settings`.** Every known pool setting with its effective
  value, and a change that names exactly one setting, so two callers changing two of them never
  clobber each other. Behind the door; no other settings are addressable here, a
  destination's own being reached at `/v1/destinations/{id}`. See
  [ADR 50](../adr/0050-pool-settings-are-pool-state.md) and
  [a-pool-holds-settings](../plans/a-pool-holds-settings.md).
- 2026-09-23 — **Accounts over `/v1`, for a session only.** `GET /v1/account-kinds`,
  `GET /v1/accounts`, and `PUT` and `DELETE /v1/accounts/{kind}/{name}` read, store, replace and
  forget an account the daemon holds in `auth.db`, beside the ones config declares. No route answers
  a secret. A bearer token is refused on all four. See
  [accounts-in-the-auth-db](../plans/accounts-in-the-auth-db.md).

- 2026-09-20 — **The daemon logs.** Every action the pool records, every refusal and failure,
  the startup facts and the auth events reach stdout as one levelled line each, text by default
  and JSON on request, at a level `[log]` or `NOTEMAP_LOG_LEVEL` chooses. See
  [daemon-logging](../plans/daemon-logging.md).
- 2026-09-15 — **Cancelling a manual mark, and `templates` on the summary.** `POST /v1/routing/{record}/cancel` on a
  record naming the user is no longer refused, and the routing summary's `templates` names which
  templates still stand. See [shell-minor-changes](../plans/shell-minor-changes.md).
- 2026-09-13 — **The action log narrows by kind.** `GET /v1/actions` takes `kind`, comma-separated,
  refused as `422 bad-kind` where a word names nothing the log writes, and `next` carries it. An
  `Action`'s `kind` is now the closed list in the schema rather than a bare string.
- 2026-09-10 — **`/route` and `/route/preview` take the words a delivery carries.** Both bodies
  gained an optional `content` beside the arguments, on the destination shape and the template
  shape alike; content that fails the item's payload type is `422 content-invalid` with issues, and
  a record carries in its `target` the words it was decided with.
  ([routing-edits](../plans/routing-edits.md),
  [ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md))

- 2026-09-09 — **A destination can be asked what one value it holds is called.**
  `GET /v1/destinations/{id}/named?capability&field&value` answers the entry that value names, or
  answers with no entry where it has nothing by that name. It sits beside `/candidates` rather than
  inside it: a browse is capped, and the value a surface is already holding is exactly the one a
  truncated page may never mention. Same two checks, same failure kinds, same `404`. A kind whose
  places are their own names — a vault's paths — answers `not-offered`.
  ([ADR 44](../adr/0044-naming-a-value-is-a-second-question-a-destination-answers.md))

- 2026-09-08 — **The capability names on the wire lose the word *file*.** `create-file`,
  `append-to-file` and `create-or-append-file` become `create`, `append` and `create-or-append`
  everywhere `/v1` names one — a description, a routing decision, a template, a candidates query.
  Routing templates were migrated; routing records keep the spelling they were written with, so a
  record read back says what happened. `GET /v1/destination-kinds` answers a third kind, `arena`,
  whose settings hold an account name and nothing else.
  ([plan](../plans/arena-destination.md))

- 2026-09-07 — **Routing templates on the wire, and a tag that applies one.** `GET`, `POST`,
  `PATCH` and `DELETE` over `/v1/templates`, with `GET /v1/templates/{id}/report` as the live read
  a settings page asks per row. `POST /v1/items/{id}/route` and `/route/preview` take a **template**
  in place of a destination, a capability and arguments — one route, two bodies, because it is one
  decision either way — and `GET /v1/items/{id}/route/resolve` answers what a template would route
  an item as while reserving nothing. `POST /v1/items/{id}/tag` may now apply a template, answering
  `422 trigger-refused` where the template is stale, and `/untag` may now refuse one:
  `409 trigger-tag-held`, where the tag filed the item and what it filed still stands. A routing
  record says which template it came from and whether the tag applied it.
  ([plan](../plans/routing-templates.md),
  [ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md),
  [35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md),
  [36](../adr/0036-a-folder-is-created-required-or-established-once.md),
  [37](../adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md))

- 2026-09-07 — **An `Item` answers its assets, `GET /v1/sources` answers the sources, and there is
  one payload type.** An item carries `assets` wherever one is answered — the `Asset` rows its
  payload references, resolved at read time and absent where it references none, on the routing
  summary's own terms. `GET /v1/sources` lists every source an item came in through with its count
  and its last capture, unpaginated as `GET /v1/tags` is, which is how a program feeding the pool
  from outside is seen to still be feeding it. `missing-asset-slot` left the error table with the
  payload types that collapsed into `note`.
  ([plan](../plans/memos-relay.md),
  [ADR 38](../adr/0038-text-and-image-collapse-into-one-payload-type.md))

- 2026-09-04 — **What a delivery produced, and what one would produce.** A routing record now says
  whether it kept an output, what those bytes are and what the destination could not carry, with
  `GET /v1/routing/{record}/output` answering the bytes themselves under the inert headers an
  asset's own read carries. Beside it, `POST /v1/items/{id}/route/preview`: the body `/route`
  takes, answering what would be written instead of writing it — a `POST` that changes nothing,
  said out loud rather than smuggled in, and refused for the reasons `/route` is refused.
  ([plan](../plans/delivery-output-and-preview.md),
  [ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md))

- 2026-09-02 — **A destination can be asked what a field has already held on it.**
  `GET /v1/destinations/{id}/remembered` names a capability and a field and answers each distinct
  value the pool's own routing records have used, with how often and when the last one was. It is
  the other half of `/candidates`: that one asks the destination what it offers and can fail; this
  one reads the pool and cannot, so it answers whether or not the vault is reachable. Facts and not
  an order — which to put first is the caller's. A `delivered` record counts outright and a
  `pending` one counts unless its delivery was abandoned. Capped rather than paginated, on
  `/candidates`' own terms.
  ([plan](../plans/typed-routing-composer.md))

- 2026-09-02 — **`GET /v1/destinations/{id}/probe`.** The third read that reaches the outside
  world, beside `/description` and `/candidates`, and the only one that answers what a person means
  by "does this work". Every answer is a `200` — `ready`, `rejected`, `unreachable`, `unusable`,
  `not-offered` — because a destination that is asleep is not a broken request.
  ([plan](../plans/destination-checks-and-accounts.md),
  [ADR 30](../adr/0030-a-destination-can-be-asked-whether-it-is-really-there.md))

- 2026-09-02 — **`GET /log` is gone.** The page the daemon served for the action log is deleted and
  the app answers that path, an unmatched extensionless path already falling through to it.
  `GET /v1/actions` is unchanged and was always the promise; the page was host surface this spec
  had already called removable.
  ([plan](../plans/log-in-the-shell.md), [ADR 29](../adr/0029-the-action-log-is-a-shell-surface.md))

- 2026-09-01 — **Every `/v1` write declares its media type, carrying a body or not.** The rule
  used to skip the routes that read no body and the ones whose optional body was absent, which
  left `.../archive`, `.../unarchive`, `.../mark-processed`, `.../retire`, `.../unretire` and
  `.../cancel` reachable as a simple cross-site `POST`. They are now asked for `application/json`
  like everything else, so a cross-origin write is preflighted and dies on the CORS headers the
  daemon does not send. ([plan](../plans/login-and-access-tokens.md))

- 2026-08-31 — **A destination can be asked what a field could hold.**
  `GET /v1/destinations/{id}/candidates` sits beside `/description`: the capability, the field and
  an opaque scope as query parameters, capped rather than paginated. The route checks the
  capability and the field itself before the destination is asked anything — `422
  capability-undeclared` and the new `422 field-not-askable` — and otherwise answers `200` with
  entries, or `unreachable`, `unusable` or `not-offered`, on `/description`'s own terms.
  ([plan](../plans/destination-targets.md),
  [ADR 26](../adr/0026-a-destination-can-be-asked-what-an-argument-could-hold.md))

- 2026-08-31 — **`arguments` replaces `target` on the wire.** `POST /v1/items/{id}/route`'s body
  and what a `destination` routing record carries under its own `target` field now name it
  `arguments`, and `targetSchema` in a `Capability` is `argumentsSchema`. The refusal joins it:
  `target-invalid` is `arguments-invalid`. A routing record's `target` field itself is unchanged —
  that names the destination-or-user a record resolves to, which is the sense CONTEXT.md's
  glossary keeps the word for. No behaviour changed.
  ([plan](../plans/destination-targets.md))

- 2026-08-31 — **`/v1` is behind a credential.** The 2026-08-02 decision that there is no
  authentication is revised: `401 unauthenticated`, `403 session-required`, `422 not-a-session` and
  `429 too-many-attempts` join the status table, `/v1/session`, `/v1/sessions` and `/v1/tokens`
  join the routes, and health answers liveness without the pool identity to a caller outside the
  door. The pages the daemon serves stay open; everything they ask for does not.
  ([plan](../plans/login-and-access-tokens.md), [ADR 27](../adr/0027-the-daemon-authenticates-and-core-does-not.md))

- 2026-08-27 — **`GET /v1/health` answers the daemon's version**, baked in at bundle time from the
  workspace version and matching the image tag. Amends this document's own line that nothing but
  the pool identity belonged there: a container behind a proxy has an operator, and they have to be
  able to ask what is running. ([plan](../plans/run-story.md))

- 2026-08-25 — **The uploader mints the asset id.** `PUT /v1/assets/{id}` replaces
  `POST /v1/assets`: the bytes still go up raw under the same headers, but under an id the caller
  chose, so a capture's envelope can name its assets before anything is sent. A first upload is
  `201` with `Location`, an identical one replayed under that id is `200`, and an id already naming
  something else is `409 asset-id-conflict`. The raw-body carve-out in the media-type guard matches
  a method and a path pattern now that the path carries an id.
  ([plan](../plans/client-minted-assets-and-health.md),
  [ADR 22](../adr/0022-the-uploader-mints-the-asset-id.md))

- 2026-08-25 — **The daemon says which pool it is holding.** `GET /v1/health` answers that it is up
  and the identity of the pool behind it — the identity [mirror.md](mirror.md) has claimed is
  readable since 2026-08-11 and nothing served. It has no refusals and no parameters, and no client
  reads it yet: what a client does with a pool identity is
  [durable-offline-client](../plans/durable-offline-client.md)'s.
  ([plan](../plans/client-minted-assets-and-health.md))

- 2026-08-24 — **The edit route carries an envelope, and an item names its revisions.**
  `POST /v1/items/{id}/edit` takes the source making the edit and that source's own id for it
  beside the payload, so an edit resent after a lost response answers with the revision it already
  made; an envelope claiming an identity another item holds is `409 source-item-changed`. An item
  spells `revisedInto` as a list of ids, the revised half of the outcome carries `revisionOf`, and
  `409 item-superseded` left both the edit route and the two classification routes. The queue's
  position is a capture time now, the same key the feed and the archive read.
  ([plan](../plans/editable-until-processed.md),
  [ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md))

- 2026-08-18 — **Destinations are edited over `/v1`, and wiring one is no longer a restart.**
  `GET /v1/destinations` answers rows the pool holds — instantly, unpaginated, retired ones
  included, probing nothing — and what one can *do* moves to
  `GET /v1/destinations/{id}/description`, so a settings screen never stalls on an unmounted drive.
  Create, edit, retire, unretire and delete sit beside them, with `GET /v1/destination-kinds`
  publishing the schema a client builds its form from. `[[destinations]]` leaves `config.toml`,
  and an unrecognised key there is now named in a startup warning and ignored rather than refusing
  to start — while a key the daemon knows, with a value it cannot honour, still refuses.
  ([plan](../plans/destinations-in-the-pool.md),
  [ADR 20](../adr/0020-destinations-are-pool-state.md))

- 2026-08-17 — **Tagging, untagging and editing are on the wire.**
  `POST /v1/items/{id}/tag` and `/untag` carry the tag in the **body**, because a namespaced tag has
  a slash in it and a path segment cannot hold one without an encoding every layer has to agree to
  leave alone; both absorb a call for what the item already says rather than refusing it, and
  neither carries an agent — with no authentication a tag added here is an anonymous person, as
  archiving and routing already are. `POST /v1/items/{id}/edit` takes the payload **verbatim** and
  answers the `EditOutcome`, so a client reads amend-versus-revise off the pool rather than
  declaring an intent it cannot know is still true. `item-superseded` joined the refusal table at
  `409` and `payload-type-changed` at `422`, both by the rule already written.
  ([plan](../plans/editing-and-classification.md))

- 2026-08-17 — **The document is what the client's refusals are checked against.** Every code the
  document declares now has a reading in the client, derived from the generated types rather than
  listed by hand, so adding a code to a route obliges a client to say what it means. The UUIDv7 note
  below is revised: minting comes from a package on both sides of the wire. See
  [client-review-fixes.md](../plans/client-review-fixes.md).

- 2026-08-14 — **Items can be routed out over the wire.** `GET /v1/destinations` reports what each
  wired adapter declares, capabilities and argument schemas and all, so a client builds arguments
  from the destination's own terms rather than from anything `/v1` holds.
  `POST /v1/items/{id}/route` records the decision and attempts the delivery inline — and **may
  answer a record that has not landed**, which is written down rather than left to be discovered:
  `state` is `pending` when the destination could not be reached, and a client reading a record as
  arrival is wrong exactly when one is down.
  `POST /v1/routing/{record}/cancel` calls off a pending delivery and answers `204`, being the one
  path that names a single routing record. `PreparationRefusal`, `AttemptFailure` and
  `CancelRefusal` joined the refusal table, all decided by the status rule already written.
  *(Amended 2026-08-17: describing a destination is asynchronous, as `core.md` already required, so
  `GET /v1/destinations` reports one that could not answer as `undescribable` rather than dropping
  it, and `POST /route` refuses `422 unreachable` when it cannot read a destination's capabilities
  at all.)* ([plan](../plans/destination-fs.md))
- 2026-08-14 — **The queue and the archive are served, and so are the decisions that drain them.**
  `GET /v1/queue` and `GET /v1/archived` page oldest first from a **content-time** position, which
  is spelled exactly like the feed's and means something else — nothing in the wire form can tell
  the two apart, so the consequence is written down rather than defended against
  *(reversed 2026-08-24: the key is capture time, the feed's own, and the three surfaces are one
  ordering)*. Neither takes an `order` *(reversed 2026-08-17: both do, defaulting to oldest first)*.
  `POST /v1/items/:id/archive`, `/unarchive` and `/mark-processed` each take an optional
  strict JSON body, so a decision with nothing to add sends nothing, and
  `GET /v1/items/:id/routing` answers where an item has been — refusing an id the pool does not
  hold, unlike the action log, because routing records are the item's own state and go when it
  does. `already-archived` and `not-archived` joined the refusal table at `409`; `item-purged`
  joined it at `404`, ahead of the purge that will raise it.
  ([plan](../plans/queue-drains.md))
- 2026-08-12 — **Assets are transferable.** `POST /v1/assets` takes the bytes raw under a required
  media type and filename, checks an optional `Repr-Digest` against what it received, and enforces
  a configured size limit against the stream. `GET /v1/assets/:id` answers the asset and
  `/content` the bytes — served honestly, with `nosniff`, a sandbox CSP, the blob hash as `ETag`
  and an immutable cache, and `inline` only for media that cannot execute. `asset-hash-mismatch`
  left the refusal table; `no-such-asset`, `blob-missing`, `asset-too-large`, `missing-filename`
  and `digest-mismatch` joined it. What none of this defends is now written down in
  [security.md](security.md). ([plan](../plans/asset-upload-and-images.md))
- 2026-08-12 — The action log is served: `GET /v1/actions`, newest first by default, paginated by
  position and narrowable with `item` — which is never validated, since the log outlives what it
  describes and an id no item has is an empty page rather than a `404`. The order, limit and
  position parsing is shared with the feed, and `next` carries whatever a surface pages by. A
  page at `/log` renders it, on the same host-surface terms as `/docs`.
  ([plan](../plans/action-log-feed.md))
  *Superseded 2026-09-02*: `/log` is a route of the app, not a page the daemon serves. What this
  spec promised is `GET /v1/actions`, which is unchanged.
  ([plan](../plans/log-in-the-shell.md), [ADR 29](../adr/0029-the-action-log-is-a-shell-surface.md))
- 2026-08-10 — The document is served with something that reads it: an OpenAPI playground at
  `/docs`, Swagger UI vendored out of `swagger-ui-dist` by the daemon's build step and pointed
  at `/v1/openapi.json`. Host surface, outside the contract and absent from the document.
- 2026-08-08 — The subset is served. `apps/daemon` is a real host: TOML config, the SQLite
  store, the ajv validator and UUIDv7 ids wired onto `createPool`, answering `POST
  /v1/captures`, `GET /v1/feed`, `GET /v1/items/:id` and `GET /v1/openapi.json` on localhost,
  with a throwaway capture-and-feed page at `/`. Implementation added `bad-limit` and
  `bad-order` to the refusal table and settled that the envelope is strict.
  ([plan](../plans/capture-feed-mvp.md))
- 2026-08-08 — The capture-and-feed subset is specified rather than stubbed: the two writes and
  two reads it needs, the error envelope and the full refusal-to-status table, pagination by
  position, transport and bind, and the OpenAPI document. Nothing is implemented yet; the
  daemon that answers these routes is
  [capture-feed-mvp.md](../plans/capture-feed-mvp.md) phase 3.
  ([plan](../plans/http-v1-subset-and-positions.md))
- 2026-08-18 — **The surface is exercised end to end.** A seeder fills a pool over `/v1` alone —
  queued, processed, archived, an image with its bytes, and one item routed to each destination the
  daemon reports — and backs both the full-stack suite and `pnpm seed` for a development pool. CI
  now also regenerates the client's types from the OpenAPI document and fails on a diff, so a
  document that is current cannot sit beside types that are not.
  (plan: `docs/plans/complete-integration-tests.md`)

---

## Outcome

The daemon's HTTP surface: the only way into a pool over a network, and the interop contract
other software builds against. One versioned prefix, `/v1`, from the first commit.

---

## Scope

### In scope

- The `/v1` resource model: captures, items, feed, queue, tags, suggestions, artifacts,
  routing, archive, purge, assets, the action log.
- Pagination, error model, content types.
- Asset upload and download.
- The wire form of the sync surface — the protocol itself is [sync.md](sync.md).

### Out of scope

- Authentication and authorization — see the open question below; nothing for the first slice.
- Micropub — an intake adapter over the native envelope, never the primary API
  ([standards.md](../standards.md#the-ingestion-contract-the-inbox)).
- Webhooks or push of any kind; clients poll.

### Settled here, and what is still stub

Settled (2026-08-08): `POST /v1/captures`, `GET /v1/feed`, `GET /v1/items/:id`, the error
envelope and the complete refusal-to-status table, pagination by position, content types, the
bind address and port, and the OpenAPI document.

Settled (2026-08-11, amended 2026-08-25): asset upload and download — `PUT /v1/assets/{id}`,
`GET /v1/assets/:id` and
`GET /v1/assets/:id/content`, the upload's integrity check and size limit, and which media types
are served inline.

Settled (2026-08-11, amended 2026-09-02): `GET /v1/actions`. The page at `/log` was the daemon's
until 2026-09-02 and is the app's now, which this spec does not describe.

Settled (2026-08-14): `GET /v1/queue` and `GET /v1/archived`, both paginated by a capture-time
position *(the key was content time until 2026-08-24)*; archiving and unarchiving an item; marking
one processed by hand; and reading an item's routing records.

Settled (2026-08-14): `GET /v1/destinations`, `POST /v1/items/{id}/route` — whose response may name
a delivery that has not happened yet — and `POST /v1/routing/{record}/cancel`
([ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)).

Settled (2026-10-26): `POST /v1/routing/{record}/withdraw` and `/reinstate`, each answering the
record, and `GET /v1/routing/{record}/presence`, answering `present` with `found` of `of`,
`absent`, or `unknown` with an optional `detail`
([ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md)). Presence is a `GET`: it asks the
destination and changes nothing, and anything the destination could not say is an answer of
`unknown` rather than a refusal, as `not-offered` and `unreachable` are on a preview. A record
carries `withdrawnAt` where it is withdrawn and `pointers` where its delivery made several things.
`WithdrawRefusal`, `ReinstateRefusal` and `LocateRefusal` joined the refusal table: `no-such-record`
at `404`; `not-delivered`, `marked-by-hand`, `already-withdrawn`, `not-withdrawn` and
`edited-since-withdrawal` and `superseded` at `409`, each conflicting with state the caller can read.

Settled (2026-08-17): `POST /v1/items/{id}/tag` and `/untag`, and `POST /v1/items/{id}/edit`,
whose answer says whether the edit became an amendment or a revision.

Settled (2026-08-20): `GET /v1/tags`, and `routing` on the `Item` — a summary of where an item has
been, carried by every read that answers items.

Settled (2026-08-25, amended 2026-08-27): `GET /v1/health` — that the daemon is up, which pool it
is serving, and its own version.

Settled (2026-09-07): `GET`, `POST`, `PATCH` and `DELETE` over `/v1/templates`,
`GET /v1/templates/{id}/report`, `GET /v1/items/{id}/route/resolve`, and the second body shape
`POST /v1/items/{id}/route` and `/route/preview` accept — a template in place of a destination, a
capability and arguments. `POST /v1/items/{id}/tag` may now apply a template, and may refuse
because of one.

Settled (2026-09-07): `GET /v1/sources`, and `assets` on the `Item` — the payload's references
resolved, carried by every read that answers items.

Settled (2026-09-24): `GET /v1/unfurl`, what an external link points at, read by the daemon and
held in memory — the one route whose outbound address the caller chooses
([ADR 51](../adr/0051-an-unfurl-is-the-daemons-and-is-not-enrichment.md)).

Still stub, and unwritten below: suggestions and their decisions, artifacts and corrections, purge
and tombstones, range requests over asset content, the wire form of sync delta reads, and
authentication. Nothing here forecloses them; they get the same treatment when their slice is
built.

**What this surface deliberately does not defend is written down**, rather than left to be
discovered: [security.md](security.md).

---

## Behavior

### Standing rules

- **Versioned from the first commit.** `/v1` may take breaking changes until the first pool
  exists that would be upsetting to lose; from then on breaking changes mean a new version and
  a changelog ([ADR 9](../adr/0009-versioned-api-mutable-until-first-real-pool.md)).
- **The daemon authenticates** (decided 2026-08-27, revising 2026-08-02's "no authentication for
  now"). One middleware over `/v1` takes either a session cookie or `Authorization: Bearer`, and a
  request carrying neither is `401 unauthenticated` in this document's own refusal envelope. A
  daemon nobody has set a password on asks for nothing and behaves exactly as it did before. The
  rest of this document still describes the undefended daemon in places; see
  [the login plan](../plans/login-and-access-tokens.md).
- Every intake path produces the same capture envelope: a typed payload, the source, the
  source's own identifier, and the capture time ([standards.md](../standards.md)).
- A capture is identified by a client-generated id; submitting it twice has no additional
  effect.
- Reads of the feed and queue are ordered and paginated by **position**; core owns no cursor
  and no processing position ([ADR 10](../adr/0010-feed-and-queue-sort-differently.md),
  [ADR 14](../adr/0014-pagination-by-domain-position.md)).

### Transport

- **`application/json; charset=utf-8` in both directions, declared whether or not anything is
  carried.** Every `POST`, `PUT` and `PATCH` under `/v1` states its media type, and one that is
  anything but `application/json` — or absent — is refused `415 unsupported-media-type`. That
  holds for the routes reading no body at all, which have nothing to be wrong about and are asked
  anyway: a media type no HTML form can send is what makes a browser preflight a cross-origin
  write, and a preflight is what the daemon refuses by sending no CORS headers
  ([security.md](security.md#no-cors-headers-which-is-load-bearing)). The upload is the one
  exception, and it is a `PUT` carrying bytes under their own type, which no form can send either.
  Parameters on the type are ignored, and so is the charset — the body is parsed as UTF-8
  regardless.
- **The daemon binds `127.0.0.1` by default**, on port `4747`; both are configurable. It sends
  no CORS headers: nothing but a page it serves itself is meant to reach it, and adding the
  header is the moment to reconsider authentication rather than a convenience. Binding wider
  than localhost exposes an unauthenticated pool to whoever can reach the address — the
  configuration allows it, and nothing in `/v1` defends it.
- The app is served at `/` and every path of its own it routes, and the playground at `/docs`.
  Everything the API itself answers is under `/v1`.
- **The pages the daemon serves stay reachable without a credential, and what they ask for does
  not.** The app and `/docs` are files: they are the application, not the pool, and something
  has to be able to draw a login. Each draws nothing until it calls `/v1`, and every one of those
  calls is behind the door — an unauthenticated app is a surface that reports a refusal rather
  than one full of somebody's material. Shutting them would also answer a person a JSON refusal
  where they asked a browser for a page. `/v1/openapi.json` is open for the same reason and one
  more: it describes the routes and never the pool, so closing it would break a signed-out
  operator's only way to read the API without withholding anything the source does not say.
- **`GET /v1/health` is open, and answers less from outside.** The shell probes it to tell a
  closed door from a daemon that is down, so a `401` here would make the two look alike. It
  answers liveness and the version to anyone; `pool` is omitted where a password is set and
  nothing was presented, because which pool this is, is a fact about the pool. Where no password
  is set there is no door to be outside of, and it answers everything as it always did.
- An unknown path **under `/v1`** is `404 unknown-route`. A known path with the wrong method is
  `405`, carrying an `Allow` header listing the methods that path does answer. `OPTIONS` is one
  of them, and is answered `204` with the same `Allow`.
- **An unknown path outside `/v1` answers the app's shell**, `200 text/html`, so that the app
  can route it in the browser — its own paths exist nowhere else. A path carrying a file
  extension is exempt and stays a `404`: answering the shell there hands a browser HTML where
  its own markup told it to expect a script. A daemon built without an app answers `404` to
  both, and serves `/v1` unchanged.

### Instants

Every time the API accepts — `capturedAt`, and the `at` of a position — is an **ISO 8601
instant**, and is stated back in the RFC 3339 UTC form core uses.

| Accepted | |
|---|---|
| `2026-08-08T09:00:00.000Z` | any fractional precision, or none |
| `2026-08-08T09:00Z` | seconds optional |
| `2026-08-08T09:00:00+02:00` | an offset, converted to UTC |
| `2026-08-08` | a date alone, meaning midnight UTC |

Everything else is refused — `Aug 8 2026`, `8/8/2026`, epoch seconds, and calendar impossibles
like `2026-02-31`, which a naive parser silently rolls over into March.

**A date-time without an offset (`2026-08-08T09:00:00`) is refused.** It names no instant: read
as UTC it is wrong for every client that meant local, and read as the daemon's own zone the
captured instant would depend on where the daemon happens to run. A client that means local time
says so with an offset, which is exact. The refusal is `400 malformed-envelope` with keyword
`format` for a capture, `422 bad-position` for a position.

What is accepted is wider than what is returned: the daemon normalises before core sees it, so a
`Timestamp` in the pool is always RFC 3339 UTC and a round trip returns the canonical spelling
rather than the one the client wrote.

### Health

`GET /v1/health` — that the daemon is up, which pool it is holding, and what it is.

```json
{ "pool": "a1c9f2e4-6b30-4d51-9e7a-2f8b40c1d6e3", "version": "0.2.0" }
```

- **Liveness is the `200` itself.** The route has no refusals: a daemon that cannot answer is not
  answering, and a body reporting its own unhealthiness would be a fiction the connection already
  disproved.
- **The version is the release the daemon was built from** — the workspace version, baked in at
  bundle time, and the same number the image is tagged with. It says what this daemon *is*, never
  anything about the pool: an upgrade changes it and nothing in the pool moves. A daemon that was
  not built — a test run, or the source run directly — answers `0.0.0-dev`, because a number there
  would be a claim about a release nobody cut.
- *Amended 2026-08-27.* This section previously said nothing else belonged in the response, "no
  version, no schema number, no uptime — because nothing asks for those yet". Something does now:
  the daemon is deployed as a container behind a proxy ([security.md](security.md)), and the person
  running it has to be able to ask what is running rather than infer it from an image tag that
  `latest` makes a lie. The reasoning stands for schema number and uptime, which stay out.
- **The pool identity is opaque**, minted with the pool and stable for as long as that pool exists.
  It says *which* pool, never anything about it: not its age, not its size, and not the daemon
  serving it. Two daemons over one pool answer one identity.
- **A rebuilt pool answers a different identity**, because a rebuild makes a new pool
  ([mirror.md](mirror.md)). That is the whole point of serving it: a client holding anything it read
  from a pool — a cached window, a delta cursor — can tell that what it holds describes somewhere
  else. What it should then do is [sync.md](sync.md)'s open question, and unanswered.
- It takes no parameters and is not paginated.

### Logging

The daemon says what it did and what went wrong on stdout, one levelled line per event, for the
person reading `docker logs` (added 2026-09-20, [plan](../plans/daemon-logging.md)).

- **Every action the pool records is a line**, heard from core after the transaction that
  appended it commits ([core.md](core.md#the-action-log)), so the log says exactly what the action
  log holds — template firings, deferred deliveries and abandonments included, which no route
  ever sees. The line carries the kind, the item, the agent and the action's own facts.
- **Four levels.** `error` is a throw nobody expected — a request that threw, a runner's pass
  that threw, a sweep or a reclaim that failed — with its stack. `warn` is a fact the admin should act on: an
  unknown config key, a plain-HTTP origin, an adapter's account warning, a sign-in that arrived
  for a host `daemon.origin` does not name, a refused sign-in, and the actions that say work went
  wrong — `delivery-failed`, `work-failed`, `work-abandoned`. `info` is what happened: every
  other action, the startup facts, a session opened or ended, a token minted or revoked, a sweep
  that released something or a reclaim that took something, shutdown. `debug` is every request —
  method, path, status, duration, whether a session, a token or nobody asked, and a refusal's
  `code` — plus a job resolved and a sweep or a reclaim that took nothing.
- **Requests are `debug` rather than `info`** because the shell polls the action log on its own
  tempo ([ADR 32](../adr/0032-a-shell-learns-what-happened-by-reading-the-log.md)) and the
  container's healthcheck asks `/v1/health`; at `info` the log would be mostly that.
- **Facts, never material.** A line never carries a payload, a request body, a password, a token's
  secret, a cookie or an `Authorization` header; a field named like one, up to two levels down,
  is printed redacted. A tag
  name or a destination name may appear, because the action's own detail carries it.
- **Two formats, one stream.** `text` is one line a person reads — the clock, the level, the
  message, then `key=value` pairs, an error's stack indented below. `json` is one object per
  line with `level`, `time` and `msg`, for a collector. Both go to stdout, warnings and errors
  included, so one ordering reaches `docker logs`. The CLI's answers are program output and stay
  outside the log.
- **`[log]` in the config**: `level` (`debug` | `info` | `warn` | `error`, default `info`) and
  `format` (`text` | `json`, default `text`). `NOTEMAP_LOG_LEVEL` overrides `level` and nothing
  else, refused like a bad file value when it names no level.
- **The address line stays what it was** — `<pool> on http://<host>:<port>` — because a
  supervisor reads readiness from it.

### Captures

`POST /v1/captures`

The request body is core's `CaptureEnvelope` **verbatim** — no wrapper, no renaming:

```json
{
  "id": "0198f0c2-...",
  "source": "capture-page",
  "sourceItemId": "0198f0c2-...",
  "capturedAt": "2026-08-08T09:00:00.000Z",
  "payload": { "type": "text", "content": { "text": "a thought" },
               "metadata": {}, "assets": [] },
  "tags": ["kind/quote"]
}
```

A capture carrying a trigger tag may carry values for what its template asks *(added 2026-10-19)*,
in `arguments`, keyed by tag: `"arguments": { "route/todo": { "heading": "Next" } }`. A tag whose
template cannot apply with them is dropped from the capture, as any trigger tag that cannot route
is ([core.md](core.md#classification)). Like the tags, they are not part of what a replay is
compared on.

- `201 Created` on a first capture. The body is the `CaptureOutcome` verbatim —
  `{ "kind": "captured", "item": { … } }` — and `Location: /v1/items/<id>` names the item.
- `200 OK` on a replay: `{ "kind": "already-captured", "item": { … }, "matchedOn": "id" }`,
  where `matchedOn` is `"id"` or `"source"`. No `Location`: nothing was created.
- A replay under an existing identity whose content differs is a refusal, not a success — `409`,
  see the table.
- **A re-read under a source identity is answered by the head of its line** *(added 2026-10-20,
  [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md))*, as
  [core.md](core.md#intake-and-sync) decides. `already-captured` with `matchedOn: "source"` may
  therefore carry a different item from the one holding the identity, and the two `409`s name the
  head in `existing`: `source-item-changed` where it still says the source's word, so the source
  edits it, and `source-item-diverged` where somebody else has changed it too.
- **`continues`** names the head a diverged source continues. The capture is then an ordinary
  one under an identity of its own, which the line follows from here on, and its trigger tags are
  dropped rather than fired. Naming anything but a head somebody else has edited, in a line from
  the same source, is `409 continues-not-head`.
- **A capture time or offset that differs under a known source identity is ignored**, and the one
  the pool first took is kept. A re-read is decided on its payload.

**A client that mints its own capture id supplies that same value as `sourceItemId`.** One
minted value fills both fields. The two identities answer different questions
([core.md](core.md#intake-and-sync)), but for a client that mints at the moment of capture they
have the same answer, and inventing a second value would only be a second thing to keep. A
passive source that is re-read rather than replayed omits `id` and supplies its own
`sourceItemId`, which is what the two fields are actually for.

### Items

`GET /v1/items/:id` — `200 OK` with the `Item` verbatim, or `404 no-such-item`.

In the subset because the app needs to read back what it just wrote, and because `Location` on a
`201` that resolves to nothing is a lie.

`GET /v1/items?id=<id>&id=<id>` — `200 OK` with `{ "values": [Item] }`, each as the single read
answers it *(added 2026-10-09)*. For a caller that heard of several items at once, from the action
log, and would otherwise spend a request on each.

- **In the order the ids were asked**, and an id named twice is answered once.
- **An id the pool does not hold is left out, not refused.** The ids come from a log that outlives
  what it names, so an item purged between the entry and the read is ordinary.
- **`id` is repeated**, as `tag` is. None at all is `422 id-required`: a bare `GET /v1/items`
  answering an empty list would read as a listing that found nothing.
- **At most 100 ids**, counted after duplicates are dropped. More is `422 limit-too-large`, carrying
  `limit` and `max`: refused rather than clamped, as a page's `limit` is.
- **The answer is `{ "values": [Item] }` and nothing else** — no `next`, since nothing pages.

**An `Item` carries `routing` wherever one is answered** — the item route, the feed, the queue, the
archive, a capture outcome, an edit outcome:

```json
{ "routing": { "records": 2, "pending": 1,
               "to": [ { "kind": "destination", "destination": "0198f0c2-..." },
                       { "kind": "user" } ],
               "templates": [ "0198f0c3-..." ] } }
```

- **Absent where the item has been nowhere**, like `archived`, rather than present and zeroed.
  `revisedInto` is the exception and is **always spelled, empty where nothing was revised from the
  item** (amended 2026-08-24): it is a list, whose empty is a value rather than a claim, and every
  reader of it asks for its length.
- `to` is **distinct and in the order the records were made**, and names a destination by id: a
  client resolves the name from `GET /v1/destinations`, which it already reads, and a record's
  capability, arguments and pointer are not here.
- **`pending` is what has not landed**, on the same terms as a record's `state`. It is the whole of
  what a row can say about arrival; `GET /v1/items/{id}/routing` is what says which record.
- **`templates` names the templates whose records stand** *(added 2026-09-15)*, distinct and in the
  order the records were made, empty where none was applied. It is what says a trigger tag cannot
  come off ([classifying an item](#classifying-an-item)) without a read of the records per row.
- A summary saying nothing and one saying `records: 0` are the same claim, so only the first is
  spelled — a cancelled last reservation takes the field away again.

**An `Item` carries `continues` and `sourceWord` where it has them** *(added 2026-10-20)*:
`continues` is the id of the head a continuation was made to continue, and `sourceWord` is the
payload its line's source last said, present only while the item says something else. Both are
absent rather than empty otherwise.

**An `Item` carries `processedAt`, always** *(added 2026-10-21)*: when it was **processed**
([core.md](core.md#the-pool-and-the-feed)), an instant in the same form as `createdAt`, and equal to
it where nothing has processed the item. A client ranks a row under either key of the feed from
the item alone, and takes the value from the pool rather than working it out: the routing summary
carries no record times, so a decision taken back is not something it could recompute.

**An `Item` carries `assets` on the same terms** — every asset its payload references, resolved:

```json
{ "payload": { "assets": [ { "slot": "000", "asset": "0198f0c2-..." } ] },
  "assets": [ { "id": "0198f0c2-...", "filename": "whiteboard.png",
                "mime": "image/png", "blob": "sha256-...", "bytes": 8,
                "dimensions": { "width": 1600, "height": 900 } } ] }
```

- **Derived at read time and never stored.** The payload's own `assets` are what was written and
  are untouched; this is the `Asset` rows they name, read in the same transaction, so an asset
  swept between two reads cannot make a row describe an attachment that has gone.
- **Absent where the payload references none**, as `routing` is, rather than present and empty.
- **In slot order**, which is the order a rendering draws in. Slots sort as strings, and the
  payload's own array order is not kept — the store reads an item's references back ordered by
  slot. So **a capture attaching more than one file names its slots as zero-padded indices**,
  `000`, `001`, `002`, which is the one naming under which sorting as strings and counting agree.
  `010` before `9` is what a producer numbering them plainly would get, and nothing checks it.
  A capture attaching one file names its slot whatever it likes; there is nothing to order.
- A flat list rather than pairs: the slot is in `payload.assets`, and a reader that wants both
  joins on the id it already has. What it saves is a read per attachment to answer "is this one a
  picture" — `mime` is the answer, and nothing derives that from the payload's type.
- **`dimensions` is a picture's as it is drawn** *(2026-10-08, [ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md))*: read by the
  pool from the bytes of an asset whose media type is `image/*`, a JPEG's EXIF orientation
  applied, so a reader can keep a picture's room before its bytes arrive. Absent where the bytes
  could not say, for a HEIC or an AVIF, whose turn the pool does not read, and on a picture stored
  before the pool measured them until the host has.

### The feed

`GET /v1/feed`

| Parameter | Default | Meaning |
|---|---|---|
| `order` | `newest-first` | `newest-first` or `oldest-first` |
| `limit` | `50` | 1–500 |
| `after` | *(absent)* | The position to continue from |
| `tag` | *(absent)* | Repeated; an item is read only where it carries every one |
| `by` | `capture` | `capture` or `processed`: the key the feed is read by |
| `state` | *(absent)* | Repeated; `unprocessed`, `routed`, `archived` or `revised`, any one of them |
| `destination` | *(absent)* | Repeated; a destination id, any routing record naming one of them |
| `source` | *(absent)* | Repeated; a source id, an item captured through one of them |

- **`limit` above 500 is refused, never clamped** — `422 limit-too-large`, carrying `limit` and
  `max`. A page silently smaller than asked for is a bug a client finds late, in production,
  by noticing rows it never saw; a refusal is found on the first call.
- **`after` is a position**, spelled `<at>,<id>` — an instant, a comma, then the id of the last
  row seen. Ids are arbitrary strings and may contain commas, so the split is on the **first**
  comma only; an instant contains none.
- **A bare instant is accepted as a coarse entry point**: `after=<at>` with no comma bounds
  the read on `at` alone, strictly. It may skip rows sharing the boundary instant, which is
  what "coarse" means and why a continuation always carries the id.
- A position that is not one of those two forms is `422 bad-position`.
- **`tag` is a filter, and may be repeated** (added 2026-09-28): `tag=kind%2Fquote&tag=project%2Fa`
  reads only the items carrying both ([core.md](core.md#the-queue)). Repeated rather than
  comma-separated, as the log's `kind` is, because a tag is free text and may hold a comma. Each is
  trimmed as tagging trims and the same tag named twice is one; a `tag` that trims to nothing is
  `422 tag-invalid` carrying what was sent, the refusal tagging already answers for the same name.
  A tag no item carries is an empty page rather than a refusal, a filter being a question.
- **`words` is a filter** *(added 2026-11-01, [ADR 70](../adr/0070-a-filter-may-name-words.md))*, on the feed, the queue and the archive:
  `words=bike%20rack` reads only the items whose words hold both `bike` and `rack`, in any case,
  with or without accents, inside a word too ([core.md](core.md#the-queue)). One parameter, split
  on whitespace into terms; no phrases and no operators. Blank is no filter, and over 200
  UTF-16 code units, as sent, is `422 words-too-long` carrying the `limit`. `next` carries the words as the pool
  folded them, which read the same again.
- **`by` names the key** *(added 2026-10-21, [ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md))*: `capture`, the default, or
  `processed`, which reads the feed by `processedAt`. It is a parameter of its own rather than a third
  `order`, because which instant and which end are separate questions, and `order` means the same
  under either. Anything else is `422 bad-by` carrying what was sent and `allowed`.
- **Under `by=processed` the position is a processed-at time**, spelled `<at>,<id>` as every
  position is, the instant being the last row's `processedAt`. A position from one key handed to a read by the other is
  read as an instant on that key: a valid request for a different place, and not a refusal.
- **`state`, `destination` and `source` filter the feed** *(added 2026-10-20; `source` the queue
  and the archive too)*, on core's terms
  ([core.md](core.md#the-queue)). Each is repeated, and within one parameter any value matches;
  `tag` stays every one of, and the parameters all hold at once.
  `state=routed&state=archived&tag=kind%2Fquote` reads the quotes that were routed, archived or
  both. A `state` that is not one of the four is `422 bad-state` carrying the `value` and
  `allowed`, as the log's `kind` is refused. `archived` is the wire's word, as the archive route's
  is, whatever a shell calls it.
- **`destination` and `source` are ids, matched exactly.** One nothing names is an empty page, as a
  tag nothing carries is. An empty one is `422 bad-destination` or `422 bad-source`, carrying the
  `value`: a parameter naming nothing at all is a client's mistake, where one naming a destination
  since retired is a question.

The response is a slice:

```json
{
  "values": [ { … Item … } ],
  "next": "/v1/feed?order=newest-first&by=capture&limit=50&after=2026-08-08T09%3A00%3A00.000Z%2C0198f0c2-..."
}
```

- `next` is a **ready-to-fetch relative URL** carrying the order, the key, the limit, every
  `tag`, `state`, `destination` and `source`, and the next position, so a client pages by
  following a link rather than by reassembling a query it has to keep the parameters of.
- `next` is **absent on the last page**. There is never a trailing empty page: the daemon knows
  a page is the last one because core's slice says so, not because the next one came back
  empty.
- A position naming a row that no longer exists still works. It is a comparison, not a lookup
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)).
- Both orders may be read from one position. It names a place in the feed, not a direction of
  travel — `newest-first` continues below it, `oldest-first` above it.
- **A read by `processed` reorders under its reader.** A row processed while a reader walks moves
  to the newest end, and one whose decision is undone moves back; following `next` never repeats or
  skips a row whose `processedAt` held still ([core.md](core.md#the-pool-and-the-feed)).

### The queue and the archive

`GET /v1/queue` — every item that is unprocessed, oldest first by default. Unprocessed is the
whole of what it holds: archived, routed and revised items are all processed.

`GET /v1/archived` — every archived item, on the same key and the same default.

| Parameter | Default | Meaning |
|---|---|---|
| `order` | `oldest-first` | `oldest-first` or `newest-first` |
| `limit` | `50` | 1–500 |
| `after` | *(absent)* | The position to continue from |
| `tag` | *(absent)* | Repeated; an item is read only where it carries every one |
| `source` | *(absent)* | Repeated; a source id, an item captured through one of them |

- **Both take `order`, defaulting to oldest first** (decided 2026-08-17). Oldest first is what
  makes the queue a queue and stays the default, but which end a reader starts from is the
  reader's, as it is for the feed and the log — a person clearing a backlog may want the newest
  captures first, and core imposes no interface policy
  ([ADR 10](../adr/0010-feed-and-queue-sort-differently.md), superseded in part).
- `order`, `limit`, `after`, `tag` and `source` mean what they mean on the feed and are refused in
  the same ways: an `order` that is neither value is `422 bad-order` carrying the ones that are.
  `source` on both *(added 2026-10-21)*: a reader triages one relay's backlog on the queue, and
  the archive takes what the queue takes, the two being read on the same terms.
- **`by`, `state` and `destination` are the feed's alone** *(added 2026-10-20)*, and either route
  refuses one with `422 unsupported-parameter` naming it. Ignoring it, as an unknown parameter is
  ignored, would answer a filtered question with an unfiltered page.
- The response is a slice of items with a `next` URL, on the same terms as the feed's: ready to
  fetch, and absent on the last page.

**The queue's position is a capture time** (amended 2026-08-24), spelled `<at>,<id>` exactly as the
feed's is and meaning the same thing. The queue, the feed and the archive are now one ordering read
three ways, so a position taken from any of them continues any other from the same place. That holds
for the feed read by capture time; one taken from a feed read by `processed` names a processed-at
time, and is read here as a capture instant. It says less than it looks: an item is in exactly one of the queue
and the archive, so a position carried across still lands where it belongs in the order and answers
about a different set. A client pages by following `next`, which is issued by the surface it came
from.

This replaces the content-time key, which existed so that a revised item resurfaced where it would
be met. A revision is an ordinary capture now and arrives at the newest end by its own time, so the
second key is no longer buying anything ([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)).

- An item leaves the queue when it is archived, when it is routed — including being marked
  processed by hand — or when something is revised from it. `GET /v1/archived` makes none of those
  exclusions: every archived item is there, revised or routed alike
  ([core.md](core.md#archive-and-purge)).
- **The queue reorders under a reader, and no event costs it a row.** Nothing moves an item within
  the queue any more, the key being capture time, so the events are arrivals and removals. An
  arrival lands ahead of a reader walking oldest-first; a removal hides an item that reader was
  never meant to see.
- **An item returned to the queue is seen on the next read rather than this one.** Unarchiving
  puts an item back at the position it left with, which may be behind a reader who has already
  paged past it; that reader's remaining pages will not carry it, and a fresh read will
  ([core.md](core.md#the-queue)).

### Counts

`GET /v1/counts` — how much the pool holds, counted rather than paged.

```json
{ "queue": 14, "captured": 3 }
```

- **`since` adds `captured`** *(2026-11-19)*: every item captured at or after that instant, by
  capture time, wherever it has gone since. A revision is not a capture and is not counted
  *(2026-11-24; it was, so editing three routed items read as three captures)*. A shell asks from its own midnight to say what was
  captured today; the day is the device's, so the pool is told the instant rather than a date.
  Anything that is not an instant is refused with `422 bad-since`.

- **`queue` is every item `GET /v1/queue` would answer**, counted by the same rule, so the count and
  the pages cannot disagree about what is unprocessed.
- **A route of its own, not a field on a page** *(decided 2026-09-30)*. A shell says it on every
  surface, including ones that never read the queue, and a count on each page would be a second
  query on every page for the one reader that wants it.
- **It takes no `tag`.** What a filtered surface holds is the surface's to say; this answers the
  pool as a whole.
- **Only what a client reads is here.** A field is added when something draws it — a count of
  deliveries still pending is the likely next one — rather than guessed at.

### Storage

`GET /v1/storage` — what notemap has taken on this machine, and how much room is left where it took
it *(added 2026-10-12, [ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md))*.

```json
{
  "pool": {
    "path": "/var/lib/notemap/state/notemap.db",
    "bytes": 4296704,
    "unused": 65536,
    "free": 52123456789
  },
  "assets": {
    "path": "/var/lib/notemap/assets",
    "count": 142,
    "bytes": 88214016,
    "free": 52123456789
  },
  "mirror": { "path": "/var/lib/notemap/pool-mirror", "free": 52123456789 },
  "auth": { "path": "/var/lib/notemap/state/auth.db", "bytes": 32768 },
  "deployment": "docker",
  "measured": {
    "at": "2026-10-12T09:14:02.000Z",
    "blobs": { "count": 140, "bytes": 87500000 },
    "reclaimable": { "count": 2, "bytes": 714016 },
    "withinGrace": { "count": 1, "bytes": 1024 },
    "mirror": { "records": 1204, "files": 2408, "bytes": 3512000 }
  }
}
```

- **Everything outside `measured` is read on the spot and walks nothing.** The pool's bytes are a
  pragma, the asset count and their summed bytes are one query, the auth database is one `stat`, and
  `free` is one `statfs` per root. A route that walked would be a route no surface could afford to
  ask on sight, and a later caller that wants free space alone would be buying a walk it has no use
  for.
- **`measured` is a remembered measurement, not a fact.** It is what the last
  `POST /v1/storage/measure` found, with the instant it found it at, and it is **absent on a daemon
  that has never measured** — never zeroes, which would be a claim. The daemon holds it in memory, so
  a restart forgets it. Nothing ages it out: a figure from an hour ago is a figure from an hour ago,
  which is what `at` is for.
- **One row per root** *(decided 2026-10-12)*. `pool`, `assets` and `mirror` each carry where they
  are and the space free where they live. They default to siblings under one volume but config can
  put the mirror on a mount of its own, and a `statfs` answers no filesystem id to deduplicate on —
  so the figure is answered per root and repeats where they share a disk, which reads as *same
  disk*. `free` is what is available to the user the daemon runs as, and is **absent** where the
  path does not exist yet and has no existing parent to answer for it.
- **`mirror` is absent where no mirror is configured**, as everything else about the mirror already
  is. `auth` carries no `free` — it is not one of the three roots, and in every layout the image
  ships it sits beside the pool — and is itself absent where the daemon holds no database of its
  own, or has not written one yet.
- **`unused` is bytes the database holds and is not using** — SQLite's free pages, which explain why
  a pool that lost items did not shrink. Answered and **drawn by nothing**: no operation returns
  them to the disk, so a surface stating them beside a figure a person can act on would read as a
  second thing to reclaim ([shell.md](shell.md#settings)). It is here for whoever is diagnosing
  rather than for whoever is reading a screen.
- **`count` and `bytes` under `assets` are the registry's**, summed over every asset the pool holds,
  so two assets naming one blob are counted twice. **`saved` is what holding them once saved** — the
  registry's own figure, its summed bytes less the bytes of the blobs it names counted once. It is
  not `assets.bytes` less `measured.blobs.bytes`: the walk also counts the outputs routing records
  name and the blobs nothing names, so that difference understates the saving by whatever else is on
  the disk. The two totals are answered rather than reconciled, and neither explains the other.
- **`deployment` is a claim this daemon makes about itself, never an inference.** `name` is what the
  image declares, or `"container"` where only the marker a container somebody else built leaves
  behind says so. The whole object is **absent where nothing says**, because absence proves nothing.
- **`deployment.contained` is the only part of it a daemon can check**, and is what says the paths
  above are the container's and not the operator's. A declared `name` is free text and is evidence
  of nothing, so an operator labelling a bare-metal daemon gets the label with `contained: false`
  rather than a claim about where its paths are. The host path behind a volume is not discoverable
  from inside a container, so it is never guessed at.
- It takes no parameters and is not paginated. It has no refusals.

`POST /v1/storage/measure` — walks the blob store and the mirror, and answers the whole document
above with `measured` filled in. It takes no body.

- **A measurement already in flight is joined rather than started again.** Two callers asking at
  once wait on one walk and get one answer, which is what keeps a section that asks as it opens from
  starting a second walk on every visit.
- **It deletes nothing.** It is a read that happens to be expensive, and the blobs it counts as
  reclaimable are still there when it answers.
- **It is a `POST` because it costs something**, not because it changes state. A `GET` that walked
  thousands of files would be cached, prefetched and retried by things that assume a `GET` is cheap.

`POST /v1/reclaim` — takes every blob nothing names that is past the sweep's grace window, and
answers what it took. It takes no body.

```json
{ "blobs": 2, "bytes": 714016 }
```

- **It is the same reclaim the daemon runs on its own**, on its own interval and once at startup
  ([core.md](core.md#archive-and-purge)) — no more than what the daemon already does to itself every
  day, fired at a moment a person chose rather than waited for. So it is **token-allowed**, like the
  rest of `/v1`, rather than held back for a session: a session is what guards the door to
  credentials and accounts, and this is not that.
- **It takes exactly the blobs `measured.reclaimable` named**, because the figure and the operation
  read one rule over one grace window
  ([ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md)). A blob
  still within the window is in `withinGrace` and survives.
- **The next `GET` answers the same remembered measurement**, which is now stale: the figures it
  carries describe the moment before the reclaim. A caller that fired one measures again.
- **It is not under `/v1/storage`**, which is a read. The reclaim is the pool's own operation
  ([CONTEXT.md](../../CONTEXT.md)), and the only thing storage has to do with it is that it is where
  a person finds out it is worth firing.
- It has no refusals. A reclaim with nothing to take answers zeroes.

### Archiving

`POST /v1/items/{id}/archive` — hides an item from the queue. The body is optional and carries
one field:

```json
{ "reason": "noise" }
```

`POST /v1/items/{id}/unarchive` — returns it to the queue, at its unchanged position. It takes no
body.

Both answer `200 OK` with the `Item` as it now stands.

- **Archiving an item that is already archived is refused** — `409 already-archived`, carrying the
  instant it was archived at. It is not a no-op: archiving carries a reason and a time, so a second
  archive either overwrites what the first recorded or discards what the second was given, and
  neither is what the caller asked for. Unarchiving an item that is not archived is refused the
  same way, `409 not-archived`.
- This is the opposite call to a capture replay's, deliberately. A replay is a client resending
  something it may not know arrived; an archive is a fresh decision about a state the caller can
  already read.
- An id no item has is `404 no-such-item`.
- **A body is still JSON, and no body is a body of `{}`.** A client with nothing to say sends no
  body and the route reads `{}` — but it still declares `application/json`, like every other write
  ([Transport](#transport)). Anything else, absence included, is `415 unsupported-media-type`. A
  key neither route knows is `400 malformed-envelope`, on the same strictness the capture envelope
  has.

### Classifying an item

`POST /v1/items/{id}/tag` and `POST /v1/items/{id}/untag` — the whole of classification. Both take
the same body:

```json
{ "tag": "project/fiction-a" }
```

Both answer `200 OK` with the `Item` as it now stands.

- **The tag is in the body, not in the path.** Namespacing is convention rather than structure
  ([core.md](core.md#classification)), so `project/fiction-a` is one tag with a slash in it — and a
  path segment cannot carry one without a percent-encoding that every layer between the client and
  the route has to agree not to decode. A body has no such problem, and untagging is a `POST` rather
  than a `DELETE` for the same reason: there is no resource path to delete.
- **Neither half is refused for asking what the item already says.** Adding a tag it carries answers
  the item unchanged, keeping the attribution and time it has; removing one it does not carry
  answers it unchanged too. This is the opposite call to archiving's, and
  [core.md](core.md#classification) gives the argument: a tag's name is the whole of the request,
  where an archive carries a reason a second decision would discard.
- **The wire carries no agent**, though core takes one for either half. With no authentication
  there is nobody for a client to claim to be, so a tag added or removed through `/v1` is an
  anonymous person — the treatment archiving and routing already get
  ([core.md](core.md#the-action-log)). The attribution that is not a person's is written by
  *accepting a suggestion*, which is core's own call rather than something a route is told.
- An id no item has is `404 no-such-item`. **A processed item is classified like any other**
  (amended 2026-08-24): classification is not content, so nothing that seals a capture reaches it,
  and `409 item-superseded` is gone from this route with the word it was named for.
- The body is required and strict: no `tag` is `400 malformed-envelope`, and so is a key the route
  does not know. `/tag` alone also takes `arguments`, below. The route does not police the tag itself: core trims it, and one that trims to
  nothing is `422 tag-invalid` carrying what was sent.
- **A tag may apply a routing template** (added 2026-09-07). A tag under `route/` that some template
  declared as its trigger tag applies that template: the answer is still the `Item`, and the item
  now holds a **pending** routing record it did not before. The delivery is not attempted here —
  it is enqueued a configured window later — so the call returns as fast as any other tag, and a
  client that wants to know what happened reads the item's records or the action log. This is the
  route a client's outbox drains a tag onto, which is what makes an offline tag fire when it
  arrives rather than needing anything to look for one afterwards.
- **A trigger tag whose template cannot route is `422 trigger-refused`**, carrying the `template`
  and a `detail` saying why, and **nothing is written — the tag included**. The template is stale:
  its destination was deleted or retired, its capability is no longer declared, or its expanded
  arguments no longer fit. Landing the tag would spend it, because tagging is idempotent and the
  same tag applied after the repair would be absorbed
  ([core.md](core.md#classification)). A destination that could not be *reached* is not this case
  and does not refuse: the reservation is made and the delivery waits.
- **A trigger tag carries values for what its template asks** *(added 2026-10-19,
  [ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*, as
  `arguments` beside the tag: `{ "tag": "route/todo", "arguments": { "heading": "Next" } }`. The
  tag itself is unchanged. Without them the template's defaults apply, and an asked field with
  neither is `422 trigger-refused` whose `detail` names it, as is a value for a field the template
  fixes. They are ignored where the tag fires nothing, absorbed or ordinary — and so none of these
  refusals is made where the template has already filed the item: that tag classifies, and nothing
  a firing would need is checked ([core.md](core.md#classification)).
- **`/untag` raises none of that, and one thing tagging cannot.** Removing a tag fires nothing and
  unroutes nothing, so `trigger-refused` is absent from its refusals rather than listed and
  unreachable. But a **trigger tag that filed this item is refused while what it filed still
  stands**: `409 trigger-tag-held`, naming the `template` and the `record`. The tag is one keystroke
  away from every ordinary tag in the same chooser, and taking it off and putting it back would file
  a **second copy** rather than undo the first, tagging being idempotent only about the tag.
  Cancelling the record is the way back, and it gives the tag with it
  ([core.md](core.md#classification)). A tag whose record was cancelled or abandoned is live again,
  because there is then nothing it filed that stands.

### Lists a person picks from

`GET /v1/tags`, `GET /v1/templates`, `GET /v1/destinations` and
`GET /v1/destinations/{id}/remembered` answer in one order, which the pool decides
([ADR 78](../adr/0078-the-pool-orders-what-a-person-picks-from-by-frecency.md)).

| Parameter | Default    | Meaning                                     |
| --------- | ---------- | ------------------------------------------- |
| `by`      | `frecency` | `frecency` or `name`: what the list is read by |

- **`frecency` sums every use, each weighing half as much per fourteen days since it was made**,
  and breaks a tie by name. So something in use this week sorts above something worn out last
  year, and among things never used, names decide.
- **What a use is, per list.** For a tag, its being applied to an item, by anyone, at the moment
  it was applied. A revision carries its item's tags over, which is not applying them again, so a
  carried tag counts once. For a template, a routing record made from it, whether its tag fired it or a
  person took it by hand. For a destination, a routing record naming it. For a remembered place, a
  routing record that used the value. A record counts if it is delivered, or pending and not
  abandoned, and not withdrawn.
- **`name` ignores case and accents**, and reads a final sigma as a medial one, as a search does.
  It breaks a tie by the exact name and then the id. So `eagle`, `Éclair` and `zeal` come in that
  order.
- **The order is the answer and the score is not.** A score is relative to the moment it was
  read, and means nothing once a client has kept it. A client wanting another order sorts what it
  holds.
- `by` is the feed's word: there `order` is the direction and `by` the key. Neither list here has
  a direction worth reversing, so neither takes `order`. Anything but the two keys is
  `422 bad-by` carrying what was sent and `allowed`.
- **The order moves with time**, so two reads a week apart may disagree with nothing written in
  between.

### The tags in use

`GET /v1/tags` — every tag the pool carries, so a client can complete one instead of asking a
person to remember it.

```json
{ "values": [ { "name": "kind/quote", "items": 12, "unprocessed": 3 } ] }
```

- **By frecency unless read by name** (amended 2026-12-05; it was most used first), on the terms
  of [lists a person picks from](#lists-a-person-picks-from).
- **Not paginated, and not narrowed by a prefix.** There is no `prefix` parameter: the set is small, a client
  holds the whole of it, and filtering it as somebody types is then instant and works once the pool
  goes out of reach. A `prefix` would be the opposite trade — a request per keystroke, and nothing
  to complete from offline.
- **Nothing holds the set small**, and the route does not pretend otherwise: a pool with tens of
  thousands of distinct tags answers all of them on every read. Adding `prefix` later narrows this
  shape rather than replacing it, and a client that holds the whole set is the one that would then
  need changing — which is the trade being taken while a pool is one person's.
- **The tag and its two counts are the whole of a row** (amended 2026-09-28; it had one). When it
  was last added is in the pool and is not answered: nothing reads it, and a wire field no client
  consumes is one the next reader has to work out the meaning of. `unprocessed` earns its place the
  way `items` did — the queue says how many of its items carry a tag, the feed how many of the
  pool's do, and one reading answers both rather than a second route per surface.
- **`unprocessed` counts the items among `items` that the queue holds**, so an archived, a routed
  and a revised one are in `items` and not in it. It may be `0`: a tag only processed items carry
  is still in use.
- **It takes no `tag` filter.** A person may filter a surface by any set of tags, including one no
  item carries all of, and an empty surface then says so; what they choose from is the whole set.
- `items` counts every item carrying the tag (amended 2026-08-24), archived and revised alike.
  Tags carry over to a revision, trigger tags apart, so a tag is counted for the item it came from
  and again for the revision, which is two items both carrying it. The exclusion this replaces was for a revision
  chain counting one note once per link, and there is no chain any more.
- This route offers; it never limits. A tag no item carries is simply absent, and
  `POST /v1/items/{id}/tag` takes any tag that trims to something whether it is here or not.

### The sources in use

`GET /v1/sources` — every source an item in the pool came in through, with how much of it and
when it last captured. It is how a **relay** left running is seen to still be running.

```json
{ "values": [ { "id": "memos", "items": 12, "unprocessed": 5,
                "lastCapturedAt": "2026-09-07T11:59:00.000Z" } ] }
```

- **`unprocessed` counts the ones the queue holds**, as `GET /v1/tags` does for a tag, so the
  queue's filter counts a source by its own rows rather than by the whole pool's.

- **Most recently captured first.** Not paginated and not narrowed, on `GET /v1/tags`' own terms:
  the set is small and a client holds the whole of it.
- **Derived from the items, never from a list anyone keeps.** A source is "discovered rather than
  created" ([core.md](core.md#intake-and-sync)), so there is no such thing as a declared source
  that captured nothing, and a source whose every item has gone is not answered. Declaring one in
  the daemon's config attaches policy; it does not put a row here.
- **`lastCapturedAt` is a capture time, never an arrival time**, so a relay posting a backlog does
  not put itself at the top for as long as the backlog reaches back.
- **The last capture earns its place where `GET /v1/tags`' last-added does not.** That one is
  omitted because nothing reads it; this one is the whole reason the route exists — a settings
  screen draws how long ago each source last captured, which is how a dead relay is noticed.

### Editing an item

`POST /v1/items/{id}/edit` — a change to what the capture says. The body is a capture envelope
(amended 2026-08-24): the source making the edit, that source's own id for it, and the payload.

```json
{ "source": "shell/web", "sourceItemId": "01K3...-edit-1",
  "payload": { "type": "text", "content": { "text": "a second thought" },
               "metadata": {}, "assets": [] } }
```

`200 OK` with the outcome, which says which of the two shapes the edit took:

```json
{ "kind": "amended", "item": { … } }
```

```json
{ "kind": "revised", "revision": { … }, "revisionOf": "0198f0c2-..." }
```

- **The client does not say which it wants, and the pool decides** — an in-place **amendment**
  while the item is unprocessed, an appended **revision** once it is routed, archived or revised
  ([core.md](core.md#editing),
  [ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)). A routed item whose only
  records are reservations nothing has tried yet, such as a trigger tag's inside its window, is
  still amended *(amended 2026-09-30,
  [ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md))*. A client
  cannot always tell which it will get from the item it holds: another client may have routed it
  since its last read, and whether a reservation has been tried is the delivery's state rather
  than the item's. So the request carries no intent to honour, and the outcome is read off the answer — which is what
  [client.md](client.md#editing-and-the-hand-over-seal) already told a client to do, and which
  keeps an edit made against a stale view a quiet revision rather than a refusal a person has to
  clear.
- **A revision is an ordinary capture with a new id**, carrying its own capture time of now and its
  own source identity from the envelope, plus the tags of the item it came from with their
  attribution, trigger tags apart, and no archive state or routing records. It sits in the feed at its own time rather
  than beside what it names ([core.md](core.md#editing)).
- **The envelope is what makes a retried edit safe.** A revision is matched for replay on
  `(source, sourceItemId)` exactly as a capture is, so an edit resent after a lost response answers
  with the revision it already made instead of appending a second one. An amendment needs no match,
  writing the same payload twice being the same as writing it once.
- **An identity another item already claims is `409 source-item-changed`** (added 2026-08-24),
  carrying that item's id, exactly as a capture under a taken identity is refused. The match is
  capture's whole match, payload included, so an envelope naming an identity that belongs to
  anything other than a revision of this item *saying these same words* is a caller's mistake
  rather than a resend.
- **Only the head of a line is revised** *(amended 2026-10-20, [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md))*. An edit that
  would revise an item revised or continued since is `409 not-head`, carrying the head's id in
  `head`, which is where the edit belongs. An item is therefore revised at most once.
- `200` rather than `201`, although a revision creates an item. The outcome carries the whole item,
  and a client that wants its URL has its id; a `Location` on the amended half would name the item
  the request already named.
- **Editing an item something was revised from is `409 not-head`** (amended 2026-10-20). It
  appended another revision from 2026-08-24, which replaced `409 item-superseded`, and that let
  a line fork.
- **An edit is refused what a capture's payload is refused for**, less one: a `content` that fails
  its type's schema is `422 payload-invalid`, and a reference to an asset the pool does not hold
  is `422 unknown-asset`. There is no `unknown-payload-type`, because a `type` that is not the item's
  own is `422 payload-type-changed` first, carrying the type it was captured as.
- An id no item has is `404 no-such-item`.
- The body is required: a bare `POST` is `400 malformed-envelope` rather than an empty payload.

### Marking an item processed

`POST /v1/items/{id}/mark-processed` — the user carried the content onward themselves. The body is
optional:

```json
{ "note": "pasted into the fiction-a vault" }
```

`200 OK` with the routing record that was appended:

```json
{
  "id": "0198f0c2-...",
  "item": "0198f0c2-...",
  "target": { "kind": "user", "note": "pasted into the fiction-a vault" },
  "state": "delivered",
  "at": "2026-08-08T09:00:00.123Z"
}
```

- **This is routing, whose destination is the user** ([core.md](core.md#the-queue)). The item
  leaves the queue, stays in the feed, and stays unarchived.
- **`200` rather than `201`, although a record was created.** A routing record has no URL of its
  own — an item's records are read as one list — so there is no `Location` to name, and a `201`
  whose `Location` is absent says less than the record in the body already does.
- Marking an item processed twice appends two records and is not refused. Nothing about the first
  says the second did not happen, which is the difference between this and archiving.
- An archived item may still be marked processed: archiving hides, and ends nothing.
- An id no item has is `404 no-such-item`.

### Destinations

`GET /v1/destinations` — the destinations the pool holds. A read of pool state
([ADR 20](../adr/0020-destinations-are-pool-state.md)): it answers at once and probes nothing. By
frecency unless read by name, on the terms of [lists a person picks from](#lists-a-person-picks-from)
(amended 2026-12-05; it was creation order).

```json
{
  "values": [
    {
      "id": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
      "name": "Vault",
      "kind": "filesystem",
      "settings": { "root": "~/notes" },
      "retired": false
    }
  ]
}
```

`GET /v1/destinations/{id}/description` — what that one can be asked to do, asked now.

```json
{
  "kind": "described",
  "capabilities": [
    {
      "name": "create",
      "accepts": ["text", "image"],
      "argumentsSchema": {
        "type": "object",
        "required": ["directory"],
        "properties": {
          "directory": { "type": "string" },
          "filename": { "type": "string" }
        }
      }
    }
  ]
}
```

- **The two reads are split because they are different animals.** What a destination *is* comes
  from the pool; what it can *do* is I/O against the outside world that may hang or fail. Fusing
  them made listing destinations probe every one of them, so a settings screen — or a routing
  picker — stalled on an unmounted drive. The list fills instantly and only the chosen destination
  is asked.
- **The capabilities are the destination's, not core's** ([core.md](core.md#routing)). This route
  reports what the adapter for that kind declared and holds no list of its own, so a new kind of
  destination adds a capability here without changing `/v1`.
- `argumentsSchema` is JSON Schema, and is the whole of what a client needs to build the
  `arguments` a delivery must supply. Arguments that do not satisfy it are refused before
  anything is attempted.
- **A destination is asked what it can do, and may have to go and look**
  ([core.md](core.md#routing)). One that could not answer is `undescribable` with the reason; one
  whose kind no adapter is registered for, or whose settings no longer satisfy that kind's schema,
  is `unusable` with the reason. Neither is dropped: missing, unreachable and unusable are three
  different answers to a person looking for a destination. A client renders the last two as present
  and unavailable, and cannot build arguments until the destination describes itself again.
- Retired destinations are listed. A client shows them as not offered for routing rather than
  hiding them, because a record may still name one.
- Not paginated, and refused only for a `by` it does not know: there are as many destinations as
  a person made. An empty `values` means none exists, which is a fact rather than an error.
- **Which destinations exist is no longer stable for the life of a connection** (revised
  2026-08-17). It was, when wiring one meant a restart. A client re-reads rather than caching for
  the session, and what each can do is re-read per request as it always was.

`GET /v1/destinations/{id}/candidates` — what one field of one capability's arguments could hold,
asked now. `capability`, `field` and an opaque `scope` are query parameters, `scope` absent asking
at the top:

```
GET /v1/destinations/019a3f2c-.../candidates?capability=create&field=directory&scope=inbox
```

```json
{
  "kind": "answered",
  "entries": [
    { "label": "drafts", "value": "inbox/drafts", "scope": "inbox/drafts" }
  ],
  "truncated": false
}
```

- **An entry carries a `value`, a `scope`, or both.** `value` is what the field would take and is
  absent where this entry is only somewhere to look further; `scope` is what to ask again with and
  is absent where there is nothing past it. Browsing `append`'s `path` for a note lists a
  folder with a scope and no value — somewhere to descend, never something to append to — and a
  note with a value and no scope. A client draws all three the same way: opening an entry descends
  where it can and takes the value otherwise.

- **The same animal as `/description`**: a question the destination answers, slowly, and may
  refuse. It sits beside it rather than folded into it, on `describe()`'s own terms
  ([core.md](core.md#routing)).
- **The route checks the capability and the field itself, before the destination is asked
  anything** — the capability must be one `/description` already declared, and the field must be a
  property of that capability's `argumentsSchema` carrying `x-notemap-candidates`. An undeclared
  capability is `422 capability-undeclared`, the same code and shape routing an item refuses one
  with; a field that is not askable is `422 field-not-askable`. Neither reaches the destination.
- **A field whose answer depends on other arguments says so, and the request carries them as
  `given`** (added 2026-10-14,
  [ADR 62](../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md)). The
  field's schema names them in `x-notemap-candidates-given`, and each travels as a `deepObject`
  query parameter, `given[<name>]=<value>`, a string. A note's headings are asked given its path:

  ```
  GET /v1/destinations/019a3f2c-.../candidates?capability=append&field=heading&given[path]=docs/todo.md
  ```

  Checked with the capability and the field, before the destination is asked anything: an
  argument the field depends on that is absent or empty is `422 given-missing`, naming it in
  `missing`, and one it does not depend on is `422 given-undeclared`, naming it in `undeclared`.
  A field with no such annotation takes no `given` at all.
- **It is capped, not paginated.** `truncated` says the destination held more than it answered. A
  folder holding thousands of notes is a search problem rather than a paging one, and a cursor
  would put a position on an ordering notemap does not own and cannot promise is stable between two
  reads.
- **`200` carries everything else this can answer**, on `/description`'s own terms: `answered` with
  the entries; `unreachable` where the destination was asked and could not say; `unusable` where
  nothing speaks its kind or its settings no longer satisfy it; `not-offered` where the kind does
  not do this at all, whether the adapter said so or was never asked to implement it. None of the
  three is an error status — a destination that is merely asleep is not a broken request.
- An id no destination has is `404 unknown-destination`.

`GET /v1/destinations/{id}/named` — what one value that field holds is called, asked now.
`capability`, `field` and `value` are query parameters:

```
GET /v1/destinations/019a3f2c-.../named?capability=create&field=channel&value=12345
```

```json
{
  "kind": "answered",
  "entry": { "label": "Reading", "value": "reading", "durable": "12345" }
}
```

- **The other direction of `/candidates`, and its own route rather than a parameter on it.** That
  one asks what a field could hold and answers a capped page; this asks what one thing it holds is
  called and answers one entry. Fusing them would put two answers in one response shape and two
  jobs in one adapter method, and would make every caller that wants only a name pay for a page it
  discards — the settings template list and a routing record both want exactly that.
- **`value` is whichever form the field ended up holding.** A decision made once keeps an entry's
  `value`, a routing template keeps its `durable`
  ([ADR 42](../adr/0042-a-candidate-carries-both-its-readable-name-and-its-lasting-one.md)), and a
  destination that answers for one answers for both. An empty `value` names nothing and reaches no
  destination.
- **`answered` with no `entry` is an answer, not a failure.** The destination has nothing by that
  name, which is what a place typed by hand looks like — and a browse answers one page, so a
  channel outside it is not evidence of anything. Whatever holds the value keeps it as written.
- **`not-offered` is the right answer for a kind whose values are their own names.** A vault's
  places are paths and a path says what it is; a second name drawn over one would hide what is
  about to be written.
- **The same two checks `/candidates` makes**, before the destination is asked anything: the
  capability must be one `/description` declared, and the field must carry
  `x-notemap-candidates`. `422 capability-undeclared` and `422 field-not-askable`, and an id no
  destination has is `404 unknown-destination`.

`GET /v1/destinations/{id}/probe` — whether that one is really there, asked now.

```json
{ "kind": "ready" }
```

```json
{ "kind": "rejected", "detail": "no webdav account named home is configured" }
```

- **The third read that reaches the outside world**, beside `/description` and `/candidates`, and
  the only one that answers what a person means by "does this work"
  ([ADR 30](../adr/0030-a-destination-can-be-asked-whether-it-is-really-there.md)). `/description`
  answers from a destination's declared shape and never leaves the process, so an unmounted drive
  and an account nobody declared both describe themselves without complaint.
- **`200` carries every answer**, as `/candidates` does: `ready` where it was reached, its
  credentials accepted and its root found; `rejected` where it answered and said no; `unreachable`
  where it could not be reached or could not decide; `unusable` where nothing speaks its kind or its
  settings no longer satisfy it; `not-offered` where the kind does not do this at all. A destination
  that is asleep is not a broken request.
- **`rejected` and `unreachable` are `DeliveryOutcome`'s own words**, for the same distinction one
  call earlier: something a person must fix, against something that will come back and is already
  being retried. Every answer but `ready` carries a `detail`.
- **`ready` does not promise a write will land.** The probe reads. Where a kind can learn about
  writing without writing it does — a filesystem destination asks the kernel, and both kinds refuse
  a root that is a file rather than a folder — and beyond that it is inferred from having reached
  the place.
- **A root that cannot be resolved is sorted the way a delivery sorts one.** A filesystem
  destination answers `unreachable` for the errors a later attempt could find different — no
  permission, a read-only or full disk, a failing device — and `rejected` for everything else,
  a path component that is a file included. The two calls must not disagree about which is which.
- An id no destination has is `404 unknown-destination`.

`POST /v1/destinations` — create one, from a name, a kind and that kind's settings. The id is
minted and answered; a name is a label and need not be unique.

`PATCH /v1/destinations/{id}` — change the name, the settings, or both, in one operation: two
would leave an edit half-applied. The kind is fixed: changing it would make one destination two,
and a record cannot tell which it meant. A half that arrives unchanged is not a change, and
appends nothing.

`POST /v1/destinations/{id}/retire` and `/unretire` — stop offering it for new routing, or offer it
again. Neither touches a delivery already decided.

`DELETE /v1/destinations/{id}` — allowed only where no routing record has ever named it, and
`409 destination-in-use` where one has, which names retirement as what to do instead.

`GET /v1/destination-kinds` — every kind the daemon has an adapter for, each with a
`settingsSchema` a client builds its form from. The same arrangement as `argumentsSchema`, one
level up: the daemon publishes what a kind needs and holds no opinion about how it is asked for.

- Settings are validated against the kind's schema on create and on edit, and a failure is
  `422` carrying the schema issues — the same shape bad arguments get.
- **Writes are online-only, and the client makes that visible** ([client.md](client.md)). They are
  not in the outbox: whether a root exists, and whether settings satisfy the kind registry the
  daemon is actually running, are questions only the daemon can answer.
- Routing to a retired or unusable destination is refused, with which of the two it was.

### Accounts

The accounts the daemon reaches other systems with
([ADR 49](../adr/0049-an-account-may-be-held-by-the-daemon.md)). **Every route here requires a
session**, and a bearer token is refused `403 session-required`: whoever can write an account can
point the daemon at any address, with a password attached. **No route answers a secret**, for any
caller and in any shape.

`GET /v1/account-kinds` — each kind that holds an account, with an `accountSchema` of the fields
beside its secret. It is the account form's counterpart to `GET /v1/destination-kinds`.

`GET /v1/accounts` — every account, config and stored. Each carries `kind`, `name`, `fields`,
`from` (`config` or `stored`), `secretSet`, `shadowed`, and `changedAt` for a stored one.
`secretSet` is always true for a stored account. For a config one it says whether its file or
variable can be read now. A config account a stored one of the same kind and name replaces is still
listed, with `shadowed: true`.

`PUT /v1/accounts/{kind}/{name}` — create or replace a stored account from `fields` and an
optional `secret`. It is used whole from the next delivery on, and replaces a config account of the
same kind and name. Leaving `secret` out keeps the one already held.

- `fields` are checked against the kind's `accountSchema`, and a key ending in `File` or `Env` is
  refused whatever the schema allows. Both are `422 invalid-account`, with `issues`.
- No secret given and none held is `422 account-secret-missing`. A config account's secret is never
  copied across.
- A kind that holds no account is `404 unknown-account-kind`.

`DELETE /v1/accounts/{kind}/{name}` — forget a stored account. Where a config account of the same
kind and name exists, it is used again and answered as `revealed`. Where none does, removal is
`409 account-in-use`, with the count, while a destination that is not retired names the account.
A config account is not stored, so removing one is `404 no-such-account`.

### Routing templates

`GET /v1/templates` — the templates the pool holds. A read of pool state on `/v1/destinations`'
terms: it answers at once and asks no destination anything. By frecency unless read by name, on
the terms of [lists a person picks from](#lists-a-person-picks-from) (amended 2026-12-05; it was
oldest first).

```json
{
  "values": [
    {
      "id": "019a41b8-0e6e-7c31-9f3a-6b1f2d5c4a91",
      "name": "Research links",
      "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
      "capability": "create-or-append",
      "arguments": { "path": "research/{{captured_at}}.md" },
      "folder": "establish",
      "triggerTag": "route/research",
      "establishedAt": "2026-09-06T08:12:00.000Z",
      "fired": { "records": 14, "lastAt": "2026-09-07T07:40:11.000Z" }
    }
  ]
}
```

- **The arguments come back as they were written**, patterns and all. What a pattern expands to
  depends on the item, so there is no item to expand against here — `/route/resolve` is the route
  that answers that, and a client that expanded them itself would be a second expander drifting
  from core's ([ADR 35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
- **`fired` is derived, not stored** — how many records name this template and when the last one
  did — on the terms `routing` on an `Item` is already derived. It rides on the row because a
  settings page draws a list and cannot ask per row.
- **Not paginated**: there are as many templates as a person made.
- **`asked` names the fields left to be supplied each time** *(added 2026-10-19)*, by field, each
  with an optional `label`: `"asked": { "heading": { "label": "list" } }`. Absent where it asks for
  nothing. A field's default is what `arguments` holds for it.

`POST /v1/templates` — save a decision. `201 Created` with the template and a `Location` naming it.

```json
{
  "name": "Research links",
  "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
  "capability": "create-or-append",
  "arguments": { "path": "research/{{captured_at}}.md" },
  "folder": "establish",
  "triggerTag": "route/research"
}
```

- **A pattern nobody named is refused here, not next week.** `422 unknown-pattern-field` carries
  the field, and `422 unknown-pattern-format` the format; both are checked when the template is
  written, while the person is still looking at it. What saves expands for every item there will
  ever be, so the write is the only place this can be refused.
- **`folder` defaults to `create`**, which is what every routing decision did before this existed.
- **A trigger tag must sit under `route/`** — `422 trigger-tag-unreserved` otherwise — **and may be
  claimed by one template only**: a second claim is `409 trigger-tag-taken`, naming the template
  that holds it, because it is a conflict with something the pool already holds. One that trims to
  nothing is `422 trigger-tag-invalid`.
- A destination the pool does not hold is `422 unknown-destination`: the id is a fact inside a
  request about a template, not what the request is about.
- **`asked` may not name the folder mode**, which is core's to write, nor a blank field:
  `422 asked-invalid`, naming the `field`. Whether the capability declares an asked field as a
  string is the report's to say, since saving asks the destination nothing.

`PATCH /v1/templates/{id}` — every field a person supplied, in one operation. `200 OK` with the
template as it now stands.

- **`asked: {}` stops asking**, and absent leaves what it asks as it stands.
- **`triggerTag: null` takes the tag off**, which an absent key cannot say. Absent leaves it as it
  stands, which is what every other field's absence means.
- **Editing the arguments clears the establishment**, since a changed place is a different place
  and has not been established. Renaming moves nothing and keeps it
  ([ADR 36](../adr/0036-a-folder-is-created-required-or-established-once.md)).
- The refusals are `POST`'s, plus `404 unknown-template`.

`DELETE /v1/templates/{id}` — `204 No Content`.

- **Deleted rather than retired**, which is the split from a destination. A destination is retired
  because a routing record names it forever; a template names nothing that outlives it, and a
  record made from one carries what it routed *as* and goes on resolving without it.
- Nothing is refused for a template that has fired: what it made are records, and they are intact.

`GET /v1/templates/{id}/report` — whether that template's destination can still support it, asked
now.

```json
{ "kind": "fits" }
```

- **Split from the list on `/v1/destinations/{id}/description`'s terms.** What a template *is*
  comes from the pool and answers instantly; whether it still *works* is I/O that may hang. Folding
  it in would make a settings page stall on the first template whose vault is asleep.
- `kind` is `fits`, `stranded`, `destination-retired`, `destination-unusable`,
  `capability-undeclared`, `arguments-invalid`, `folder-missing` or `unreachable`, and every one of
  them is a `200`. This is a report, not a refusal: none of them stops the template existing.
- **`unreachable` means *cannot say*, and is not an alarm.** A sleeping vault is an ordinary
  condition, and a surface that accents it is telling a person to fix something that is not broken.
- **`folder-missing` is asked only where the template promised the folder would be there** — a
  `require`, or an `establish` that has already established — **and only where the capability says
  which of its fields is a path**, which it does in its own arguments schema. It checks the
  **literal prefix** of that field, the part with no pattern in it, which is exactly the part that
  moves when somebody renames a folder. A destination with no paths at all answers `fits`: there is
  nothing above its places to be missing.
- **An asked field is not required by it, and must hold a string** *(added 2026-10-19)*: one the
  capability's schema does not declare as a string is `arguments-invalid`, with an issue whose
  `keyword` is `asked` at that field's `path`.
- `404 unknown-template` for an id no template has: here the id is what the request is about.

### Routing an item to a destination

`POST /v1/items/{id}/route` — the decision that this item belongs at that destination.

```json
{
  "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
  "capability": "create",
  "arguments": { "directory": "inbox", "filename": "a-thought.md" }
}
```

`200 OK` with the routing record the decision minted, and when its delivery comes due:

```json
{
  "id": "0198f0c2-...",
  "item": "0198f0c2-...",
  "target": {
    "kind": "destination",
    "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
    "capability": "create",
    "arguments": { "directory": "inbox", "filename": "a-thought.md" }
  },
  "state": "pending",
  "at": "2026-08-08T09:00:00.123Z",
  "until": "2026-08-08T09:00:05.123Z"
}
```

- **A `200` here names a delivery that has not happened** *(amended 2026-11-01, [ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md); the call
  attempted the delivery once, inline, and answered `delivered` where it landed)*. The decision is
  recorded, the item leaves the queue, and nothing is attempted until `until`, the end of the undo
  window: `POST /v1/routing/{record}/cancel` before then calls it off before the destination hears
  of it. Where it landed is the action log's `routed` entry carrying the pointer, read as a fired
  template's landing is; `pointer` on the record is absent until then.
- **A destination's refusal arrives after the window**, on the log as `delivery-failed` and
  `work-abandoned`, with the record removed and the item back in the queue. `422
  rejected-by-destination` and `422 delivery-outcome-unknown` are no longer answers of this route.
- **A destination that could not say what it accepts is `422 unreachable`**, carrying the reason.
  No arguments can be checked against capabilities nobody could read, so this refuses rather than
  reserving — a record minted here would carry arguments nobody validated. A destination that
  fails when the job runs leaves the record pending and the job retrying.
- `200` rather than `201`, on the same terms as marking an item processed: an item's routing
  records are read as one list, so there is no `Location` to name.
- Routing one item twice appends two records and is not refused. It is a decision, not a replay.
- An archived item may still be routed: archiving hides, and ends nothing.
- Only a destination that could not be asked what it accepts refuses; everything that happens at
  the destination happens after the `200`.
- A destination the daemon has not wired is `422 unknown-destination`; a capability that
  destination never declared is `422 capability-undeclared`; a payload type it does not accept is
  `422 payload-type-unsupported`, carrying the types it does; arguments that do not satisfy the
  capability's schema are `422 arguments-invalid`, carrying `issues` in the same shape
  `payload-invalid` uses. None of them touches the destination.
- An id no item has is `404 no-such-item`.

**A delivery may carry its own content** (added 2026-09-10,
[ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md)). The body takes an optional
`content` beside the arguments, and the destination is handed those words in place of the item's:

```json
{
  "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
  "capability": "create",
  "arguments": { "directory": "inbox", "filename": "a-thought.md" },
  "content": { "text": "a thought, tidied" }
}
```

- **The item is not changed.** Rewriting the capture is what `PUT /v1/items/{id}` does; this
  rewrites one delivery and nothing else, so the same item may be routed twice in two wordings and
  each record says which it sent. The record carries the words in its `target`, beside the
  arguments and remembered for the same reason: a delivery that has not landed is attempted again
  from the record alone.
- **Beside the arguments, never inside them.** Arguments are the capability's and the adapter reads
  them; `content` is the item's own payload content, checked against the item's payload type's
  `contentSchema` — the identical check a capture gets. Content that fails it is
  `422 content-invalid`, carrying `issues` in the shape `arguments-invalid` uses. Nothing is
  attempted and nothing is written.
- An item whose payload type this daemon has no descriptor for is `422 unknown-payload-type`. It is
  raised on this route only where `content` is supplied, since nothing else here reads that schema.
- **Absent means the item's own words**, which is what every request that does not carry one says
  and what every record written before this existed says. There is no flag; the presence is the
  fact.
- **The assets are the capture's either way.** `content` replaces the payload's content and nothing
  else, so a rewrite cannot drop a picture.
- **The destination still converts.** The words are the input to whatever the kind does with them —
  a list marker, front matter, a `#tag` foot — rather than a replacement for it.

**One route, two bodies** (added 2026-09-07). The same route accepts a **template** in place of the
three fields:

```json
{ "template": "019a41b8-0e6e-7c31-9f3a-6b1f2d5c4a91" }
```

A template body takes `content` too. A template says where an item goes and never what it says, so
the words are the request's rather than the template's, and a decision made from one may carry both.

**A template body takes `arguments` for what the template asks** *(added 2026-10-19,
[ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))*: a map of
strings by field, taken literally, a blank one falling back to the template's default.

```json
{ "template": "019a41b8-0e6e-7c31-9f3a-6b1f2d5c4a91", "arguments": { "heading": "Next" } }
```

The record still names the template. A field the template fixes is `422 argument-not-asked`, and
an asked field left with neither a value nor a default is `422 argument-missing`, each naming the
`field`; the merged set is then checked against the capability's schema as the destination
shape's arguments are. `/route/preview` takes them too, and refuses `argument-not-asked` as this
does, but not a value left out: it previews the decision as far as it was given, which is what a
composer draws before anything is filled in.

- **Because it is one decision either way.** A second route would be a second path to the same
  effect, with the same refusals and the same record, differing only in who wrote down the
  arguments. The record it answers is the same shape, carrying the **expanded** arguments and
  naming the template it came from — in `applied`, beside the template, whether the trigger tag
  applied it:

  ```json
  "applied": { "template": "019a41b8-0e6e-7c31-9f3a-6b1f2d5c4a91", "firedByTag": true }
  ```

  Absent where a person made the decision by hand. A decision a person made with the item in front
  of them and one a tag made are the same delivery and not the same act: only the second is what a
  shell draws a cancel for. **Both give the tag back where nothing landed** *(amended 2026-09-09)* —
  the composer applies a template's trigger tag too, so the tag is the record's own act either way.
- **Exactly one of the two shapes**, and a body carrying both is `400 malformed-envelope`: a
  request that says two things about where this item goes has not made a decision.
- A template the pool does not hold is `404 unknown-template` — the template is what this shape of
  the request is *about*. Everything else refuses as the destination shape refuses, because
  applying a template lands in the same path.
- **This shape waits the undo window too** *(amended 2026-11-01, [ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md); it kept the inline attempt,
  unlike a template fired by its tag)*. The trigger window is the fired template's, and longer.
- `/route/preview` takes both shapes too, on the same terms: previewing a template costs nothing
  extra, and a preview that could not take the body a route takes would be answering a different
  question.

### Asking what a template would route an item as

`GET /v1/items/{id}/route/resolve?template={id}` — the destination, the capability and the
**expanded** arguments, reserving nothing.

```json
{
  "destination": "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
  "capability": "create-or-append",
  "arguments": { "path": "research/2026-09-07.md" }
}
```

- **A different question from `/route/preview`**, which answers bytes. This answers *where*. Both
  are worth asking and neither implies the other: a filename is drawn before a person commits, and
  what the note will look like is a second thing they may or may not want to see.
- **A `GET`, unlike preview**, because the question carries no body — an item and a template are
  two ids — and because it reaches no destination and changes nothing.
- **It is the one expander.** Drawing the expanded place on the other side of the wire would mean a
  second implementation of the pattern table, and two implementations of a table drift
  ([ADR 35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
- `404` for an id no item has and for one no template has.

### Asking what would be written

`POST /v1/items/{id}/route/preview` — what this destination would write, before anything is
committed. It takes exactly the body `/route` takes.

```json
{ "kind": "previewed",
  "content": { "mediaType": "text/markdown", "text": "---\nid: '0198f0c2-...'\n---\n\na thought\n",
               "truncated": false },
  "note": "the two pictures were not carried" }
```

- **A `POST` that changes nothing**, which this document has no other example of and so says out
  loud rather than leaving to be inferred. No routing record, no delivery job, nothing in the
  action log, and nothing at the destination beyond whatever it had to read to answer. It is a
  `POST` because the question carries a body: the capability's arguments are an object of the
  destination's own shape, and a query string cannot carry one honestly.
- **The answer is indicative, never binding**
  ([ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)). The
  delivery converts again when it runs, so a destination whose converter is not deterministic will
  write something else. A client that presents this as a promise is misrepresenting it.
- **The content comes back inline and as text**, because a preview is stored nowhere and there is
  no second fetch to point at. A media type that is not text answers what it would be and nothing
  to read; a preview longer than this daemon inlines is cut short with `truncated` saying so.
- `kind` is `previewed`, `rejected`, `unreachable` or `not-offered`, and every one of them is a
  `200`. A delivery the destination would refuse, one that could not be reached, and a kind that
  does not offer previewing at all are answers rather than failures: none of them stops the
  decision being made, only the seeing of it.
- **It takes `content` too** (added 2026-09-10), on `/route`'s own terms: the destination is asked
  what it would write from the supplied words rather than the item's, so rewriting and previewing
  are one loop. Nothing extra was needed for it — the two share one preparation — and a preview of
  words that have since changed is worthless, so a client that keeps one clears it when they do.
- **Refused for the reasons `/route` is refused** — `422 unknown-destination`,
  `422 capability-undeclared`, `422 payload-type-unsupported`, `422 arguments-invalid`,
  `422 content-invalid`, `409 destination-retired`, `409 destination-unusable`, `404 no-such-item`
  — because a preview that answered where a route would refuse would be describing a decision
  nobody can make.
- Nothing is cached: a shell asks when a person asks, and the answer describes a moment.

### Reading what a delivery produced

`GET /v1/routing/{record}/output` — the bytes the destination said it wrote.

- The record itself says whether there is one and what it is; this is the fetch, kept separate
  because an output may be large and most are never read.
- **The same inert headers an asset's bytes carry** — the recorded media type served honestly,
  `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and
  `Content-Disposition` by the allowlist in [inline or attachment](#inline-or-attachment). This is
  content a destination produced, coming back from the daemon's own origin, and
  [security.md](security.md)'s reasoning about bytes on that origin applies to it unchanged.
- `ETag` is the blob and the response is immutable: a delivered record never changes what it
  produced. The filename is the record's id and an extension the media type implies, since an
  output has no name of its own.
- **A record that produced none is `404 no-output`**, which is ordinary rather than a fault: most
  records carry no output at all. An id no record has is `404 no-such-record`, and bytes gone from
  disk under a record that still names them is `404 blob-missing` — three codes, one status, on
  the terms asset reads already use.
- Beside the cancel, this is the second path naming a single routing record, and it takes the same
  `/v1/routing/{record}/` shape.

### Cancelling a pending delivery

`POST /v1/routing/{record}/cancel` — calling off a delivery that has not landed. It takes no body.

- `204 No Content`. The reservation is removed and the item returns to the queue at its unchanged
  content time, so there is nothing left to answer with.
- **This is the one path that names a single routing record.** Records are still read as an item's
  list; cancelling is the one operation about exactly one of them, and it needs a name for it.
- **There is no "retry by hand" and no route for one.** The record is gone and the item is back in
  the queue, so routing it again *is* the retry.
- A record that has already delivered is `409 not-pending` — there is nothing left to call off.
  **A record naming the user is the exception** *(added 2026-09-15)*: a mark made by hand is born
  delivered and delivered nothing anywhere, so cancelling it answers `204` and puts the item back
  as it does for a reservation ([core.md](core.md#routing)).
- A record a host currently holds a lease on is `409 delivery-in-flight`: that attempt may be
  halfway through, and its outcome is not the canceller's to decide. Trying again after the lease
  expires succeeds.
- An id no record has is `404 no-such-record`.

`POST /v1/routing/cancel` cancels many records at once, on exactly the terms above, and is how a
batch is called off. The body names them: `{ "records": ["…", "…"] }`, at most 500. It answers
`200` with each record on its own, `{ "record", "outcome": "cancelled", "item" }`, the item as it
now stands with any trigger tag given back, or
`{ "record", "outcome": "refused", "error": { "code", … } }` carrying what the single cancel would
have refused it with. More than 500 is `422 limit-too-large`.

### A batch of items

`POST /v1/batches` does one thing to many items: adds a tag, takes one off, archives or unarchives.
Added 2026-10-30 ([ADR 67](../adr/0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md)).

```json
{
  "batch": "0198f0c2-...",
  "items": ["0198f0c2-...", "0198f0c3-..."],
  "action": { "kind": "tag", "tag": "route/todo", "arguments": { "heading": "Next" } }
}
```

`action` is one of:

- `{ "kind": "tag", "tag", "arguments"? }`
- `{ "kind": "untag", "tag" }`
- `{ "kind": "archive", "reason"? }`
- `{ "kind": "unarchive" }`

**The daemon runs the batch, not the pool.**

- It does the action to each item on its own, in the order given, through the same operation the
  single route uses. Each item lands or is refused on its own, and the batch is never refused for
  what one item met.
- **A trigger tag applies its template to each item.** `arguments` are the template's asked
  arguments, the same for every item, so a batch can file every item into one note or under one
  heading. An argument that cannot be shared, such as a filename a `create` must not reuse, is
  refused by the destination for every item after the first.
- **`batch` is the client's id for the batch.** Every entry the batch writes to the log carries it
  ([the action log](#the-action-log)). The pool does not check it, and a resend carries the same
  one.
- `items` holds at most 500 ids. More than that is `422 limit-too-large`. An id named twice is acted
  on once.

It answers `200`:

```json
{
  "batch": "0198f0c2-...",
  "values": [
    { "id": "0198f0c2-...", "outcome": "reserved", "record": "0198f0c4-...", "item": { } },
    { "id": "0198f0c3-...", "outcome": "refused", "error": { "code": "trigger-refused" } }
  ]
}
```

- **`reserved`** carries the record this batch's trigger tag holds pending on the item. That record
  is what cancelling the batch calls off. Sent again while the record is pending, the batch answers
  the same one, read back by its `batch`. A reservation an earlier tag made, outside this batch, is
  not the batch's: that item answers `skipped`.
- **`tagged`, `untagged`, `archived` and `unarchived`** say what the batch did to the item.
- **`skipped`** is an item nothing changed for: it already was as asked, or a trigger tag's template
  had already filed it. In the second case the tag still classifies, as it does on the single route.
- **`refused`** carries the error the single route would have answered, `no-such-item` and
  `trigger-tag-held` included.
- Every outcome except `refused` carries the item as it now stands.
- **Sending a batch again is safe.** What landed answers as it stands, and what did not land is
  attempted again. A reservation that has already been delivered answers `skipped`.

### An item's routing records

`GET /v1/items/{id}/routing` — where an item has been.

```json
{ "values": [ { "id": "0198f0c2-...", "item": "0198f0c2-...",
                "target": { "kind": "user" }, "state": "delivered",
                "at": "2026-08-08T09:00:00.123Z" } ] }
```

- Not paginated: an item's routing records are a handful, and the list is item state rather than a
  surface over the pool.
- **`404 no-such-item` for an id the pool does not hold**, unlike `GET /v1/actions?item=`. Routing
  records are the item's own state and go when it does, so an empty list for an unknown id would
  be a claim about an item rather than a filter that matched nothing.
- A `pointer` is present only where a delivery recorded one, and is best-effort: it says where an
  item once went, never where it is. A `url` may sit beside it where the destination could offer a
  link to the same place; neither kind that writes files offers one — a path on the daemon's host
  is nowhere a phone can follow, and a WebDAV address is the daemon's credential rather than a link
  anyone else holds.
- **An `output` says what the delivery produced, without the bytes.** Its `note` is the
  destination's own prose about what it could not carry, and its `content` — the blob and the media
  type — is present exactly where there is something to fetch at
  `GET /v1/routing/{record}/output`. Both halves are optional and independent: a destination with
  nothing worth keeping may still have something to say. The bytes are not inlined here because
  they may be large and a page of records would carry every one of them.
- **`state` is `pending` or `delivered`**, and a client may not read a record as arrival without it
  ([ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)). Marking an item
  processed is delivered by construction; a record routed to a destination may be either, and the
  field is the same field. A `destination` target additionally carries the `arguments` the delivery
  named there, because a delivery that has not landed is attempted again from the record alone, and
  the `content` it was decided with where the delivery carried words of its own. Absent `content`
  means the item's own words.
- A record that is pending disappears rather than changing state if its delivery is abandoned or
  cancelled, and the item returns to the queue. So a record this route answers at all either has
  delivered or is still going to be tried.
- **`applied`** names the template a decision came from and whether its trigger tag made it, and
  carries `batch` where a batch's tag did ([a batch of items](#a-batch-of-items)).

### Assets

Bytes go up in a request of their own and come back down under the filename they were uploaded
with. An asset is named by whoever uploads it and referenced by a later capture; the reference is
taken when that capture commits, so an upload no capture ever claims is swept
([core.md](core.md#archive-and-purge)).

#### Upload

`PUT /v1/assets/{id}` — **the body is the bytes, raw**. Not `multipart/form-data`. The id is the
caller's ([ADR 22](../adr/0022-the-uploader-mints-the-asset-id.md)).

| Header | | |
|---|---|---|
| `Content-Type` | required | The asset's media type, recorded and served back verbatim |
| `Content-Disposition` | required | `attachment; filename="…"`, or `filename*=UTF-8''…` |
| `Repr-Digest` | optional | RFC 9530, `sha-256=:…:`, checked against the bytes received |

`201 Created` with the `Asset` — `{ "id", "filename", "mime", "blob", "bytes" }`, and
`"dimensions"` where it is a picture the pool could measure — and
`Location: /v1/assets/<id>`. An upload the pool already holds under that id is `200 OK` with that
asset and no `Location`; an id naming something else is `409 asset-id-conflict`.

- **The id is minted by the uploader**, as a capture's is, so a capture with an attachment can be
  written whole before any bytes move. An upload is therefore idempotent: the same bytes, under the
  same filename and media type, sent again under the same id, answer the asset already stored
  rather than making a second one.
- **All three are compared**, and any of them differing is the conflict. An asset is a *named*
  reference, and both the name and the media type are served back to a browser, so a `PUT` that
  changed either would rewrite what an existing capture points at. Two names over one content are
  still two assets and one blob — that is two ids, and neither conflicts with the other.
- A conflicting upload still writes its blob, since the bytes are hashed before the row is read.
  Space rather than loss, and the reclaim's to take once nothing has put it for the grace window.
- **An upload whose bytes were reclaimed under it answers `503 blob-reclaimed`**, with
  `Retry-After: 1`. Bytes already held are reused rather than written again, and the reclaim may
  delete them between the write and the insert; the insert sees it and nothing is stored. The
  pool did not say no, so it answers outside the `4xx` a client settles on: the client reads a
  `5xx` as unanswered and sends the upload again, and the second write lands. A `503` carrying the
  daemon's own error body is the one `5xx` the client still counts as reaching the daemon, since
  no proxy in front of it writes that body.
- **A raw body rather than multipart**, because Hono buffers a multipart body in order to parse
  it, and filename encoding in multipart is a swamp — where `Content-Disposition` has `filename*`
  for anything outside ASCII and the body streams straight into the hash. The cost is that a
  form with no JavaScript cannot upload, which nothing in scope needs.
- **A missing filename or a missing media type is refused, never invented.** A filename is user
  data ([ADR 13](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)) and the
  media type is served back to a browser, so a guess would be a lie the pool then stores. No
  `Content-Disposition`, or one with no `filename`, is `422 missing-filename`; no `Content-Type`
  is `415 unsupported-media-type`, the same answer any other bodied request gets for it.
- **`Repr-Digest` is recomputed server-side and compared before anything is minted**, which is
  S3's pattern and the one [asset-uploads.md](../research/asset-uploads.md#3-integrity-verification-on-upload)
  calls load-bearing: the proof is in the comparison, not in either side's number. Only
  `sha-256` is understood, being the hash notemap computes anyway; an entry naming any other
  algorithm is **ignored**, which is what RFC 9530 asks of a recipient that does not support one.
  A mismatch is `422 digest-mismatch` and stores no asset. Absent, the upload proceeds — the
  daemon still hashes, it simply has nothing to compare against.
- **A `sha-256` entry that cannot be read is refused, not ignored** — `422 bad-digest`, carrying
  the header as sent. The RFC's licence to ignore covers an algorithm the recipient does not
  support, not a supported one whose value is malformed: the value must be a byte sequence,
  `sha-256=:<32 base64 bytes>:`. Ignoring it would answer `201` to a client that believes its
  bytes were checked, which is the one outcome an integrity field must never produce.
- **The size limit is enforced against the stream**, not against `Content-Length`, which is a
  claim. An oversized body is `413 asset-too-large` carrying `max`, and leaves no blob and no
  asset. The limit is daemon configuration: a cap is interface policy, and core is a primitive
  API ([core.md](core.md#constraints)).
- `413` — this and `body-too-large` — is the one status outside the rule below, and deliberately:
  a size limit is a transport fact that clients and proxies already act on, and answering `422`
  would hide it from the layer that could have stopped the upload early.
- **This is the one `/v1` route whose body is not JSON**, and the media-type guard carves out that
  method and that path pattern rather than a prefix, so a route added under `/v1/assets` — or
  another bodied method on this same path — does not quietly inherit the exemption.

#### Limits

`GET /v1/assets/limits` — what this install allows an upload.

```json
{ "maxUpload": 268435456 }
```

- **`maxUpload` is the `max` a `413 asset-too-large` names**, in bytes, and the daemon's
  `assets.maxUpload`. It exists so a client that holds a file before sending it — the shell's
  outbox does, for as long as the pool is out of reach — can refuse it when it is picked rather
  than when the drain sends it.
- **Authenticated, and not on health.** Health says whether the daemon is up and what it is; this
  is what the install takes, and answers nothing to a caller who could not upload anyway. Not a
  pool setting either: an install sets it, never a person using notemap.
- **`limits` is not an asset id.** Ids are minted by the uploader and nothing refuses this one, but
  every uploader mints UUIDs; an asset stored under `limits` would be unreadable through
  `GET /v1/assets/{id}`.

#### Download

`GET /v1/assets/{id}` — `200 OK` with the `Asset` as JSON, or `404 no-such-asset`.

`GET /v1/assets/{id}/content` — the bytes.

- `Content-Type` is the media type recorded at upload, served honestly.
- `Content-Disposition` carries the filename, `filename*=UTF-8''…` encoded, and is `inline` or
  `attachment` per the allowlist below.
- `ETag` is the blob hash, and the response is `Cache-Control: private, max-age=31536000,
  immutable`. An asset id names one blob forever, so a cached copy can never be stale.
- `X-Content-Type-Options: nosniff` always, and
  `Content-Security-Policy: default-src 'none'; sandbox`.
- **No `Content-Length`.** It could only come from the row, and a read never rehashes, so a blob
  that drifted in size would advertise a length its bytes disagree with — a truncated transfer
  where a chunked one fails honestly.
- **Downloading does not verify.** Rehashing a blob to answer every `<img>` is not affordable, so
  `blob-drifted` cannot arise on a read; drift is what `verify` and deep mirror verification are
  for. Only two things can go wrong, and both are `404`, distinguished by code: `no-such-asset`
  for an id the pool does not hold, `blob-missing` for a row whose bytes are gone from disk.

#### Inline or attachment

**Anything may be uploaded; only inert things render.** The allowlist governs disposition alone —
a zip, an encrypted archive, raw binary all store and download normally.

Served **`inline`**: raster images (`image/png`, `image/jpeg`, `image/gif`, `image/webp`,
`image/avif`, `image/bmp`, `image/x-icon`, `image/vnd.microsoft.icon`), audio (`audio/mpeg`,
`audio/mp4`, `audio/aac`, `audio/ogg`, `audio/wav`, `audio/x-wav`, `audio/vnd.wave`,
`audio/webm`, `audio/flac`), video (`video/mp4`, `video/webm`, `video/ogg`), and `text/plain`.

Where one format has several registered spellings — ICO and WAV both do — every spelling is
listed. A missing one is fail-closed, and so downloads rather than rendering, but it is still
wrong: the media type is the uploader's and notemap does not normalise it.

Served **`attachment`**: everything else, so a media type nobody has thought about yet downloads
rather than executes. `text/html`, `application/xhtml+xml`, `image/svg+xml` and the XML types are
the named dangerous ones. `application/pdf` is an attachment too — a large attack surface, for a
format that is mostly documents on their way somewhere else.

The list is by **inertness**, not by image-ness, which is why `text/plain` is on it and
`image/svg+xml` is not.

**SVG is not sanitized.** Sanitizing mutates user data for one media type invisibly, every
sanitizer is a denylist wearing a parser, and doing it on the server needs a DOM there. It is
also unnecessary: an SVG loaded through `<img>` executes no script by specification, so a page
may display one safely, and the danger is top-level navigation — which `attachment` plus the
sandbox already covers.

### The action log

`GET /v1/actions`

| Parameter | Default | Meaning |
|---|---|---|
| `order` | `newest-first` | `newest-first` or `oldest-first` |
| `limit` | `50` | 1–500 |
| `after` | *(absent)* | The position to continue from |
| `item` | *(absent)* | Narrows the read to one subject |
| `batch` | *(absent)* | Narrows the read to the entries one batch wrote |
| `kind` | *(absent)* | Narrows the read to entries of these kinds, comma-separated |

- `order`, `limit` and `after` mean what they mean on the feed and are refused in the same ways.
  A position is `<at>,<id>`, or a bare instant as a coarse entry point.
- **`kind` is validated.** The kinds are a closed list the pool writes, so a word that is not one
  is a mistake rather than a filter, and is `422 bad-kind` carrying the ones that are. Several
  kinds are `kind=routed,delivery-failed`, and an entry of any of them answers. Narrowing here
  rather than in the client keeps the page and its `next` honest: a shell that filtered after the
  read would page over rows it then threw away.
- **`item` is neither validated nor refused.** Any string is a legal filter, and one that names
  nothing answers an empty page. The log outlives the material it describes
  ([core.md](core.md#the-action-log)), so a purged item's entries are a normal thing to ask for
  and `404 no-such-item` would be a lie about a log that holds them.
- **`batch` is not validated either** *(added 2026-11-12)*, for the same reason, and because the
  pool never holds a batch to check against: an id no batch wrote answers an empty page. It
  composes with `item` and `kind`.

```json
{
  "values": [
    {
      "id": "0198f0c2-...",
      "kind": "captured",
      "subject": "0198f0c2-...",
      "by": { "kind": "source", "source": "capture-page" },
      "at": "2026-08-08T09:00:00.123Z",
      "detail": {}
    }
  ],
  "next": "/v1/actions?order=newest-first&limit=50&after=2026-08-08T09%3A00%3A00.123Z%2C0198f0c2-..."
}
```

- `at` is when the pool applied the action, which for a capture is its arrival and not the
  `capturedAt` its source reported.
- `by` is the agent, and unlike a tag's it may be `{ "kind": "notemap" }` — work core drives on
  nobody's behalf.
- `detail` is open JSON whose shape follows the kind. It carries facts and never a sentence, the
  same as an error body.
- `batch`, where present, is the id of the [batch](#a-batch-of-items) the entry was written by,
  as the client that made the batch named it, and what `batch` reads by.
- `next` is a ready-to-fetch relative URL on the same terms as the feed's, carrying the order, the
  limit, the filter where there is one, and the next position. It is absent on the last page.

### Pool settings

`GET /v1/settings` — every pool setting this daemon knows, with its effective value. A read of pool
state on `/v1/destinations`' own terms: it answers at once and cannot fail. Unset reads as the
setting's own default.

```json
{ "values": [{ "name": "unfurl", "value": true }] }
```

`PATCH /v1/settings` — changes one setting, named with its new value:

```json
{ "unfurl": false }
```

Answers the same shape as `GET`, as it now stands.

- **The bare path is right.** One daemon serves one pool, and no other settings are addressable
  under `/v1` — a destination's own are reached at `/v1/destinations/{id}`.
- **Behind the door.** Neither route is in `OPEN_PATHS`; both need a signed-in request like any
  other pool state.
- **A change names only what changed**, never a whole document read and written back, so two
  callers changing two different settings never clobber each other.
- **Exactly one setting per `PATCH`.** A body naming none or several is `400 malformed-envelope`, so a
  refusal never follows a change that already landed. A name this daemon does not know is
  `404 unknown-pool-setting` carrying the allowed names; a value that is not that setting's own
  type is `422 pool-setting-invalid` carrying what was expected. Either way nothing is written.
- Not paginated: there are as many pool settings as core has declared, never more than a handful.

### Unfurling a link

`GET /v1/unfurl?url=` — what a link points at, read by the daemon from the page's head. Each field
takes the first the page carries *(fallbacks added 2026-09-24)*: the title from `og:title`,
`twitter:title`, then `<title>`; the description from `og:description`, `twitter:description`,
then `<meta name="description">`; the image from `og:image`, `og:image:url`,
`og:image:secure_url`, `twitter:image`, `twitter:image:src`, then `<link rel="image_src">`; the
site name from `og:site_name`, then `application-name`. The charset is the response's, else the
one the page declares in its opening bytes. Reading stops where the head ends. oEmbed is not
read.

```json
{
  "url": "https://www.are.na/",
  "reached": true,
  "title": "Are.na",
  "description": "Are.na is a platform for connecting ideas and building knowledge.",
  "image": "https://www.are.na/og-image.png",
  "siteName": "Are.na"
}
```

- **`url` is as asked**, so a caller can match an answer to the link it drew. Every field besides
  `url` and `reached` may be absent; a page that says nothing about itself answers the two alone.
- **Nothing read is an answer, not a refusal.** A target that did not resolve, timed out, answered
  something other than a success, or redirected somewhere the guard will not go answers `200` with
  `reached: false`. A response that is an image answers its own address as `image`.
- **`image` is absolute and `http` or `https`**, and the daemon does not fetch it: whoever draws it
  does. An address longer than 2048 characters is dropped rather than cut.
- **Indicative, and held in memory.** An answer is kept for an hour, one that reached nothing for
  five minutes, five hundred at most; lost on restart, never pool state, never mirrored, never an
  action. A refusal is held for the five minutes too, since reaching it can cost a name lookup. Two
  reads of the same link at once make one request.
- **Only a public address is fetched** — the guard in [security.md](security.md#unfurling), which
  has no allowlist and no switch. An address that is not `http` or `https`, carries credentials, or
  is missing is `422 bad-url`; one whose host is, or resolves to, an address the guard refuses is
  `422 address-refused`. A redirect to such an address is the target's doing, not the caller's,
  and answers `reached: false`.
- **Behind the door, and behind a pool setting.** Not in `OPEN_PATHS`. While the pool setting
  `unfurl` is off it is `409 unfurl-off`, and nothing is resolved or fetched — the client does not
  ask either, but only this check is a boundary.

### Errors

Every error, from core or from the daemon, is one shape:

```json
{ "error": { "code": "unknown-payload-type", "type": "audio" } }
```

- `code` is the refusal's **`kind`, unchanged**. The remaining facts of the refusal are spread
  beside it.
- **There is no `message`.** A refusal carries facts, never a sentence
  ([core.md](core.md#constraints)); the daemon has no locale either, and rendering is the
  client's. A client that wants a sentence has everything it needs to write one.
- Errors the daemon mints itself — a malformed body, a limit it refuses, a route that does not
  exist — use the same grammar, so a client parses one shape.

| Status | `code` | Facts | Raised by |
|---|---|---|---|
| `400` | `malformed-json` | — | daemon |
| `400` | `malformed-envelope` | `issues` (`SchemaIssue[]`) | daemon |
| `401` | `unauthenticated` | — | daemon |
| `403` | `session-required` | — | daemon |
| `404` | `unknown-route` | `path` | daemon |
| `404` | `no-such-item` | `item` | daemon, core |
| `404` | `item-purged` | `item`, `at` | core |
| `404` | `no-such-asset` | `asset` | core |
| `404` | `blob-missing` | `blob` | core |
| `404` | `no-such-record` | `record` | core |
| `404` | `unknown-destination` | `destination` | core (on `/v1/destinations/{id}`) |
| `404` | `unknown-template` | `template` | core |
| `404` | `unknown-account-kind` | `accountKind` | daemon |
| `404` | `no-such-account` | `accountKind`, `name` | daemon |
| `404` | `unknown-pool-setting` | `setting`, `allowed` | core |
| `405` | `method-not-allowed` | `method`, `allow` | daemon (+ `Allow` header) |
| `409` | `asset-id-conflict` | `asset` | core |
| `409` | `capture-id-conflict` | `existing` | core |
| `409` | `source-item-changed` | `existing` | core |
| `409` | `source-item-diverged` | `existing` | core |
| `409` | `continues-not-head` | `continues` | core |
| `409` | `not-head` | `head` | core |
| `409` | `already-archived` | `item`, `at` | core |
| `409` | `not-archived` | `item` | core |
| `409` | `not-pending` | `record` | core |
| `409` | `delivery-in-flight` | `record` | core |
| `409` | `already-retired` | `destination`, `at` | core |
| `409` | `not-retired` | `destination` | core |
| `409` | `destination-in-use` | `destination` | core |
| `409` | `destination-retired` | `destination` | core |
| `409` | `destination-unusable` | `destination`, `detail` | core |
| `409` | `trigger-tag-taken` | `tag`, `template` | core |
| `409` | `account-in-use` | `destinations` | daemon |
| `409` | `unfurl-off` | `setting` | daemon |
| `413` | `asset-too-large` | `max` | daemon |
| `413` | `body-too-large` | `max` | daemon |
| `415` | `unsupported-media-type` | `contentType` | daemon |
| `422` | `limit-too-large` | `limit`, `max` | daemon |
| `422` | `id-required` | — | daemon |
| `422` | `bad-limit` | `limit` | daemon |
| `422` | `bad-order` | `order`, `allowed` | daemon |
| `422` | `bad-position` | `after` | daemon |
| `422` | `bad-by` | `by`, `allowed` | daemon |
| `422` | `bad-state` | `value`, `allowed` | daemon |
| `422` | `bad-destination` | `value` | daemon |
| `422` | `bad-source` | `value` | daemon |
| `422` | `unsupported-parameter` | `parameter` | daemon |
| `422` | `bad-kind` | `value`, `allowed` | daemon |
| `422` | `missing-filename` | — | daemon |
| `422` | `bad-digest` | `digest` | daemon |
| `422` | `digest-mismatch` | `expected`, `actual` | daemon |
| `422` | `words-too-long` | `limit` | core (a filter's words) |
| `422` | `tag-invalid` | `tag` | core (tagging, and a `tag` filter) |
| `422` | `trigger-refused` | `tag`, `template`, `detail` | core (tagging an item) |
| `422` | `trigger-tag-invalid` | `tag` | core |
| `422` | `trigger-tag-unreserved` | `tag` | core |
| `422` | `unknown-pattern-field` | `field` | core |
| `422` | `unknown-pattern-format` | `field`, `format` | core |
| `422` | `asked-invalid` | `field` | core |
| `422` | `argument-not-asked` | `field` | core (routing from a template) |
| `422` | `argument-missing` | `field` | core (routing from a template) |
| `422` | `unknown-payload-type` | `type` | core |
| `422` | `payload-invalid` | `issues` | core |
| `422` | `payload-type-changed` | `from` | core |
| `422` | `unknown-asset` | `asset` | core |
| `422` | `unknown-destination` | `destination` | core (routing an item) |
| `422` | `unknown-destination-kind` | `destinationKind` | core |
| `422` | `invalid-destination-settings` | `issues` | core |
| `422` | `capability-undeclared` | `capability` | core (routing an item) |
| `422` | `capability-undeclared` | `capability` | daemon (asking what a field could hold) |
| `422` | `field-not-askable` | `capability`, `field` | daemon |
| `422` | `payload-type-unsupported` | `type`, `accepts` | core |
| `422` | `arguments-invalid` | `issues` | core |
| `422` | `content-invalid` | `issues` | core |
| `422` | `not-a-session` | `presented` | daemon |
| `422` | `invalid-account` | `issues` | daemon |
| `422` | `account-secret-missing` | — | daemon |
| `422` | `unreachable` | `detail` | core |
| `422` | `pool-setting-invalid` | `setting`, `expected` | core |
| `422` | `bad-url` | `url` | daemon |
| `422` | `address-refused` | `url` | daemon |
| `429` | `too-many-attempts` | `retryAfter` | daemon (+ `Retry-After` header) |

The rule behind the table, so a refusal added later has a status without a decision being
needed: **`409` is for a conflict with something the pool already holds** — the request is
well-formed and the client may have to reconcile. **`400` is for a body the daemon could not
read as an envelope at all**, which is a shape problem and never reaches core. **`422` is
everything else core or the daemon refused**: the request was understood and declined. Anything
outside the table is a bug, and is `500` with no body — a daemon that turns an unexpected
throw into a domain-looking refusal teaches clients to trust a fiction.

`unknown-destination` is the one code the table carries twice, and the rule says which is which:
where the id is what the request is *about* — every `/v1/destinations/{id}` route — it is `404`,
the answer a missing item gets. Where it is a fact *inside* a request about something else, as it
is when routing an item or saving a template, the request was understood and declined, so it is
`422`.

`unknown-template` is not the same case, and is `404` everywhere it appears: on
`/v1/templates/{id}` the id is what the request is about, and on `/v1/items/{id}/route` and
`/route/resolve` the template *is* the whole of what the request says — a body naming one and
nothing else has no other subject for the refusal to be a fact inside.

`413` — `asset-too-large` and `body-too-large` — is the single deliberate exception, for the
reason given above: a size limit is a fact the transport layer acts on, and hiding it inside
`422` would cost a client the chance to stop early.

**A JSON body has a cap** (2026-12-12). Every route that reads one refuses a body over 1 MiB
(1 048 576 bytes) as `413 body-too-large`, carrying `max`, including the sign-in a caller reaches
before any credential. The size is counted against the stream as it arrives, as an upload's is,
and a body over it is never parsed: one whose `Content-Length` claims more is refused unread, and
one with no length is read up to the cap and a chunk more before the rest is abandoned. A capture
is text and ids; what is large travels as an asset, which keeps its own limit.

The cap holds for an edit too, which carries the item's whole text. An item over 1 MiB — one a
relay captured in-process, past any request — cannot be edited over HTTP; nothing a person types
reaches it.

`payload-type-changed` is `422` by the rule unchanged: a request that was understood and declined,
since the type an edit carries is the item's own and a different one is not an edit of it.
`item-superseded` left the table on 2026-08-24 with the rule it enforced — an item something was
revised from is edited into another revision and classified like any other item, so there is no
conflict left for a `409` to report.

`item-purged` is in the table because it is part of the refusal a client parses, not because
anything raises it yet: purge is not built. It is `404` on the same terms as `no-such-item` — from
a caller's side the item is not there — and carries the instant it went.

**`unreachable` is raised only before an attempt**: a destination that could not be asked what it
accepts refuses with it, and nothing is ever attempted during the call
([ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)). It is `422`
by the rule — the request was understood and something declined it — and gets no status of its own
for being a third party's answer rather than notemap's.

The three routing-record refusals follow the rule unchanged. `no-such-record` is `404` for a record
the pool does not hold. `not-pending` and `delivery-in-flight` are both `409`: the first conflicts
with a delivery that already landed, the second with a lease somebody else holds, and in each case
the caller may have to reconcile with a state they can read.

**`asset-hash-mismatch` is gone** (2026-08-11). A payload's asset reference no longer carries a
blob hash, so there are no longer two numbers for the daemon to disagree about — and every
failure that refusal claimed to catch resolves elsewhere ([core.md](core.md#the-mirror)).
Integrity moved to the upload, where the client's number and the server's are genuinely
independent.

`malformed-envelope` reports its problems as `SchemaIssue` — `{ path, keyword }` — the same
shape `payload-invalid` uses, because a client rendering one has then rendered both. `path` is
a JSON Pointer and `keyword` names the rule that failed, in JSON Schema's vocabulary wherever
one applies, so the two do not merely share a shape but a language.

**The envelope is strict**: a key `/v1` does not know is `400 malformed-envelope` naming that
key, not a key quietly dropped. A client that misspells `capturedAt` would otherwise file every
capture at the wrong time and never be told. This is affordable because `/v1` may still take
breaking changes ([ADR 9](../adr/0009-versioned-api-mutable-until-first-real-pool.md)); a
version that has to evolve additively will have to revisit it.

A parameter is refused the same way as a body: a `limit` that is not a positive count is
`bad-limit`, an `order` that is not one of the two is `bad-order` carrying the ones that are.
Both are `422` by the same rule as the rest — the request was understood and declined.

### The OpenAPI document

`GET /v1/openapi.json` serves an **OpenAPI 3.1** description of everything above. It is part of
the contract, not documentation beside it: it is **generated** from the route definitions —
Hono with `@hono/zod-openapi` — and **checked into the repo**, so a change to a route that
changes the document shows up in the diff of the change that caused it.

Generating clients or hooks from the document is deliberately deferred. The document exists so
that it can be, and so that anything speaking OpenAPI can read this API without the spec.

### The playground

`GET /docs` is a **Swagger UI page the daemon serves itself**, reading `/v1/openapi.json` from
the daemon that served it. It describes the daemon that is running rather than a copy of it, and
requests it issues are same-origin — which is the only way a browser can execute them against an
API that sends no CORS headers. A playground on any other origin could render the document and
never call it.

Its script and stylesheet are **vendored, never fetched from a CDN**: a local-first daemon that
reaches a third party in order to describe itself is not one, and the playground has to work on
a machine with no route to the internet. The daemon's build step copies them out of
`swagger-ui-dist`; they are not checked in. A `/docs` path naming anything else is
`404 unknown-route` — the request names one of two files, not a path into the filesystem.

The playground is **host surface, not contract**. It is absent from the document, nothing in
`/v1` refers to it, and removing it changes no promise this spec makes. `/v1/openapi.json`
remains the interop surface; `/docs` is a convenience over it.

---

## Constraints

- The daemon is one host among several and holds no logic of its own; every endpoint is a thin
  translation onto the core library ([ADR 2](../adr/0002-core-is-a-host-agnostic-library.md)).
  The `next` URL is the one thing the daemon composes rather than passes through, and it
  composes it from the position core handed back.
- **The daemon logs and core does not** (decided 2026-09-20). Core tells an observer what it
  recorded; what becomes a line, at which level, in which format, is the host's — a second host
  may say nothing at all.
- **Daemon configuration is TOML** (decided 2026-08-08): comments survive a hand-edit, and it
  is the format a self-hosted single-file config is least annoying to write by hand. The host
  reads it; core takes it as data ([core.md](core.md#constraints)).
- **The daemon never writes its own config file** (decided 2026-08-17,
  [ADR 20](../adr/0020-destinations-are-pool-state.md)). A machine write flattens it — parse and
  re-emit returns the values and drops every comment, which is what the format was chosen for. What
  a person edits from the UI is pool state, and what stays in the file is how the daemon runs:
  paths, ports, mirror, sweep, delivery cadence and the accounts that carry a password.
  *Narrowed 2026-09-09*: the payload types, the source registry and the enrichment list left the
  file, the first because it is core's own and the other two unread
  ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)).
- **An unrecognised key warns; a value that cannot be honoured refuses** (decided 2026-08-17).
  Unknown keys and tables are named in a startup warning and ignored, so an upgrade or a downgrade
  never leaves the daemon unable to start over a block it does not know. A key it does know, with a
  value out of range or of the wrong type, still fails: dropping it silently would leave a running
  daemon that does not match the file a person wrote.
- **UUIDv7 comes from the `uuid` package everywhere** (revised 2026-08-17). The client hand-rolled
  one inline on the argument that a function is cheaper than a dependency in the browser; it ships
  `openapi-fetch` and `rxjs` to the browser regardless, so the argument was not a live one, and a
  minted id is the wrong place to keep a bit-twiddling implementation of our own.

---

## Open questions

- [ ] 2026-08-02 — The resource model and endpoint shapes for everything outside the
      capture-and-feed subset, verb by verb.
- [ ] 2026-08-02 — **Range requests** over `GET /v1/assets/:id/content`. Upload and download are
      settled; this is what is left of the question. Nothing needs it while assets are images —
      a browser fetches one whole — and **audio is what will force it**: seeking in a long
      recording without `Range` means downloading the whole file to hear the last minute of it.
      Resumable *uploads* are separately out, per
      [asset-uploads.md](../research/asset-uploads.md#2-resumablechunked-upload-standards).
- [ ] 2026-08-02 — Authentication: how clients hold credentials, and how the Micropub
      adapter's OAuth2 expectations relate to the native API. (Moved from core.md.) What the
      absence of it currently leaves open is enumerated in [security.md](security.md), which is
      the list this question has to close.
- [ ] 2026-08-08 — Whether a read may ask for a page *before* a position as well as after it.
      Nothing needs it yet; a feed that can only be walked one way is a limit worth noticing
      before a client works around it.

---

## Acceptance criteria

- A capture posted twice returns `201` and then `200 already-captured`, and the pool holds one
  item.
- A capture posted twice under one id with differing content returns `409 capture-id-conflict`
  and changes nothing.
- Every `CaptureRefusal` kind maps to exactly one status in the table above, and its body
  carries the refusal's facts under `error` with `code` equal to its `kind`.
- A JSON body over 1 MiB returns `413 body-too-large` carrying `max`, whether `Content-Length`
  claims it or the stream proves it, and is not parsed; one of exactly 1 MiB is read.
- A body that is not JSON returns `400 malformed-json`; a JSON body that is not an envelope
  returns `400 malformed-envelope` with `issues`.
- A request with a body and no `application/json` content type returns `415`; `text/json` is
  one of the types refused.
- A `POST` to a route that reads no body, or one whose body is optional and absent, returns `415`
  where it declares no content type or a type an HTML form can send.
- `capturedAt` accepts an offset and stores the instant it names in UTC; a date alone is
  midnight UTC; `2026-08-08T09:00:00` with no offset, `Aug 8 2026` and `2026-02-31` are all
  `400 malformed-envelope` with keyword `format`.
- `OPTIONS` on a known path returns `204` and an `Allow` header; on an unknown path, `404`.
- A path that merely resembles a route — `/v1/openapiXjson` — returns `404 unknown-route`,
  never a `405` listing the method that was just refused.
- `GET /v1/feed` with no parameters returns the 50 newest items and, where more exist, a `next`
  URL that fetches the next 50 without further assembly.
- Following `next` until it is absent yields every item exactly once, in order, and no trailing
  empty page.
- `limit=501` returns `422 limit-too-large`; no request ever returns more rows than asked for
  or silently fewer.
- A position whose row has been purged still continues the feed from that place.
- A position taken from a `newest-first` read continues an `oldest-first` read from the same
  place, in the other direction.
- `GET /v1/items/:id` returns the item captured a moment earlier at exactly the path the
  capture's `Location` header named.
- An unknown path returns `404 unknown-route`; a known path with the wrong method returns `405`
  with an `Allow` header.
- `GET /v1/openapi.json` returns a valid OpenAPI 3.1 document describing every route above, and
  it matches the copy checked into the repo.
- `GET /v1/queue` returns every unprocessed item oldest first — excluding the archived, the routed
  and those something was revised from — and following `next` until it is absent yields each
  exactly once with no trailing empty page.
- `tag` repeated on `GET /v1/feed`, `/v1/queue` or `/v1/archived` answers only the items carrying
  every tag named, and `next` carries each of them; a tag nothing carries answers an empty page,
  and one that trims to nothing is `422 tag-invalid`.
- `GET /v1/feed?by=processed` puts first the item most recently routed, marked, archived or revised
  from, never one merely edited; its `next` carries `by=processed`, and following it yields each
  item once where nothing was processed meanwhile. Every item answers `processedAt`.
- `state`, `destination` and `source` repeated on `GET /v1/feed` each match any value named, all
  three and `tag` holding at once, and `next` carries each of them; `state=processed` is
  `422 bad-state`, an empty `destination` or `source` is `422 bad-destination` or `422 bad-source`,
  and a destination nothing was routed to answers an empty page.
- `by`, `state` or `destination` on `GET /v1/queue` or `/v1/archived` is
  `422 unsupported-parameter`; `source` there answers only the items captured through it, and
  `next` carries it.
- `GET /v1/tags` answers `items` and `unprocessed` for each tag.
- `GET /v1/counts` answers `queue`, the number of items `GET /v1/queue` would answer, and it falls
  as items are archived or marked processed.
- Archiving an item removes it from `GET /v1/queue` and adds it to `GET /v1/archived`;
  unarchiving returns it to the queue between the same two neighbours it had before.
- Marking an item processed answers a routing record naming the user, removes it from the queue,
  and leaves it in the feed unarchived; doing it twice answers two records and refuses neither.
- Archiving an archived item is `409 already-archived` and changes nothing; unarchiving one that
  is not archived is `409 not-archived`.
- `POST /v1/items/{id}/archive` with no body at all succeeds, and with a key the route does not
  know is `400 malformed-envelope`.
- `GET /v1/items/{id}/routing` answers an item's records, and `404 no-such-item` for an id the
  pool does not hold.
- `POST /v1/templates` answers `201` with a `Location`, and the arguments come back unexpanded.
  A pattern naming a field or a format nobody declared is `422` at that moment, not at a delivery.
- A second template claiming a trigger tag is `409 trigger-tag-taken`; one outside `route/` is
  `422 trigger-tag-unreserved`.
- `PATCH /v1/templates/{id}` with `triggerTag: null` answers a template with no trigger tag; with
  the key absent, one that still has it.
- `GET /v1/templates/{id}/report` answers `200` for every one of its kinds, including
  `unreachable`, and `404 unknown-template` for an id no template has.
- `POST /v1/items/{id}/route` takes a body naming only a template and answers a record carrying the
  expanded arguments and naming that template; one naming both a template and a destination is
  `400 malformed-envelope`; one naming a template the pool does not hold is `404 unknown-template`.
- `GET /v1/items/{id}/route/resolve` answers what `/route` would record and reserves nothing: the
  item is still in the queue and holds no record afterwards.
- `POST /v1/items/{id}/tag` with a trigger tag answers the item carrying it and leaves the item
  holding one pending record, with nothing yet handed to the destination. The answer's `routing`
  already counts that record as pending.
- `POST /v1/captures` carrying a trigger tag answers `201` with an item whose `routing` already
  counts the record the tag made as pending.
- The same call where the template cannot route is `422 trigger-refused`, and afterwards the item
  carries neither the tag nor a record. `POST /v1/items/{id}/untag` can never answer that code.
- `POST /v1/items/{id}/untag` naming a trigger tag whose record still stands is
  `409 trigger-tag-held`, and the item still carries the tag; the same call after the record is
  cancelled succeeds. Tagging with a trigger tag whose template has already filed this item answers
  `200` with the tag applied and leaves the item holding the one record it had.
- `POST /v1/items/{id}/tag` answers the item carrying the tag, attributed to an anonymous person; a
  tag with a slash in it round-trips; a tag that trims to nothing is `422 tag-invalid`; and tagging
  or untagging for what the item already says answers `200` with the item unchanged rather than a
  refusal.
- Tagging or untagging an item that has been routed, archived or revised succeeds, and the tag
  does not appear on any revision made from it.
- `GET /v1/tags` answers every tag with the number of items carrying it, by frecency, and drops
  one the last item carrying it lost.
- An item read from `GET /v1/feed` after being routed and marked processed carries
  `routing: { records: 2, pending: … }` naming both places; one that has been nowhere carries no
  `routing` at all, and neither does one whose only reservation was cancelled.
- `POST /v1/items/{id}/edit` on an unprocessed item answers `{ "kind": "amended" }`, the item keeps
  its id, and its place in the queue is unchanged — however old it is, and whatever has been
  captured since.
- The same call on a routed item answers `{ "kind": "revised" }` with a revision carrying a new id
  and a capture time of now, which the queue holds at its newest end while the routed item stays
  where it was.
- Repeating that call with the same `sourceItemId` answers the revision already made; repeating it
  with a fresh one is `409 not-head`, naming that revision.
- A payload naming a different type is `422 payload-type-changed` and changes nothing, on either
  outcome.
- `GET /v1/destinations` answers every wired destination with its capabilities, each carrying the
  payload types it accepts and the JSON Schema of the arguments it needs.
- `POST /v1/items/{id}/route` answers `200` with a `pending` record, `until` and no pointer, and
  removes the item from `GET /v1/queue`; once the window closes and the delivery lands,
  `GET /v1/items/{id}/routing` reads it `delivered` with a pointer.
- A capability the destination never declared is `422 capability-undeclared` and the destination is
  never called; arguments that do not satisfy its schema are `422 arguments-invalid` with `issues`.
- A destination that refuses the delivery leaves no routing record once the job has run, returns
  the item to the queue, and its detail is on the log's `delivery-failed` entry.
- `POST /v1/routing/{record}/cancel` on a pending record answers `204`, removes it from
  `GET /v1/items/{id}/routing`, and returns the item to `GET /v1/queue`; on a delivered record it
  is `409 not-pending`, and on an id no record has it is `404 no-such-record`.
- A position taken from `GET /v1/feed` is accepted by `GET /v1/queue` and answers a page from the
  wrong place rather than a refusal, which is what "not interchangeable" costs.
- `GET /v1/actions` with no parameters returns the 50 newest entries, newest first, and the entry
  for a capture carries the instant the daemon received it rather than its `capturedAt`.
- `GET /v1/actions?item=<id>` returns that subject's entries and no others, and following `next`
  carries the filter with it.
- An `item` no pool item has returns `200` with an empty page, never `404`; an item purged after
  its entries were written still returns them.
- `GET /docs` returns a page that loads its script, its stylesheet and the OpenAPI document from
  the daemon itself, and nothing from anywhere else.
- A `/docs` path naming anything but the vendored Swagger UI files returns `404 unknown-route`,
  and no `/docs` path reaches a file outside the vendored directory.
- The playground appears nowhere in `GET /v1/openapi.json`.
- Bytes uploaded to `PUT /v1/assets/{id}` come back from `GET /v1/assets/:id/content` byte for byte,
  under the filename they were uploaded with, for content that is not valid UTF-8 and for a
  filename that is not ASCII.
- The same content uploaded twice under two filenames returns two asset ids sharing one blob
  hash, and each download returns its own name.
- The same bytes, filename and media type sent again under the same id are `200` with the asset
  already stored, and no `Location`; bytes, a filename or a media type differing under an id already
  used is `409 asset-id-conflict` and leaves the stored asset as it was.
- An upload with no `Content-Disposition` filename is `422 missing-filename`; one with no
  `Content-Type` is `415`; neither stores anything.
- An upload whose `Repr-Digest` disagrees with the bytes received is `422 digest-mismatch` and
  stores nothing.
- A `Repr-Digest` whose `sha-256` value is unreadable — not base64, the wrong length, or missing
  the byte-sequence colons — is `422 bad-digest` and stores nothing, where one naming only an
  algorithm notemap does not compute is ignored and the upload succeeds.
- A body over the configured limit is `413 asset-too-large` and leaves no blob behind, whatever
  `Content-Length` claimed.
- Every other bodied `/v1` route still requires `application/json`, unaffected by the upload
  route's carve-out.
- An uploaded `text/html` file is served `Content-Disposition: attachment`; an uploaded
  `image/png` is served `inline`. Both carry `nosniff` and the sandbox CSP.
- Every registered spelling of a format on the allowlist is served `inline` — both ICO spellings
  and all three WAV ones.
- No asset content response carries a `Content-Length`.
- `GET /v1/assets/:id` for an id the pool does not hold is `404 no-such-asset`; an asset whose
  blob has been deleted from disk is `404 blob-missing` on its content.
