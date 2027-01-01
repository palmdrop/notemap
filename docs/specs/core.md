# Spec: Core

**Status**: Draft
**Last updated**: 2026-12-31

---

## Outcome

Anything worth keeping enters one pool, where it is never lost and never silently altered. It
can be classified, enriched with advisory suggestions, and delivered onward to wherever it
actually lives — while a complete plain-file copy accumulates on disk, so uninstalling notemap
costs you nothing but the tooling.

The first slice is done when a pool can be captured into, processed and routed, and then
rebuilt from its mirror alone, driven entirely by a CLI and a test suite.

---

## Scope

### In scope

- **The pool** — captures, revisions, head amendment, tags, archive, purge and tombstones.
- **Payload types** — open-ended `(type, content, metadata)`, including payloads with media.
  There is one, `note`: optional prose and any number of attachments.
- **Feed and queue** — ordered, paginated reads of both surfaces.
- **Enrichment** — the job model, suggestions and artifacts, accepting and rejecting, per-source
  auto-request policy. Ports defined; **no providers wired**.
- **Routing** — the destination port, the append-only routing log, a filesystem destination
  including its append-to-an-existing-file form, and **routing templates**: a saved decision, the
  expansion of its patterns, and the trigger tag that applies it.
- **The mirror** — lossless write-only mirroring, and rebuild of a pool from mirror + assets.
  On-disk format: [mirror.md](mirror.md).
- **What it takes on disk** — what the pool has written down about its own bytes, and a walk over
  the blob store and the mirror that says how much they hold and how much a reclaim would take.
- **The action log** — an append-only trace of every mutation, read newest first and paginated.
  Clearing it is its own operation; retention is undecided.
- **Intake** — the capture envelope, with stable source identity and source-supplied capture
  time.
- **Sync** — the domain obligations only: client-generated ids and idempotent operations.
  The protocol — delta reads, conflict resolution, tombstone retention — is
  [sync.md](sync.md).
- **Hosts** — a CLI and a daemon exposing `/v1`. The HTTP surface is
  [http-v1.md](http-v1.md).

### Out of scope

- Any user interface: the web queue UI, a mobile app, an Obsidian plugin.
- **Authentication and authorization.** Not core's: a host authenticates or does not, and core
  gains no user either way. The daemon has a door
  ([ADR 27](../adr/0027-the-daemon-authenticates-and-core-does-not.md)); core does not.
- Multi-user and multi-pool operation.
- Transcription, formatting, tagging and embedding **providers** — the port exists, no
  implementation ships.
- Semantic search and the embedding index.
- Destination adapters beyond the filesystem one, including the Obsidian dialect, webhook,
  command and Micropub intake.
- Auto-archive, in any form.
- Processing position — cursor or scroll — which belongs to the frontend.
- A plugin system for third-party adapters.

---

## Behavior

### The pool and the feed

- Every capture entering the pool becomes an **item** and is never lost. Routing, archiving and
  classification are all non-destructive.
- The feed presents every item chronologically by capture time, complete, including archived
  items and the items revisions were made from. **Which end it starts from is the reader's**:
  the feed takes an order, newest first by default. The queue takes one too, oldest first by
  default ([ADR 10](../adr/0010-feed-and-queue-sort-differently.md), [the queue](#the-queue)).
- **Capture time comes from the source, never from arrival.** A note written offline and synced
  three days later occupies its true chronological position. A file picked up by an import path
  is placed at its recording time, read from file metadata or the source's naming pattern. Not
  built: no source reads files from an import path.
- Feed order never changes. Editing, archiving, routing and enrichment do not move an item. That
  holds for the feed read by capture time, which is the default and the only reading the queue,
  the archive and the log have.
- **The feed may be read by when each item was processed instead**
  ([ADR 65](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md)). A read names its key, capture time or processed at, beside its order.
  An item is **processed at** its latest processing decision: the decision time of each routing
  record it holds (a pending reservation and a mark by hand included), its archive time while it is
  archived, and the capture time of each revision made from it. An unprocessed item's is its
  capture time. An edit, classification, deciding a suggestion, enrichment and a delivery landing
  are not decisions and move nothing. Read that way the feed still holds every item and hides
  none; only the order differs.
- **Processed at is derived, and moves backwards when a decision is undone**. A
  cancelled reservation, an abandoned delivery, a withdrawn record or an unarchive takes away the
  fact that set it, and
  it falls back to the latest one left. The pool answers it on every item as `processedAt`, so a
  caller can rank an item under either key from the item alone, and the store is expected to index
  it for keyset paging rather than compute it per page. A rebuild recomputes it from what it
  restores ([mirror.md](mirror.md#rebuild)).
- **A read by processed at continues from a processed-at time and an id**. A
  position is the key of the read it came from. One taken from a read by capture time and handed to
  a read by processed at is compared as an instant on that key, which is a valid read of a
  different place.
- **Keyset paging by processed at is sound for every item whose key holds still**. A decision moves an item to the newest end: a reader walking newest first who had not
  reached it does not meet it again in this walk, and one walking oldest first meets it at the end.
  A key falling back is a return, on the queue's terms ([the queue](#the-queue)). No row is
  skipped or repeated except one whose key changed during the walk, and a fresh read shows that one
  where it now sorts.
- Items never merge with one another. There is no item-to-item combination anywhere in the
  model.
- Every item carries the identity of the source it came from and that source's own id for it,
  so re-reading a source cannot produce a duplicate.
- **The pool answers which pool it is**. A **pool identity** is minted with
  the pool, stable for as long as it exists, and opaque — it names a pool without describing one,
  so nothing may be read out of it, its age included. It is a read on the pool rather than
  something a host asks the store for, and it is not among the ids a generator mints, which are
  free to be time-ordered. A rebuilt pool takes a new one by being a new pool.

### Editing

- **An item is editable in place while it is unprocessed, and revised once it is sealed.**
  Processed means routed, archived or revised, and every processed item is sealed but one: an item
  whose only routing records are **reservations nothing has tried**, pending with a delivery never
  claimed or attempted, is still amended in place
  ([ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md)). In practice
  that is a decision inside its window — the undo window for a decision by hand or from a composer,
  the trigger window for one a tag fired — since every route reserves a delivery due a window later
  and a mark by hand is born delivered. So everything in the queue is a person's to change,
  and outside it only an item nothing has yet been sent from. A **withdrawn** record seals nothing,
  so an item whose deliveries were all withdrawn is in the queue and amended in place.
- **An edit to an untried reservation's item is what the delivery carries.** The delivery reads the
  item when it is tried, and a reservation's arguments expand from nothing an edit changes, so it
  stays valid. Whether a reservation is untried is read in the edit's own transaction, against its
  delivery's work: a claim that commits first makes the edit a revision, and an edit that commits
  first is what the claimed delivery reads.
- **A revision is about content, and only content.** Editing the capture's content, its text or an
  attached file, is what this section describes. Classification, archiving, routing and accepting
  a suggestion change an item's state in place and never produce a revision.
- **Only a decision about the item seals it.** Capturing something else does not, and neither does
  time passing. What fixes a capture is that a copy of it could have gone somewhere notemap does not
  own, or that the person declared themselves done with it by archiving it or by rewriting it into
  something new.
- **A revision is an ordinary capture carrying a link.** It mints its own id, its own capture time
  of now, and its own source identity from whoever made it. The link, `revisionOf`, is a trace,
  and it is the only thing that distinguishes a revision from anything else that arrives. A
  revision is not a newer version of what it names and does not replace it: the item it came from
  was delivered or set aside and stays exactly as it was.
- Tags carry over to a revision, keeping their attribution, **except trigger tags**
  ([ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md)).
  A trigger tag on an item says that it filed the item, which a revision it did not file would
  contradict. Adding it to the revision fires it. A `route/` tag no template declares is an
  ordinary tag and carries over like one. **Routing records, archive state and
  enrichment do not**, belonging to the item they were made about. A revision therefore starts
  unprocessed and appears in the queue whether or not the item it came from was routed.
- Nothing that triggers routing carries over either. A proposed destination is a **suggestion**,
  not a tag ([ADR 6](../adr/0006-enrichment-splits-into-suggestions-and-artifacts.md)), and
  pending suggestions attach to one item: rules re-propose against the revision's tags.
- **Only the head of a line is revised**
  ([ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md)). An edit that
  would revise an item that has been revised or continued since is refused `not-head`, naming the
  head, so revisions form a chain and a line never forks. An amendment is not refused: it changes
  an item in place and adds nothing to the line. What the item a revision came from says about it
  is `revisedInto`, derived from the links and never stored, and it is what processes that item.
  An item holding more than one revision, which an older release could write, resolves to the
  latest.
- **A revision does not sit where its ancestor sits.** It carries its own capture time, so the
  feed places it when the person wrote it and the queue does the same. A surface wanting to draw a
  revision beside what it came from groups on the link, which is interface policy and not core's.
- **An in-place amendment does not move an item in the queue**, whose key is capture time.
  Resurfacing exists so a person meets an item again, and the person amending one is looking at it
  already; a revision resurfaces on its own by being new. `content_updated_at` still records when
  the content last changed, for the mirror's rendering and for a surface that wants to say so, and
  orders nothing.
- **The payload type may not change**, on either outcome. An edit changes what a capture says, not
  what it is, and the answer must not depend on whether the pool amends or revises, which an
  offline caller cannot always know.
- **An edit is refused what a capture's payload is refused for**, less the one refusal it cannot
  raise. Editing may change an attached file as readily as the text, so content that fails its
  schema and a reference to an asset the pool does not hold are refused exactly as at capture. A
  payload type the host does not know is not among them, since a type differing from the item's
  own is already refused as `payload-type-changed`.
- **The pool decides which outcome an edit gets, and the caller reads it off the answer.** A
  caller can usually predict it, everything the seal derives from riding on the item it
  already holds, but another client may have routed that item since. Deciding server-side is what
  keeps an edit made against a stale view a quiet revision rather than a refusal, and a refusal
  needs a person where a revision does not.
- **An edit carries an envelope, because a revision is a capture.** It names the source and that
  source's own id, which is what makes a retried edit idempotent: a revision is matched for replay
  exactly as a capture is, so an edit resent after a lost response answers with the revision it
  already made instead of making a second one. An amendment needs no such match, writing the same
  payload twice being the same as writing it once. Matching *exactly* as a capture does means the
  payload is compared too: **an identity already claimed, by anything other than a revision of this
  item saying these same words, is refused** as `source-item-changed`. Every item claims one
  identity, a revision included, so a resend that changed its mind under an id it already spent is
  a caller's mistake rather than a replay — answering it with the earlier revision would drop the
  words it sent and call that success.
- A client may freely amend or discard a capture that core has not yet accepted. Immutability
  begins at the pool, and then only once the pool has been told the item is done with. Once a
  capture has been handed over for delivery it must be treated as accepted, even before a response
  arrives.
- **Both outcomes touch two items, and a revision owes two mirror writes.** The revision is new
  material; the item it came from is now processed, which takes it out of the queue, so its
  `modified_at` moves and a delta read that missed it would leave a client showing work that has
  gone. Its mirror record is unchanged in substance, `revisedInto` being derived and never
  mirrored, but the record carries a `modifiedAt` that verify compares.
- **An edit records the agent that made it**, as classification does. Only a person edits today,
  but that is a fact about what exists rather than a rule core enforces.
- **An amendment invalidates exactly the enrichment whose declared needs it changed.** An
  enrichment whose needs are untouched does not re-run, so editing the text beside a transcript
  leaves the transcript and the corrections made to it alone. *Nothing runs enrichment yet and the
  needs mechanism is unbuilt ([ADR 7](../adr/0007-enrichment-steps-declare-their-needs.md)); this
  binds the slice that builds it rather than describing anything observable today.*

### Classification

- The only axis of classification is **tags**: free text, with namespacing as convention
  (`project/fiction-a`, `kind/quote`) rather than structure.
- There is no item type and no project entity. Payload type is mechanical, derived from what
  arrived, and is not classification.
- A tag name is **trimmed and must carry at least one non-whitespace character**; nothing else is
  asked of it. Core normalises rather than a caller, because absorbing a tag the item already has
  is a comparison against what is stored — normalise anywhere else and `" kind/quote"` writes a
  second tag beside `"kind/quote"`. One that trims to nothing is refused; one a **capture**
  carried is dropped instead, since a whole capture is not lost over a stray tag.
- Every tag records **which agent added it** — a person, or the named provider whose suggestion
  was accepted. **Removing one records an agent too**: who classified is a
  fact about the pool, and core does not get to assume that only a person ever untags merely
  because only a person does today.
- Classifying an item does not remove it from the queue.
- **The pool answers which tags are in use**, each with the number of items carrying it, by
  **frecency** unless asked by name, on the terms of [lists a person picks from](http-v1.md#lists-a-person-picks-from). Not paginated
  and not narrowed by a prefix: the set is small, and a caller completing a tag holds the whole of it and filters that
  itself, which is what keeps completion working while the pool is out of reach. **Every item that
  exists is counted**, archived and revised alike. Tags do carry over to a revision, so a tag is
  counted once for the item it came from and once for the revision, which is correct: those are two
  items and both carry it. This is a
  reading of what classification has already produced, never a vocabulary: a tag no item carries
  does not exist, and nothing here constrains what may be written.
- **Each tag in use also says how many of its items are unprocessed**, so the
  queue can say what it holds under a tag and the feed what the pool does, from one reading. It is
  never read through a filter: a person may put any set of tags on a surface, including one no item
  carries all of, so the whole set is what they choose from.
- **Any item that exists may be classified**, including a processed one. Classification is not
  content, so nothing that seals a capture reaches it, and re-filing a note after sending it is an
  ordinary thing to want. That holds for an item a revision was made from: it is a real item in the
  feed carrying its own routing records, and a tag on it is read exactly where it was put. A revision still does not inherit a tag that arrives
  after it was made, being a separate capture.
- **Both halves are idempotent**. Adding a tag an item already carries leaves
  the attribution and time it has; removing one it does not carry changes nothing. Neither absorbed
  call appends an action or owes the mirror a write, because nothing changed. This is the opposite
  call to archiving's, and what separates them is what the caller supplies: an archive carries a
  reason, so a second one either overwrites what the first recorded or discards what the second was
  given. A tag's name is the whole of the request, and `by` is not something the caller chooses over
  again — so the first agent there stands, and a person's tag is not silently reattributed to the
  provider whose suggestion arrives after it.
- **A tag under `route/` may have an effect**
  ([ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)). The
  namespace is **reserved**: only a routing template may declare a trigger tag, and only under it.
  A tag under `route/` that no template declares is an ordinary tag and does nothing — the
  namespace marks where an effect *may* live, so nobody meets one by surprise, and it is not itself
  a decision.
- **Firing is on the tagging, not on the tag being present.** Adding the tag applies the template;
  the tag then stays on the item, saying why it went where it went. Nothing scans for items wearing
  one. So an absorbed re-tag fires nothing, a revision does not carry a trigger tag to fire,
  and a tag drained from a client's outbox fires when it arrives, by the same path any tag takes.
  **Untagging does not unroute**: the record exists, and it is cancelled where cancelling lives.
- **A trigger tag that filed an item cannot be taken off while what it filed still stands**. It
  sits among ordinary tags in the same chooser, one keystroke from being removed,
  and putting it back would file a **second copy** rather than undo the first — firing being on the
  tagging, and the tag having nothing to say about the record it already made. So the removal is
  refused for as long as a record from that template is on the item, pending or delivered. The way
  back from a decision is to **cancel** it, which removes the reservation and gives the tag with it;
  once nothing it filed stands, the tag is live again and files as it did the first time.
- **The same rule keeps a second firing off an item**: a tag arriving where that template already
  has a record on the item lands as ordinary classification and fires nothing. A person may have
  taken the template in the composer and tagged the item afterwards, which says why it went there
  and is not a second decision. Since nothing fires, **nothing the firing would need is checked**:
  a template that asks for an argument is not refused for lacking one on a tag that only
  classifies. The check that decides is the one inside the transaction, so a record withdrawn in
  between, or the tag taken off, sends the tag round again as one that fires: it is never written
  without a standing record or a firing. A refusal is decided there too, so a tag the item came to
  carry, or a decision made, while the firing was being worked out is absorbed or classifies rather
  than refused.
- **A source-supplied tag fires too.** Attribution could tell a person's tag from a source's, and
  deliberately is not used: a capture arriving from an inbox already tagged `route/research` and
  filing itself is the point rather than an accident of it. What it costs is that a system outside
  notemap can cause a delivery.
- **A trigger tag whose template cannot route is refused, not applied**. A route
  refused for anything but being unable to *reach* the destination means a stale or misconfigured
  template — one whose destination was deleted or retired, whose capability is no longer declared,
  or whose expanded arguments no longer fit — and that is the person's to go and fix. Since tagging
  is idempotent, a tag that filed nothing would be **spent** the moment it landed: re-applying it
  after the repair would be absorbed, and the item could never be filed by it again. So nothing is
  written at all, the tag included, and the refusal names the template and why. A destination that
  merely could not be reached is not this case: the reservation is made and the delivery waits it
  out, which is what the whole deferred model is for.
- **A capture's trigger tag is dropped rather than the capture refused**, on the rule this section
  already sets for a tag that trims to nothing: a whole capture is not lost over a tag, and there
  is nobody there to be told. Landing it would be worse than dropping it, for the reason above.
- **A trigger tag may carry values for its template's asked arguments**
  ([ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)), given
  beside it rather than written into it, so the tag is the same tag in use whatever it was given.
  A tag given nothing takes the template's defaults, and one that has none is refused, or dropped
  from a capture, as any trigger tag whose template cannot route. An absorbed re-tag ignores the
  values with everything else.

### Archive and purge

- **Archiving** hides an item from the queue without deleting it. The item stays in the feed and
  remains fully processable from the archive; archiving hides, and ends nothing.
- Archiving is always an explicit decision, and may carry a reason. **Unarchiving is likewise an
  explicit action**: an archived item returns to the queue, at its
  unchanged position, since archiving never moved it.
- **The archive excludes nothing**: every archived item is in it, revised or
  routed alike. It holds one axis, which is the one archiving acts on. The queue's exclusions
  say what is not worth working on now; the archive is not a work list but the record of what was
  set aside, and an item dropped from it for having a revision would be reachable from the feed
  alone. So an archived item a revision was made from sits in the archive while that revision sits
  in the queue — two items, one of which says which it is, since `revisedInto` is read off the item
  wherever it appears.
- **Purge** is the only destructive operation, and is not built. It removes one item, its
  enrichment, its routing records, its mirror files and its assets — an asset only when no remaining
  item references it, and the blob beneath it only when no remaining asset does.
- **Purge takes one item and no more**. A revision made from the purged item
  is a capture in its own right, which may since have been tagged, routed and revised again, so
  taking it along would destroy work nobody asked to lose. Its `revisionOf` is left pointing at the
  tombstone ([ADR 4](../adr/0004-purge-leaves-a-minimal-tombstone.md)), which is enough to say the
  thing it came from was purged.
- **Core does not warn, and does not refuse an entangled item.** Every fact a person needs before
  purging rides on the item already — `revisedInto`, and the routing summary saying how many places
  it reached — so a shell can say what will be left behind and what will not, in its own words.
  Making core refuse without an acknowledgement would put interface policy in the one place that
  holds none.
- **A job's subject may outlive the item it names**. Removing an item's mirror files is work about an item that no longer
  exists, so purge deletes the item's outstanding jobs explicitly and enqueues a mirror-removal
  job carrying the bare id. The alternative — deleting the files outside the transaction — leaves
  a failed unlink with nothing recording that removal is owed and nothing retrying, while purge
  reports success; for the one destructive operation that is the wrong trade
  ([ADR 4](../adr/0004-purge-leaves-a-minimal-tombstone.md)). The store therefore places no
  foreign key on a job's subject, following the action log, which already carries a subject
  without one for the same reason. A subject says **what kind of thing** it names as well as which
  one ([ADR 18](../adr/0018-a-jobs-subject-names-what-it-is-about.md)), so mirror removal naming a
  departed item is an ordinary consequence of subjects naming things that may be gone.
- **Purge finds an item's jobs by the item each one concerns**, which is not always the thing its
  subject names. A delivery job's subject is a routing record, so deleting an
  item's outstanding work by subject would walk straight past the deliveries of it — leaving jobs
  pointed at records that were about to cascade away. Every job carries the item it concerns beside
  its subject, resolved when it was enqueued, and that is what purge deletes on.
- **An asset's reference is taken when the capture referencing it commits**, not when its bytes
  are stored. A client that uploads and then crashes leaves an unreferenced
  asset, which is wasted space, rather than a reference to a capture that never arrived, which
  would keep content alive forever. Unreferenced assets are swept after a grace window long
  enough that "just stored" is never mistaken for "abandoned".
- **An asset's id is the uploader's**
  ([ADR 22](../adr/0022-the-uploader-mints-the-asset-id.md)), as a capture's is. Storing under an id
  the pool already holds answers that asset where the blob, the filename and the media type all
  agree, and is refused otherwise: all three, because an asset is a named reference and the name
  and media type are both served back. This is what lets a capture with an attachment be written
  whole before its bytes move, and what makes an upload idempotent.
- **Which assets exist is pool state**
  ([ADR 16](../adr/0016-the-asset-registry-is-pool-state.md)). An asset — its id, filename, media
  type, blob hash and size — is held by the store beside the item references that count it, so
  releasing one moves both counts in a single transaction and the reference is enforced rather
  than merely observed. The port beneath it is a **blob store** keyed by hash, which knows
  nothing about names. The store can therefore name the sweep's real subject: an asset no item
  *ever* referenced, because its capture never arrived.
- **A picture's dimensions are read from its bytes**
  ([ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md)). Storing an asset whose media type is `image/*` copies the first 512 KiB
  aside as the bytes go to the blob store, and the asset carries `dimensions: { width, height }`
  read from them, a JPEG's EXIF orientation applied so they are the picture's as it is drawn;
  absent where the bytes could not say, and for a HEIC or an AVIF, whose turn is not read. They are
  not compared by the conflict check, since equal blobs agree on them, and an upload repeated for
  an asset held without them measures it. Nothing measures a picture already held: a rebuild
  measures each as it stores it again, and otherwise one held without them stays so. They change
  nothing an item is: measuring touches no item and logs no action, and the mirror's record leaves
  them out.
- **The sweep's grace window is configuration core is given**, beside the retry policy, and for
  the same reason: it is an operational knob, not a rule core invents. A sweep with no grace
  takes an asset whose capture is in flight, since "referenced" and "about to be referenced"
  look identical to a sweep running at the wrong instant — `git gc`'s reasoning for
  `gc.pruneExpire`.
- **Sweeping appends one action, storing and reclaiming append none.** An asset before its
  capture belongs to no item, and the capture that references it is the event worth tracing; a
  sweep is the opposite, and appends a single `assets-released` per run — by agent `notemap`,
  since nobody asked for it — naming the assets it released rather than one action per asset. A
  sweep collecting four hundred orphans must not bury the log it shares with captures. A reclaim
  deletes bytes nothing names, which no item and no person ever saw.
- **The sweep releases assets; the reclaim takes blobs**
  ([ADR 58](../adr/0058-a-reclaim-walks-the-blob-store-and-a-naming-transaction-checks-its-blob.md)).
  Bytes are written before the transaction that names them, so a blob deleted after a commit could
  be one an upload of the same bytes had just named. The sweep deletes no bytes;
  `maintenance.reclaimUnnamedBlobs` lists the blob store and passes over, without the write lock,
  each blob put within the sweep's grace window or named by an asset or a routing record's
  output. The rest it asks about again in a transaction of its own — named, and when it was last
  put — and deletes there if nothing names it and it is still old. It takes what the sweep
  released, a blob a crash or a refused upload left behind, and an output whose route was refused
  or whose lease was lost.
- **A transaction that names a blob checks it is there.** An asset's insert and a landing that
  keeps an output each confirm, under the write lock, that the blob still exists. The bytes are
  consumed by then: an upload finding its blob gone is refused as **`blob-reclaimed`**, the one
  asset refusal that is not a no — sending the same bytes again stores them — and a landing
  finding its output gone is recorded without it and says why, as for an output that could not be
  written. Putting bytes already held refreshes when they were last put, and the reclaim reads that
  again under the lock, so a re-upload of old orphaned bytes is passed over unless the refresh
  lands between that read and the delete.
- **A blob's age is the blob store's**, on the wall clock, and the reclaim compares it with the
  pool's clock. They are the same clock in a running host.
- **A driver's own debris is not a blob.** A temporary file left by a killed write is not listed,
  and nothing reclaims it.
- Purge leaves a record of the identity and time of the deletion, and nothing else, so that
  anything holding a copy learns it is gone. That record is itself removed after a retention
  window.
- **Purge does not clear the action log by default**. The pool is private
  and local-first, so the log is already the user's own; erasing the trace of what happened is
  a separate wish from erasing the material. Clearing a purged item's log entries, or the whole
  log, is offered as its own operation.
- Purge does not reach material already delivered to a destination. Where routing records
  exist, the user is told specifically what may still exist elsewhere before the purge
  proceeds. **Core does not enforce that warning**: it exposes an item's
  routing records, and the host or client asks. Core is a primitive API; a confirmation ritual
  is interface policy and belongs where the interface is.
- **A delivery whose item is purged carries nothing out and records nothing.** The routing record
  is item state and dies with the item, which is what purge does to routing records. Every delivery
  is a job: one whose item is gone finds nothing to carry out, and a landing whose record is gone
  appends nothing.

### A batch

- **`batch(batch, items, action)` does one of `tag`, `untag`, `archive`, `unarchive` or `mark` to
  many items**, through the same operation a single item takes, in the order the ids were first named
  and each id once ([ADR 84](../adr/0084-the-pool-runs-a-batch-item-by-item.md)). It is not
  atomic. Each item lands or is refused on its own, and a batch that stops halfway has done half.
  Sending it again does the rest.
- **A batch is a person's**, as an archive is. A tag's arguments are the same for every item, and a
  mark's place and note.
- **Each item answers one outcome**: `tagged`, `untagged`, `archived`, `unarchived`, `skipped`,
  `reserved` or `manual` with its record, or `refused` with the refusal its own operation gave. Every outcome
  but `refused` carries the item as it now stands.
- **`skipped` is an item already as asked, or one a trigger tag reserved nothing on.** It already
  carried the tag, or did not carry it, or was archived already, or was not archived.
  `already-archived` on an archive and `not-archived` on an unarchive are skipped rather than
  refused. A trigger tag that landed without firing, because its template had already filed the
  item, is skipped too, though the tag was written.
- **`reserved` is the record this batch's trigger tag holds pending on the item**: the one the tag
  fired, or, sent again with the tag already carried, the pending record whose `applied` carries
  this batch. A reservation an earlier tag made is not the batch's, and that item is skipped. One
  already delivered is skipped too.
- **`manual` is the Manual mark this batch made on the item**: the one it made now, or, sent again,
  the one whose record carries this batch. A batch never marks an item twice: one that another
  Manual mark already holds is skipped. The check and the mark are one transaction. A single
  `markProcessed` refuses an item already marked, `already-marked`, by the same check.
- **How many ids a batch carries is the host's to limit**, as is cancelling a batch's
  reservations, which is `cancelDelivery` once per record.

### The queue

- The queue presents the items that are unprocessed, ordered by capture time. Unprocessed is the
  whole of it: an archived item, a routed one and one that has been revised are all processed, and
  each is excluded by the same clause rather than by a list of exceptions.
- **Which end the queue starts from is the reader's**, oldest first by default. What a client
  shows first is interface policy, and core imposes none. A person clearing a backlog may reasonably want the
  newest captures first, and refusing them buys the domain nothing. What makes it a queue is the
  **key**, and that the queue drains.
- **The key is capture time**, the same one the feed uses, so the queue, the feed and the archive
  are one ordering read three ways. Nothing an item undergoes moves it: not classification,
  routing, archiving or enrichment, and not editing either. A revision is a new capture, and
  arrives at the newest end by its own time. `content_updated_at` is a record of when content last changed, read by the mirror's
  rendering and by any surface that wants to say so, and orders nothing.
- A third timestamp, `modified_at`, records the last change of any kind — content or state —
  and exists for sync delta reads only ([sync.md](sync.md)). It never affects ordering.
- **The feed, the queue and the archive may each be read through a filter**: a
  set of tags, every one of which an item must carry to be read. It is a condition a reader adds
  and not what makes the surface — the queue is still every unprocessed item, and a filter on it
  answers the unprocessed items carrying the tags. Each tag is trimmed as tagging trims, the same
  tag named twice is one, and a tag that trims to nothing is refused as `tag-invalid`; a tag no
  item carries is an empty read rather than a refusal, a filter being a question and not a claim
  that the tag exists. The key and the position are the surface's own, so a filtered read pages
  on the same terms and a position continues from where it names whatever the filter.
- **The filter also takes words** ([ADR 70](../adr/0070-a-filter-may-name-words.md)), on the feed, the queue and the
  archive. An item's words are every string its payload's content holds and its attachments'
  filenames; they and the filter's are folded alike — lower-cased, accents dropped, a final sigma
  made medial, every run of whitespace, `-` and `_` made one space — and the filter's split into terms, every one of which
  must appear somewhere in the item's, inside a word too. Blank words are no filter, and over 200 UTF-16 code units of them, as sent, is refused as
  `words-too-long`. Nothing is ranked: the key and the position are the surface's own. The store
  holds each item's folded words beside it, written with the item, and answers the condition
  behind its port; the fold is one function, `@notemap/text`'s, which the client applies over its
  cache by the same rule.
- **The feed's filter also takes states, destinations and sources**. A state is
  `unprocessed`, `routed` (holding a routing record, pending included and withdrawn not), `archived` or `revised`
  (something was revised from it), on the same clauses that make an item processed. A destination
  is matched by any routing record naming it, pending included and withdrawn not; a source by the source an item was
  captured through. Within each kind any one named is enough, since one item can be both routed
  and archived and "routed or archived" is the useful question; tags stay every one of. The kinds
  named all hold at once. A destination or source nothing names is an empty read, on the terms an
  unknown tag is. `unprocessed` on the feed reads the queue's items in the feed's key and order,
  and that is allowed. The queue and the archive take tags and sources, a source being as good a question of a work list as a tag; a state on either would
  restate or contradict the surface, and a destination on the queue could match nothing.
- An item is **processed** when it has been routed, archived or revised. Being **marked processed
  by hand** — the user carried its content onward themselves — is routing: it appends a routing
  record whose destination is the user. Passing over an item changes nothing and is a skip.
- **A Manual mark says where the item went**, its place, and an optional note. The place is a
  destination (`{ destination }`), words of the person's own (`{ words }`), or absent, which is by
  hand. Naming a destination delivers nothing to it. A destination that does not exist is refused
  with `unknown-destination`, and a retired one with `destination-retired`. An item that already
  holds a Manual mark is refused with `already-marked`: a mark is changed by amending it. A mark naming a
  destination counts for it wherever a record naming it would: the destination filter, the
  item's routing summary (`{ kind: "user", destination }`), the destination's frecency, and the
  refusal to delete it. It is not one of the destination's remembered places, which are only what
  a capability's arguments held. The mark's `routed` entry carries `target: user` with the place
  and the note, so the log keeps what a mark said when it was made.
- **`markWords`** answers the words earlier marks gave, each with its uses and the last of them,
  by frecency unless asked by name. Words that fold alike are one entry, said as the spelling most
  marks used, counting the uses of every spelling.
- **A mark is amended**, `amendMark(record, mark)`: its place and note are replaced, and
  `mark-amended` is appended with the new values and what it said before as `was`. A record that
  is not a Manual mark is refused with `not-a-mark`, and an unknown one with `no-such-record`. The
  place is checked as a new mark's is, except that a destination the mark already named may be
  kept after it was retired. Amending changes nothing an item's routing decides beyond what the
  summary names, and **cancel** still takes the mark back. The mirror is owed the item.
- **It is the decision that processes an item, not the arrival**. A routing
  record exists from the moment a person routes, so an item leaves the queue even when its
  delivery is still pending, and returns to it if that delivery is abandoned
  ([ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)). Otherwise the queue
  would report on whether a destination happened to be reachable rather than on what has been
  decided.
- **Processed is derived**: archived, holding at least one routing record that stands, or holding
  at least one revision. Nothing else decides it, and no operation sets it; the routing log is
  authoritative about deliveries, and the state follows from it. A store may hold the result so the
  queue pages on an index, provided it works it out again from those facts on every write that can
  change them: the SQLite store does, as it does processed at
  ([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)).
- **Keyset pagination is sound although the queue reorders under the reader**.
  The feed gets this for free, its order never changing; the queue's does, which is the point.
  Nothing moves an item within the queue, the key being capture time, so the only events are arrivals and removals. An arrival, whether a capture or a revision, carries a capture
  time of *now* and lands ahead of a reader walking oldest-first. A removal, whether routing,
  archiving or being revised, hides an item a reader who had not reached it was never meant to
  see. Neither can make a page skip a row or repeat one.
- **An item returned to the queue behind a reader is seen on that reader's next pass, not this
  one**. Returning is a third kind of event, neither a move nor a removal: it
  puts an item back at the capture time it left with, which may be behind a reader who has already
  paged past that position, and the rest of that reader's walk will not carry it. Unarchiving is
  one such event and an abandoned or cancelled delivery is another. A fresh read always shows it,
  and a queue is a work list rather than a stream: an item that has just come back is not urgent.
- Core holds no position in the queue. Reads are ordered and paginated, continuing from a
  **position** the caller hands back — the sort key of the last row it saw
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)). Where processing has got to is the
  caller's concern, and a position is not it.

### Enrichment

**Not built.** Nothing runs enrichment, so no suggestion or artifact exists yet.

- Enrichment produces **suggestions** — proposals that mean nothing until accepted or rejected —
  and **artifacts**, durable outputs such as a transcript that stand on their own and are never
  accepted or rejected. Correcting an artifact is not an edit of the capture and produces no
  revision. Enrichments are unordered and may run concurrently.
- Enrichment never mutates a capture. Its output sits beside the item, attributed to the agent
  that produced it.
- **Accepting a suggestion writes real state carrying its attribution.** Rejecting one is
  recorded, because a rejection is the only signal distinguishing a suggester that is wrong from
  one that is ignored.
- Removing an accepted tag deletes it. A later re-suggestion arrives as a new pending
  suggestion rather than silently reappearing.
- Each enrichment declares what it needs. An enrichment runs when its needs are satisfied, and its
  state is always one of: **unavailable** (no provider configured), **not applicable** (not
  requested, or its inputs will never exist), **pending**, **running**, **failed** (will be tried
  again), **abandoned** (will not) or **done**.
  These are distinguishable from outside, so a client can always say whether anything is coming.
- **Retrying is bounded**. A failing enrichment is retried with backoff up
  to a limit, after which it is **abandoned** and stops being claimed. A worker may also report a
  failure as not worth retrying — a provider rejecting a file that is not audio will reject it
  identically five times — and that abandons it immediately. Without a terminus, an item could
  never answer "is anything still coming?", which is the question the state list exists to
  answer.
- **A failure is visible, not just recorded.** The failing state carries what went wrong and how
  many attempts have been made; the change bumps the item's `modified_at`, so a syncing client
  learns about it without polling every item; and every **failed** attempt is an entry in the
  action log ([ADR 12](../adr/0012-core-keeps-an-append-only-action-log.md)) — a successful one is
  not, per [the action log](#the-action-log). Core additionally exposes
  everything currently abandoned as one readable surface, so a client can show "three things
  need you" without walking the pool. **An abandoned enrichment records when it was abandoned**:
  that surface is a list a person works through, and a list with no order is
  one they cannot resume, so `abandonedAt` is what it is ordered and paginated by
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)).
- **That surface covers work, not only enrichment**. Mirroring and delivery are jobs like any
  other, and a job that cannot succeed needs the same visibility, so every job kind reports an
  outcome and the surface is one list of abandoned **work**. A client answers "what needs me" with
  one read rather than merging several, and a new job kind adds no list. A row is keyed by its
  job's subject, which is not always an item
  ([ADR 18](../adr/0018-a-jobs-subject-names-what-it-is-about.md)) — so a row **also carries the
  item it concerns**, resolved by the store, because a person working this list needs to know which
  capture is stuck and the one-read promise is the whole point of the surface.
- **An outcome the job cannot have produced is refused**, rather than being read
  as a plain success. A pointer reported for a mirror write means a host has confused two pieces
  of work, and the outcome that would be dropped is the one the work
  existed to produce. The lease is left held and the job untouched, so the report can be made again.
- **Mirror work retries differently, and deliberately**. Bounded retry exists
  so an item can answer "is anything still coming?", and for enrichment the answer may honestly
  be no. For mirroring it is always yes: the material exists and is unmirrored, and giving up
  does not change that. A retryable mirror failure — an offline folder, a full disk — therefore
  retries indefinitely with capped backoff, while a non-retryable one — a renderer that throws —
  is abandoned on the first attempt, since it will fail identically forever.
- **An abandoned enrichment can be requested again by hand**, which resets its attempts. Giving
  up is core's decision about automatic work, never a refusal to try when asked.
- **Notemap is its own agent for the work it drives**. Every action carries
  the agent who performed it, and an attempt at a job nobody asked for — a mirror write that
  failed, work given up on — belongs to no person, provider or source. `Agent` therefore has a
  `notemap` variant, used for that and nothing else: a tag, an artifact or a suggestion is always
  somebody's.
- Backoff timing and the attempt limit are **configuration data core is given**, not policy core
  invents, consistent with core taking configuration as data but never sourcing it.
- Whether an enrichment runs automatically or must be requested is policy attached **per intake
  source** — a recording from a voice-memo source may transcribe automatically while an
  arbitrary uploaded file requires an explicit request. Where that policy is written is open, beyond
  that it is pool state and not configuration
  ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)).
- Enrichment may be re-run at any time and is never destructive: a new artifact appears beside
  the old one, attributed to its own producer.
- An item is fully processable while enrichment is pending, unavailable or failed. Capture never
  waits on enrichment.
- Work in progress survives a crash: an interrupted enrichment becomes eligible again rather than
  being lost or duplicated.

### Routing

- **Routing delivers a copy.** The item stays in the feed; nothing is moved or emptied.
- An item may be routed more than once and to more than one destination. Each delivery appends
  a record of the destination, the time, and a best-effort pointer to where it landed.
- A pointer may become stale. It records where an item once went, not a guarantee of where it
  is.
- **An item carries a summary of where it has been**: how many records it
  holds, how many of those are still pending, and the distinct places they name — a destination
  by id, or the user. Present only where a record exists, and **derived rather than stored**,
  which is the treatment `revisedInto` already gets and for the same reason: the routing log is
  authoritative and a second copy is one that can one day disagree. It is on the item because a
  surface reads a page of them and cannot ask per row — without it a feed can say an item was
  archived and cannot say it was routed. The records themselves are still read one item at a
  time: a capability, arguments and a pointer are an item's detail, not a row's. It also names the
  **templates whose records stand**, distinct and in the same
  order. A trigger tag cannot come off while what it filed stands
  ([classification](#classification)), and a row drawing the tag has to know that without reading
  the records — so the one fact that refusal turns on rides on the item as the places do.
- **A destination declares its capabilities**. Each capability names one
  thing that destination can do, the payload types it accepts for it, and a schema for the
  arguments a delivery must supply. A delivery names a capability and supplies arguments; core
  refuses one the destination has not declared, or a payload type it does not accept, rather
  than approximating.
- **Core holds no list of capabilities.** A fixed set — create, append, place — is
  filesystem-shaped, and a board, a webhook or a Micropub endpoint does not
  decompose into it. Capability names and argument shapes belong to the adapter, the way payload
  types already do, so a new kind of destination needs no change in core.
- **A destination is pool state**
  ([ADR 20](../adr/0020-destinations-are-pool-state.md)). One is a row: a minted id, a name a person
  can change, a **kind**, that kind's settings, and whether it is retired. A routing record's
  `destination` names a row the pool holds, not a paragraph in a file a person could delete. Creating, editing, retiring and deleting one are
  operations like any other, and each appends to the action log.
- **A kind publishes the schema for its settings**, and core validates against it and refuses with
  facts — the same arrangement as a capability's arguments schema, one level up. Core holds no list of
  kinds, so a new kind of destination still needs no change in core. The host registers **one
  adapter per kind**, not one per destination
  ([ADR 8](../adr/0008-adapters-are-in-process-and-wired-by-the-host.md)): the destination is
  handed to the adapter with the delivery, and there is no per-destination instance to build,
  cache or invalidate. An edit takes effect on the next call.
- **A kind says how a person knows it**, so a shell names no kind. Beside its name and its settings
  schema, every kind declares a **label**, what a person knows it by; a **unit**, what one delivery
  leaves there, singular and in lower case; and a **form**, one of `folder`, `remote-folder`,
  `board` and `bookmarks`
  ([ADR 86](../adr/0086-a-kind-says-which-form-it-takes-from-a-closed-list.md)). Core holds the
  list of forms and exports it as `DESTINATION_FORMS`. It is closed, so a shell can draw every
  form, and it names a shape rather than a look: which icon a form gets is the shell's to say. A new kind takes
  a form already on the list, or adds one to core and to every shell's map in the same change.

  | Kind | Label | Unit | Form |
  | --- | --- | --- | --- |
  | `filesystem` | markdown folder | file | `folder` |
  | `webdav` | webdav | file | `remote-folder` |
  | `arena` | are.na | block | `board` |
  | `karakeep` | karakeep | bookmark | `bookmarks` |
- **Name and settings change together or not at all** — one `edit`, one transaction, one entry per
  half that actually differs. Two operations would leave a shell that sends both with an edit
  half-applied, and a save that changed nothing appending that it had.
- **A destination is retired, not removed** — reversibly, which stops it being offered for new
  routing and disturbs nothing already decided. Deletion is refused for any destination a routing
  record has ever named, and allowed for one none has, so a mistyped destination need not become
  permanent furniture while a used one can never stop resolving. Renaming is free, because a record
  names the id.
- **A destination the running code cannot make sense of is reported, never dropped** — a kind no
  adapter is registered for, or settings that no longer satisfy that kind's schema, is **unusable**
  with a reason, beside described and undescribable. Routing to it is refused. The row is left
  exactly as it is, because the code that understood it may come back and the person who wrote it
  cannot reach the row to fix it otherwise.
- **An adapter may declare a destination unusable itself**, by throwing
  `Unusable` from `describe()` or from `candidates()`, and core reports it on exactly the terms
  above. The two checks core makes — a kind nothing speaks, settings that fail the kind's schema —
  are the ones core can make from the outside, and they are not all of them: a filesystem root
  pointed at the daemon's own state satisfies every schema there is and is still a destination
  nothing should be delivered to. Without this an adapter's only way to say so is a throw, which
  core has to read as merely unreachable — a destination that will come back — and retry forever.
  A kind that throws anything else is unreachable.
- **A deferred delivery resolves its destination when it runs**, not when the decision was made: a
  root corrected after a failure is why the retry succeeds. A destination that has become unusable
  is proof that nothing was delivered, so the job retries on the same terms as `unreachable` and is
  eventually abandoned, handing the decision back.
- **Retiring a destination does not touch a delivery already decided.** A reservation still lands;
  what retirement stops is the next decision.
- **Routing records a decision; delivery carries it out**
  ([ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)). Most destinations are remote and unreachable for ordinary reasons, and a decision that evaporates
  because a server was restarting is one the person has to remember to make again.
- A routing record is minted as a **reservation** the moment the decision is made, with a
  **delivery job** due the **undo window** later
  ([ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)). Nothing is
  attempted inline on any path. The call answers the pending record and `until`, when the window
  closes; delivered resolves the reservation and fills in the pointer, and a destination that
  refuses removes it, both when the job runs. A window of `0` makes the job due at once. The window
  is host configuration beside the trigger window, and shorter: a person is looking.
- **A record's time is when the decision was made**, not when the bytes arrived. The two may be
  days apart at the extreme. The decision is what the record exists to remember, and it is what orders an item's
  records; where a delivery landed is what the pointer is for. A destination's own idea of when it
  received something is not kept, since no reader was found for it that the pointer does not serve.
- **A record remembers the arguments the delivery supplied**, beside the destination and the
  capability. A delivery is carried out later and assembled from the record alone, and a
  reservation that could not say what it was pointed at would be a decision nothing could act on.
- **Core imposes no timeout on describing the destination**, the one check a route makes that may
  go to it. The caller bounds it with the `AbortSignal`.
- **The reservation and its job are durable before any attempt begins**, so a route call has no
  outcome it cannot know, and a host dying mid-attempt leaves a lease that lapses, read on the terms
  below.
- **Retry is keyed on evidence, not on failure**
  ([ADR 41](../adr/0041-a-delivery-that-cannot-be-confirmed-may-duplicate.md)). `unreachable` means
  the adapter **could not confirm** that anything was delivered, so the job is retried with backoff.
  Whether a retry can duplicate is then **each kind's own promise**, made where it is enforced and
  stated in that kind's README: both file kinds keep the strong one — a retry cannot duplicate,
  by a digest in an asset's filename or, for assets placed alone, by a name walked to the same
  bytes, by `EEXIST` and by `PUT If-None-Match: *` — and a kind whose
  protocol offers no conditional create and no idempotency key says instead that it may, and names
  the window. `rejected` is proof that the destination was reached and refused, so it is abandoned
  on the first attempt — the same call enrichment makes for a failure reported as not worth
  retrying. A lease that expired with no outcome reported is **no evidence at all**, and is
  abandoned rather than retried: a delivery is not idempotent, the domain cannot tell a retry from a
  genuine second delivery, and the cost of guessing wrong is a duplicate nobody can detect.
- **A delivery's lease is released only unused**. Releasing hands the job back
  as though nobody had claimed it, and a delivery nobody has tried leaves its item amendable in
  place ([ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md)). So a
  host releases a delivery lease only where it has not asked for the delivery under it; one it has
  asked for is completed with an outcome, `unreachable` where it cannot say more.
  A host running a batch of work — deliveries and mirror jobs alike — performs the jobs in turn.
  It releases the leases it has not reached when the batch stops on a throw, being
  unused, which a single host can hit: left held, they lapse and its own next claim ends them as
  vanished. It also extends each lease to its full length just before its own attempt, which
  guards against another claimer on the same pool reclaiming a lease that lapsed while the batch
  was still on the jobs ahead of it; a lapsed lease nobody has reclaimed is still its holder's.
- **An edit arriving inside the window amends.** A reservation nothing has tried does not seal a
  capture ([ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md)), so the delivery carries the edited words when it runs.
- **Delivery retries are bounded**, unlike mirror work. Mirroring retries forever because giving up
  does not change the fact that material is unmirrored. Giving up on a delivery does change
  something: it hands the decision back, so the person can repair their configuration or route
  somewhere else.
- **A job's first attempt is the first attempt**, numbered from zero, and the bound counts every
  one. What `maxAttempts` limits is the number of times a destination is handed one item's material,
  which for something that cannot be repeated safely is the number worth bounding. So the count a
  person reads on the abandoned surface is the count that was made.
- **Every failed attempt at a delivery appends the same kind of entry**, `delivery-failed`, numbered
  in one sequence and saying whether the pool will try again: `attempt`, `failure`, and `retrying`,
  true until it gives up, so a reader never has to infer it from a code. Entries written before
  `retrying` existed do not carry it. A person reading an item's history is reading one run of
  attempts on one destination; splitting it by which side of the queue it happened on would be
  recording an implementation detail as though it were a fact about the item. Giving up appends
  `work-abandoned` beside the last of them, which is what every kind of work lands on, naming the
  destination and template as they do.
- **An abandoned or cancelled reservation is removed, and the item resurfaces in the queue** at its
  unchanged content time. This is not a second exception to the append-only rule: the routing log
  is append-only, and a reservation is not in it yet. A record joins the log when its delivery
  lands, so a record that is not pending means bytes reached somewhere. Removing one that never
  delivered erases no fact.
- A person may **cancel a pending delivery** before it resolves, by the same path, and is answered
  the item as it now stands. The record is removed, so `delivery-cancelled` carries the
  `destination` and `capability` it was going to, as `routed` does.
- **A mark made by hand is cancelled by the same path**. `markProcessed`
  writes a record born delivered, and a delivered record is otherwise not cancellable — but
  nothing reached anywhere, so there is nothing that already happened to leave standing. Cancelling
  it removes the record, returns the item to the queue, appends `delivery-cancelled` with
  `target: user`, and owes the mirror the item, which a reservation never does: the mark was
  mirrored when it was made.
- **A delivered record may be withdrawn**
  ([ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md)), where a person says what it
  delivered no longer stands. The record stays and gains `withdrawnAt`, so the routing log loses no
  fact; `delivery-withdrawn` is appended, naming the destination and capability. A withdrawn record
  counts for nothing an item's routing decides: not processed, not processed at, not the `routed`
  state or the destination filter, not the item's routing summary, not a destination's remembered
  places or a template's fired count, not whether a template already applied, and not sealing. So
  the item returns to the queue, and an edit amends it in place unless something else seals it.
  Only a delivered record naming a destination is withdrawn; a pending one or a mark by hand is
  refused, being cancelled instead, as is one already withdrawn. The mirror is owed the item.
- **A withdrawn record's trigger tag comes off with it**, on the terms a cancelled reservation's
  does, so applying the tag again routes again.
- **A withdrawn record is reinstated by the same path**, appending `delivery-reinstated`, and refused once
  the item has been edited since the withdrawal, in the same millisecond included: the record would
  come back naming words the item no longer holds, against an item that was edited in place while it
  held them. It is refused as `superseded` where the template that made it has a decision standing
  on the item again — the tag applied once more since the withdrawal — since two standing decisions
  from one template are two copies in somebody's vault. Reinstating puts the
  trigger tag back where the item no longer holds it, **without firing** its template, since the
  delivery the template would make is the one being put back.
- **Core never asks a destination whether a record's delivery is still there.** A destination
  may answer it (`locate`), and a host may ask before withdrawing; a withdrawal never depends on
  the answer, since a file still being there says nothing of what is in it.
- **A failed delivery is nonetheless recorded**, so a destination failing silently and
  repeatedly is visible rather than invisible. The routing log says where an item went; a
  failed attempt is one kind of entry in the action log
  ([ADR 12](../adr/0012-core-keeps-an-append-only-action-log.md)), not a separate log of its
  own. Abandonment reaches the same surface as every other job kind — see
  [enrichment](#enrichment) — and an unknown outcome is distinguished there by its failure code, so
  a host can warn that material may already have arrived before offering to route again. Core does
  not enforce that warning, on the same terms as the warning before purging a routed item.
- **A delivery carries everything durable about the item**, and the adapter reaches back for
  nothing: the payload, the tags with their attribution, the capture and content times, the source,
  the artifacts, and every asset the payload and artifacts reference, resolved and openable as a
  stream. It carries neither prior routing records — where else an item went is another
  destination's business — nor pending suggestions, which are regenerable and meaningless
  undecided. It also carries which attempt it is, from 1: past the first, what a
  destination already holds may be this delivery's own earlier write, and only the adapter can
  look.
- **The delivery is not the mirror record**, although the two carry nearly the same material. The
  mirror record's contract is that a pool can be rebuilt from it
  ([ADR 15](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md)); a change
  made to serve rebuild would otherwise ripple into every destination adapter, and it carries
  `modifiedAt`, which no destination can use.
- **Asset bytes reach an adapter as a stream it is handed, never as a store it reaches into.** An
  asset id resolves to a blob only through pool state
  ([ADR 16](../adr/0016-the-asset-registry-is-pool-state.md)), so an adapter given a blob store
  could not resolve a reference and one given the pool store could read everything. Core resolves,
  and the adapter receives each asset with its filename and a lazy opener — so a capability that
  wants no bytes reads none, and a long recording is never buffered.
- **Which assets share a filename within one capture is the adapter's problem**, as destination
  layout is, for the same reason a blob's path is the blob driver's.
- **A destination may reshape an item on its way out, and never reshapes the item**
  ([ADR 19](../adr/0019-a-destination-converts-and-the-delivery-records-what-went.md)).
  Templates and format conversion — including a local model rewriting a loose capture into a list
  entry — happen inside the delivery, where the dialect already lives. Amending the capture into
  the destination's shape first is not an option: one item may go to three destinations in three
  dialects, so the last to route would win and the original would be gone.
- **A conversion is named by an argument the kind publishes**
  ([ADR 61](../adr/0061-a-conversion-is-a-named-argument-a-kind-publishes.md)). A delivery asks
  for a shape the way it asks for front matter: through an argument in the capability's
  `argumentsSchema`, whose `enum` is the whole of what the kind offers. Core validates membership
  and learns none of the names. The markdown kinds publish `conversion` (`block`, `list-item`,
  `task`) on every capability that writes a note. `block` is the default, and what a record
  without the argument means. The other two write one list item: the first line of the capture's first prose
  as the item, the rest of the rendering indented beneath it with no blank lines, the hashtags at
  the end of the item's own line, and no front matter. A divider is dropped, and a block that
  would run into the one above it without a blank line keeps one, loosening that list rather
  than changing what the capture says. A `task` with nothing on its own line is `rejected`, since
  `- [ ]` alone is not a task. An item landing straight after a bullet list takes that list's
  bullet and joins it. A conversion shapes a **fragment**. One that writes a whole file is not
  part of this.
- **An append lands first or last**, under the heading it names or in the whole note where it names
  none. The markdown kinds publish `at` (`first`, `last`) beside `heading` on `append` and
  `create-or-append`. `last` is the default, and what a record without the argument means.
  - **Last** goes at the end of the heading's section, past any deeper heading in it, or at the end
    of the note. A list item landing straight after a list of its own sort, bullet or numbered,
    joins it.
  - **First under a heading** goes straight under the heading line, unless the fragment is one list
    and the section has a list of the same sort before any deeper heading. Then it opens that list,
    below whatever prose introduces the section, at the list's own indent.
  - **First with no heading** goes at the top of the note, joining a list only where the note opens
    with one.
  - Joining a list takes its bullet and keeps it tight or loose as it was.
  - **A heading the note does not have is written** at the end of the note, as `##`, with the
    fragment under it, first and last alike. So is a note that is not there.
  - **The note's frontmatter is set aside before it is read**: a `---` block opening the note is
    never a heading to file under or to be offered, and first with no heading goes below it.
  - The note is parsed to find the place, and the fragment is spliced into the text as it was
    written. Nothing else in the note is rewritten.
- **A delivery may carry its own content, and the reservation holds it**
  ([ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md)). A routing request may supply the
  words this one delivery carries in place of the capture's. Core checks them against the item's
  payload type's own `contentSchema` — the identical check a capture gets, refused as
  `content-invalid` with issues — and substitutes them into the payload it hands the adapter. The
  item is untouched, so one capture reaches two destinations in two wordings and neither overwrites
  the other. Absent content means the item's own words; there is no flag, and the presence is the
  fact.
- **A rewrite is refused where an edit is forgiven, and the difference is the schema.** An item
  whose payload type the running config no longer names is refused as `unknown-payload-type` — but
  only where a request carries content, since nothing else on this path reads that schema. Editing
  such an item is deliberately allowed through unchecked, because an edit keeps the type the pool
  already holds and there is nothing to check it against. A rewrite cannot have that: the whole of
  what it promises is the identical check a capture gets, so where that check cannot run, the
  delivery is refused rather than carrying words nobody validated. Routing the item without words
  of its own goes on working.
- **The words are the person's, and the shape is still the destination's.** Supplied content is the
  *input* to a conversion rather than a replacement for one: a list marker, front matter and a tag
  foot apply to it exactly as they would have applied to the capture's words. Only the payload's
  content is replaced — `assets` and `metadata` are the capture's — so a rewrite cannot silently
  drop a picture.
- **The routing record carries it, beside the arguments and for the same reason.** A deferred
  delivery is attempted from the record alone, so a reservation that could not say what words it
  was decided with would replay the capture's on every retry. What a reservation may not carry
  ([ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)) is a
  **destination's** converted output, which is produced before the destination is reached, goes stale, and cannot be honest for
  a capability that resolves itself at write time. A person's words are a decision rather than a
  conversion and are as true in six hours as when they were typed.
- **Amending the capture and cloning it were both refused.** Amendment is
  [ADR 19](../adr/0019-a-destination-converts-and-the-delivery-records-what-went.md)'s own dead
  end, reached again from the editing side: one amended form cannot serve two destinations, so the
  last route would win. A clone makes an item nobody asked for and puts a twin in the queue.
- **Conversion needs no state of its own.** A delivery mid-conversion is a pending reservation, the
  job holds its lease, and a slow one extends it. A host that dies mid-conversion lands on the
  unknown-outcome rule and is abandoned rather than retried, exactly as any other delivery is.
- **A delivery may report what it delivered**, and the routing record names those bytes, so the
  pool can answer what it sent and not only where. It is optional — a destination posting to an API
  may have nothing meaningful to keep — and it belongs to the delivery rather than the item,
  because two destinations with two templates produce two outputs from one item. Routing records
  are mirrored, so a rebuild restores it.
- **A conversion that loses something is a delivery, not a refusal**
  ([ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)). A
  todo-list destination that inserts one line prefixed `- [ ]` flattens a capture and drops its
  pictures, and it delivered: routing delivers a copy and the item is untouched. `rejected` is kept
  for a capture the destination can make no sense of at all — a payload type it cannot read, a place
  it will not write. Spending it on a partial carry would make an ordinary conversion unretryable
  and hand the decision back for something that worked.
- **What went is the output, and what did not is a note.** A delivered outcome may carry the
  **output**: the content, its media type, and a short prose note about what could not be carried.
  All three are optional and independent — a destination with nothing worth keeping may still have
  something to say, and a kind that carries everything has content and nothing to confess. The
  content is handed over as a **lazy opener**, the shape a delivered asset already uses, so a large
  output is never buffered in order to be hashed. Core stores it as a **blob**, the store being
  content-addressed already, and the record names the hash, the media type and the note.
- **A kind confesses what its own rendering left behind**. The markdown kinds
  drop an item's artifacts always, and that reaches the output's note — a lossy delivery that says
  nothing is indistinguishable from a faithful one, which is the whole reason the note exists. What
  each dialect lost is the dialect's to say: the renderer names its own losses and the note
  assembly names the tags it was asked to write and could not, because neither knows the other's
  half. Tags the destination's settings left out are **not confessed**: a setting is a choice
  rather than a loss, the output already shows what it holds, and a note saying `its tags did not
  go` under every delivery to a vault that writes no frontmatter is a confession nobody can act on.
  A hashtag that could not be made of a tag is said: that one was asked for. A **trigger tag** left
  behind is not, on the same terms: leaving it is the default, and sending it is asked for.
- **The note is free text nothing parses**, on the same footing as the `detail` that rides on
  `unreachable` and `rejected`. A machine-readable list of what was dropped is a vocabulary both
  core and every shell would have to learn, and would be wrong the first time a destination lost
  something the vocabulary has no word for — which is the argument this section already had once
  over capability names.
- **The pointer may carry a URL beside it.** The human-readable pointer stays what it is, a path a
  person recognises, and a destination that can offer a link offers one. The filesystem kind
  answers a path and no URL, permanently: a path on the daemon's host is not reachable from the
  phone reading the shell. Both are best-effort and both may be stale.
- **The reclaim never takes an output a record names.** An output is named by a routing record
  rather than by an asset — the two may be the same bytes, so releasing the last asset that named a
  blob does not make it the reclaim's. Nothing releases a named output: only a delivered
  record carries one, and a delivered record is never removed. An output no record names — written
  for a route that was then refused, or a completion whose lease was lost — is debris like any
  other, and the reclaim takes it.
- **A destination can be asked what it would write**, through a fourth method,
  **`preview`**. It takes what a delivery takes, answers an output, and touches nothing at the
  destination beyond whatever it had to read to answer. Core builds the delivery and **reserves
  nothing**: no routing record, no job, no lease, nothing appended to the log.
- **A preview is indicative, never binding.** The delivery converts again when it runs, and where a
  converter is not deterministic the two will differ — a fact about the destination rather than a
  fault. Committing the preview's bytes with the decision was rejected: it would put bytes in a
  reservation that is a pure decision, and it cannot be honest for a capability whose right output
  depends on the destination at the moment of writing, which `append` and
  `create-or-append` both are. A dry-run flag on `deliver` was rejected for one sentence: it
  puts one boolean between showing a person something and writing into their vault, which core
  cannot verify and an adapter can get wrong once.
- **That the two agree is the adapter's discipline**, not a guarantee the port makes. `deliver` and
  `preview` share one conversion because the kind is written that way; nothing in core can enforce
  it, and a kind whose preview drifts from its delivery is a bug in that kind.
- **A preview is refused for the reasons a route is refused** — an unknown destination, an
  undeclared capability, a payload type not accepted, arguments that fail the schema, content that
  fails the payload type's — because one that answered where a route would refuse would be
  describing a decision nobody can make. It takes the content a delivery takes and needed nothing
  of its own for it: the two share one preparation, so previewing a rewrite works the moment
  routing one does.
  `unreachable`, `rejected` and `not-offered` are **reported** rather than refused: none of them
  stops the decision being made, only the seeing of it. Optional on the adapter, with the port
  turning an absent method into `not-offered`, on `candidates`' terms.
- **What one value a field holds is called is a second question, not the same one**
  ([ADR 44](../adr/0044-naming-a-value-is-a-second-question-a-destination-answers.md)).
  `candidates` asks what a field could hold and answers a capped page; **`naming`** asks what one
  thing it holds is called and answers one entry. They are not one method with an argument: a page
  may be truncated and a lookup may not, a page is slow and a lookup is cheap, and a caller that
  wants only a name would otherwise pay for a page it discards. The value is whichever form the
  field ended up holding — a decision made once keeps `value`, a template keeps `durable`, and a
  destination that answers for one answers for both. An entry the destination has nothing to say
  about comes back **answered and empty**, since a place typed by hand is not one it offered and
  refusing would make a value it delivers to look broken. Optional on the adapter, with the port
  turning an absent method into `not-offered` — which is the right answer for a kind whose values
  are their own names, a path being one.
- **A destination is asked what it can do, and may need to go and look**.
  Describing a destination is asynchronous: a vault whose templates are files, a board whose
  columns come from an API, or another pool cannot answer from a constant fixed at wiring time. A
  destination that cannot describe itself is reported as such rather than omitted silently, since a
  missing destination and an unreachable one are different answers to a person looking for one.
- **A destination can also be asked what one field of one capability's arguments could hold**
  ([ADR 26](../adr/0026-a-destination-can-be-asked-what-an-argument-could-hold.md)),
  through its own method, **`candidates`**, rather than `describe()` grown a mode. `describe()`
  answers from a destination's declared shape and stays constant-time and offline-safe; a folder's
  contents, which notes exist, or the tags a vault already uses are current state, and folding them
  in would make every settings screen stall on a destination that is merely asleep. It is optional
  on the adapter, and asked about **a field** rather than a path: core holds no fixed vocabulary of
  capabilities, and encoding "collection" and "item" for what a field can hold would be one, wrong
  the day a board's columns or a vault's tags showed up neither. An answer is entries — a label, and then a value, a scope, or both: what the field may
  hold, somewhere to look for more, and no assumption that they are the same thing. Browsing for a
  note descends through folders and is never offered one as a note, which is what an entry with a
  scope and no value says. So a tree is walked by a caller that was never told it is a tree, and
  `truncated` says where the destination held more than it answered. An entry may also carry a
  **`durable`** form of its value
  ([ADR 42](../adr/0042-a-candidate-carries-both-its-readable-name-and-its-lasting-one.md)) — the
  same thing under a name that survives being renamed, where the destination has two for it. Absent
  is the ordinary case and means the value is already the lasting one. Which of the two to take is
  the **asking surface's** business rather than the destination's: a decision made once prefers the
  readable name and reads it back on its record, and one that fires again for months prefers the
  name that cannot rot. Core carries both and reads neither. A request may carry **`given`**
  ([ADR 62](../adr/0062-a-candidates-request-carries-the-arguments-a-field-depends-on.md)):
  the arguments the field's answer depends on, named by the field itself in
  `x-notemap-candidates-given`, as strings. A note's headings are asked about given the note's
  `path`. The route checks that a request carries exactly those, filled, before the destination is
  asked anything; core passes them through. Failures are `unreachable`, `unusable` and `not-offered`, on the same
  terms `describe()`'s own report already uses. `not-offered` is one answer however it was reached
  — a kind whose adapter implements none of this, and a field an adapter does not answer for, are
  the same fact to a caller: nothing here can be browsed.
- **The pool can be asked what a field has already held on a destination**.
  The same question `candidates` asks — a destination, a capability, a field — answered from the
  routing records the pool already holds rather than from the destination. The two are deliberately
  the same shape and deliberately different reads: one is the destination's answer and can be
  `unreachable`, the other is the pool's own and cannot, which is what lets a surface keep
  completing a place while the destination behind it is not there. It answers **facts** — each
  distinct value, how many records used it, when the last one was — in the order of
  [lists a person picks from](http-v1.md#lists-a-person-picks-from). **Per destination, never pool-wide**: a place in one vault means nothing in another.
  What counts as a use is *delivered, or still being tried*: every standing record, `delivered` or
  `pending`. A delivery given up on removes its record, so nothing abandoned is left to count. Capped on `candidates`' own terms, so a pool with thousands of records cannot
  make it unbounded.
- **A destination can be asked whether it is really there**
  ([ADR 30](../adr/0030-a-destination-can-be-asked-whether-it-is-really-there.md)), through a third
  method, **`probe`**. `describe()` answers from a declared shape and never leaves the process, so
  it says nothing about an unmounted drive or an account nobody declared — both describe themselves
  cheerfully, and the first evidence either is wrong is a delivery that does not land. A probe goes
  and asks: it resolves what it needs, opens the connection, presents the credential and asks
  whether the root is there. The answer is `ready`, `rejected`, `unreachable`, `unusable` or
  `not-offered`. `rejected` against `unreachable` is the whole point of it and is
  `DeliveryOutcome`'s own distinction one call earlier — something a person must go and fix, against
  something that will come back on its own and is already being retried. Optional on the adapter,
  with the port turning an absent method into `not-offered`, on `candidates`' terms.
- **`ready` means reached, not writable.** A probe never writes: proving a vault is writable means
  creating and deleting a file in it, which is not what a check does. It takes an answer where one
  is free — a filesystem kind asks the kernel, and both kinds refuse a root that turns out to be a
  file, which is a note rather than somewhere notes go — and infers the rest from having reached
  the place at all. Nothing consults a probe before a delivery: what a delivery finds out is
  still a delivery's to find out.
- **A capability may defer its own decision to delivery**
  ([ADR 31](../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)). A routing decision is
  recorded against a destination that may be asleep, and the gap before the delivery lands is
  unbounded, so a capability that asks the caller to state what is *already there* is asking about
  a fact nobody at that moment holds. Such a capability instead names the outcome and lets the
  adapter resolve it against the destination as it finds it — the adapter is holding the vault at
  the moment of the write, and it is the only thing that ever knows. A surface may still forecast
  what will happen, from `candidates`, and say so before committing; the forecast is drawn and
  never stored. Core validates arguments against the declared schema and refuses a capability that
  was not declared, as for any other. What the decision settles is a
  rule about **how a capability should be named** — after the outcome a person wants, not after
  the mechanism that will achieve it — and it is why the kinds that write files offer a capability
  that decides at delivery beside two that are stated up front. `append` promises a *named place*:
  nothing is derived from the item, so a rule files into exactly the note it names. `create`
  promises a new thing rather than an addition to one — but **not** that a name already taken is
  refused, which is each kind's own promise and stated in its README. Both file kinds make it, by
  `EEXIST` and by `PUT If-None-Match: *`; a kind whose protocol offers no conditional create cannot.
  Neither capability promises the place is already there — both file kinds write one that is not,
  which is what a daily note whose sections appear as things are filed into them needs.
- **A folder of notes delivers alike, whatever reaches it.** The two file kinds differ in their
  medium and nowhere else:
  - A note somebody else writes between a delivery's read and its write is never written over. It
    is read again and the fragment lands on what they wrote, in the same attempt, up to four times;
    after the fourth the attempt is `unreachable`, for the runner to retry.
  - A name derived from the item that is taken between the read and the write is walked past, to
    the next name, in the same attempt.
  - A create whose name is already taken is refused before any asset is written. One taken between
    the look and the write is refused too, with its assets left beside it, never overwritten.
  - A preview is refused wherever the delivery would be refused before writing: a create whose name
    is taken, a folder `require` asks for that is not there, something other than a note in its
    place.
  - A retry that finds its own earlier note under a derived name writes nothing, assets included.
  - A folder, or anything else that is not a note, where the note should be is refused before
    anything is written; so is anything but a folder where attachments placed alone should go.
- **A capability's accepted payload types may be a wildcard**, for a destination whose fallback
  genuinely handles anything. It is a promise rather than a shrug: claiming it trades away the
  refusal core would otherwise make up front, so what would have been an immediate
  `payload-type-unsupported` becomes a delivery that is attempted and rejected.
- **Nothing delivers that a person did not ask for**
  ([ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)). A routing
  template holds a decision a person made once, and applying it — by taking it in a composer, or by
  putting its trigger tag on an item — **is** the decision being made again. Nothing in core
  watches the pool and decides on its own behalf, no condition is evaluated against an item, and
  every delivery traces to a gesture. A conditional rule table is not built and would need its own
  decision.

### Routing templates

- **A routing template is a saved routing decision**
  ([ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)), held as
  **pool state** beside destinations: an id, a name a person can change, the destination, the
  capability, the arguments **as patterns**, how its folder is treated, and optionally a trigger
  tag. It is configuration rather than history, which is why there is no retire — a destination is
  retired because records name it forever, and a template names nothing that outlives it.
- **A template names a destination**, never `manual` and never `discard`. Both are decisions about
  an item rather than places to file one, and neither needs saving.
- **A trigger tag is unique across templates**, and must sit under `route/`. Both are refused with
  their own reasons rather than silently ignored. It is **declared rather than derived** from the
  name, so renaming a template disarms no tag already written on an item.
- **A destination a template names stays deletable, and the delete warns**, naming the templates it
  strands. A record naming a destination still refuses the delete: a record is history that would
  otherwise name nothing, and a template is configuration a person can repoint. So everything that
  reads a template tolerates a destination that is gone, and routing from a stranded one is refused
  as an unknown destination, which needed no new refusal.
- **The routing record names the template it came from**, optionally — a decision made by hand
  names none — and says whether **the tagging made it**. `establish` has to know whether a template
  has ever landed, and the log can say a template filed this rather than that somebody took one.
  Whether the tag comes back does not turn on it: a reservation any template made takes that
  template's trigger tag with it, the composer being a place the tag is written from too.
- **Arguments are patterns, and core expands them when the decision is made**
  ([ADR 35](../adr/0035-a-templates-arguments-are-patterns-expanded-when-the-decision-is-made.md)).
  The template stores what was typed; the record stores what it came out as. So everything that
  reads a record goes on working with no knowledge that templates exist, and a record is honest
  about the place it actually asked for.
- **The vocabulary is closed, and expansion is statically total.** The fields are the item's own —
  its capture date, its id, its source — with named formats rather than a date language. An unknown
  field or an unknown format **refuses the write** when the template is saved, while the person is
  still looking at it, and every field in the table is present on every item, so there is no second
  refusal at route time and a template that saved will always expand. Expansion applies to string
  values only, at every depth of the arguments, and the result is validated against the
  capability's arguments schema exactly as a hand-made set is.
  That holds for every template that asks nothing. A template with an
  **asked argument** can be refused at route time over the value it was given, below.
- **A template may leave a field to be supplied each time it is applied**
  ([ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md)): an **asked
  argument**, named in the template's `asked` with an optional label. Its **default** is what the
  template's arguments hold for it, patterns included; a field they leave out or hold blank has
  none. The folder
  mode cannot be asked, being core's to write, and the template's report says so where the
  capability does not declare an asked field as a string. A field with no default may be required
  by the schema and still fit, since applying the template supplies it.
- **A supplied value is the argument, taken literally.** It is merged over the expanded arguments
  for asked fields only and never expanded itself, and a blank one is no value, falling back to
  the default. A value for a field the template fixes is refused as `argument-not-asked`, and an
  asked field left with neither a value nor a default as `argument-missing`. What the value says is
  the schema's to check, on the merged set, exactly as for a hand-made route. Resolving a template
  for an item, which reserves nothing, refuses `argument-not-asked` as routing does and merges as
  far as it was given, never refusing a value left out.
- **Values travel beside the tag, never in it.** Tagging takes `arguments` for the template the tag
  fires, a capture carries a map from trigger tag to arguments beside its tags, and routing from a
  template takes them too, still naming the template. A refusal over a value is a trigger tag
  refused or, on a capture, dropped, on the terms [Classification](#classification) sets. The
  `template-fired` entry names what the asked arguments came out as, given or defaulted.
- **The line against [ADR 31](../adr/0031-the-adapter-decides-create-or-append-at-delivery.md)**:
  the adapter resolves what only it can know — what is already there, at the moment of writing —
  and core resolves what only the item knows. A date is the item's, not the vault's.
- **A capture records the UTC offset it was made at**, optionally, and the date pattern is read in
  it: a note captured at 22:32 in Stockholm is filed under that day and not the next. A capture
  that carries none is read in a **fallback zone the host names**, an IANA zone on the terms this
  document already sets for operational knobs — never a silent UTC, which would file a person's
  evening in tomorrow.
- **A folder is created, required, or established once**
  ([ADR 36](../adr/0036-a-folder-is-created-required-or-established-once.md)). A capability that
  writes into a folder takes `create` or `require`; the check is the **adapter's**, at delivery,
  because whether a folder is there is a fact only the thing holding the vault ever has. A missing
  folder under `require` is **rejected**, which is abandoned on the first attempt and hands the item
  back to the queue — so a research folder that was renamed stops the filing and says so, rather
  than making a second one beside it.
- **A capability says which of its fields is a path**, with a vendor annotation in its own
  arguments schema, and core reads that rather than knowing capabilities by name. It is what the
  template report's folder check is about, and the rule it keeps is the one stated above: *core
  holds no list of capabilities*. A destination whose places are a fixed set — a board's columns, a
  mailbox — marks no field and has no folders, which is the ordinary case rather than a gap: there
  is nothing to check, and nothing about a path is inferred for it. Marking a field is the whole of
  what a new kind has to do to be folder-checked, and doing nothing is the whole of what it has to
  do not to be. **Marking a path field also says the pointer is that path**
  — the place a delivery hands back is the field's value as it landed, readable as a place. A
  capability that marks none hands back a handle it minted, an are.na block's id, and a surface
  reads the place its decision named instead. A kind whose pointer is not the path it was given
  marks no field. **The mark says which part of the path a field holds**
  ([ADR 55](../adr/0055-a-path-field-says-which-part-of-the-path-it-holds.md)). `true` is the whole path, its last segment the leaf;
  `"folders"` is a field every segment of which is a folder; `"leaf"` is the segment that completes
  the folders field. A path is held whole in one field or split into folders and an optional leaf,
  and a capability marking two of one role, both shapes, or a leaf with no folders marks no path.
  The folder check walks every literal folder: all of a folders field, all but the leaf of a whole
  path, and never a segment a pattern cuts into.
- **A capability may say a field holds only something the destination already has**
  ([ADR 42](../adr/0042-a-candidate-carries-both-its-readable-name-and-its-lasting-one.md)).
  A vault's folder is *made* by the delivery that needs it; an are.na channel is joined, a mailbox
  subscribed to. Both are askable and both take a string, so nothing can tell them apart by looking.
  **Core never reads this one** — it is said for the surfaces, and the fact it carries is that a
  value which has to name something already there cannot be expanded into: a routing template's
  pattern vocabulary beside such a field is advice that can only ever fail. It says the field *may*
  hold only what was offered, not that a caller must refuse anything else — a browse answers one
  page of what a destination holds, so what it did not name is not thereby wrong.
- **A capability may say it carries a capture's assets alone**
  ([ADR 57](../adr/0057-a-capture-can-be-routed-as-its-attachments-alone.md)), with
  `x-notemap-carries: "assets"` at the root of its arguments schema. **Core never reads it**: it is
  said for the surfaces, which offer "attachments only" wherever a destination declares one, and
  know no capability by name to do it. Every kind declares one, `place-assets`, and **what its
  arguments are is the kind's**: the file kinds take a folder and the folder
  mode, the arena kind takes a channel and nothing else, a channel being joined rather than made,
  and the karakeep kind takes a list.
  It carries every asset the payload references and nothing else of the capture; a capture
  referencing none is **rejected**. On the file kinds an asset lands under the name it was
  uploaded with, made one safe segment and with no digest. Where that name holds different bytes,
  it walks `-1`, `-2`, … to the first name that is free or holds the same bytes, and the same bytes
  count as landed. So a retry stops at the copy its last attempt wrote, and the file kinds' promise
  holds: a retry cannot duplicate. A name taken between the walk and the write is retried rather
  than rejected. A preview walks without reading, taking a file of the same size for the same
  bytes. The pointer is the folder, absent at the root, and the output is the placed paths as
  `text/plain`, its note naming those already there. On the arena kind every asset becomes its own
  block, uncaptioned, which is one block per file and no text block.
- **The arena kind makes one block per file, and names the channel where it made several**
  ([ADR 59](../adr/0059-one-block-per-file-and-a-multi-block-delivery-names-its-channel.md)). A block
  holds one thing, so a capture carrying three files becomes three blocks in slot order rather than
  a refusal, the capture's words captioning the first and no other. One delivery still answers one
  outcome: where it made **one** block the pointer is that block and the `url` follows it, and where
  it made **several** the pointer is the channel, the `url` is absent — a channel has no address the
  adapter can compose — and every block's URL is in the output. The kind makes no promise that a
  retry cannot duplicate, and cannot: a delivery that landed some of its blocks and failed on a
  later one posts the landed ones again when it is retried
  ([ADR 41](../adr/0041-a-delivery-that-cannot-be-confirmed-may-duplicate.md)). A later block
  **refused**, where earlier ones landed, is `delivered` rather than `rejected`: the record names
  the blocks that went and the output's note says what did not and why. A refusal before anything
  lands is `rejected` as any other is.
- **The karakeep kind adds to a link it already keeps, and never resaves it**
  ([ADR 79](../adr/0079-a-link-already-kept-is-appended-to-never-resaved.md)). A link is looked up
  before anything is written, and sent in a form the lookup can always find: the lookup sees only
  stored URLs beginning with its normalised form, so a bare origin, an upper-case or non-ASCII
  host, or `…/x/?q=1` goes in that normalised form. Where Karakeep already
  keeps it, the capture's words go below the bookmark's note after a line of `---`, and not at all
  where a block of the note between rules is already exactly them; nothing else on the bookmark
  changes, and no bookmark is made. So for a link this kind made, it keeps the strong promise: a
  retry finds what the last attempt wrote. A person's own bookmark stored in a shape the lookup
  cannot see is never touched, and the delivery makes a second one beside it. A text or file bookmark makes no such promise,
  Karakeep deduplicating nothing but links. A list or a tag refused after the bookmark landed is
  `delivered`, its note saying what did not go, on the terms the arena kind's later block is.
- **The karakeep kind makes a bookmark per link line and per file**
  ([ADR 80](../adr/0080-a-capture-becomes-a-bookmark-per-link-and-per-file.md)). Every line that is
  one link — a bare URL, `<url>` or `[text](url)` — is a link bookmark, one per link however many
  lines name it, then every image and PDF a file bookmark in slot order, typed by what Karakeep finds
  the bytes to be; any other file is left out and named in the note. Words under a link line are its
  note and words above the first link the first link's; with no link they are the first file's, and
  with no file a text bookmark. The pointer is the first bookmark and the `url` follows it, and where
  there were several every bookmark's id is in `pointers`. A bookmark refused is named in the note
  and the rest are still tried; the delivery is `delivered` where any landed and `rejected` where
  none did. A file is streamed, its length said up front. `place-assets` carries the images and PDFs
  alone, wordless.
- **A capability may say an argument inherits, and when a field is worth offering**.
  `x-notemap-inherits` on an argument says that, left absent, it takes the
  destination's setting of the same name, as the markdown kinds' `frontmatter` and `hashtags`
  do. The schema's `default` on such an argument is what the setting means
  where it too is absent, never a value a form seeds: seeding it would write over the setting.
  `x-notemap-when` on a field is a list of `{ field, is }`, and the field is offered only while
  some entry's field comes out as one of its values — typed, else inherited, else the default,
  resolved in the schema's order with a field that is not offered counting as untyped, so a
  condition on a conditional field never holds through a value nobody can see. `triggerTags` is
  offered while `frontmatter` is `full` or `hashtags` is `true`, because a switch about the tags
  means nothing while no tags go. **Core reads neither.** Both are said for the surfaces, on
  `x-notemap-offered-only`'s terms: a combination that must be *refused* is the schema's own
  business, through the keywords JSON Schema already has, and a form that hid a field still
  sends nothing for it. Every annotation carries the schema its own value must satisfy, and the
  validator checks it: a condition list with an entry the form could not read would otherwise
  drop that entry, and a field whose every entry was dropped would be offered always — the
  degenerate offer the annotation exists to prevent, arrived at through a typo.
- **A settings or account field may carry a placeholder**.
  `x-notemap-placeholder` is a short, non-empty string: an example of what the field holds, never
  its value. A form draws it in the field while the field is empty, and the placeholder itself is
  never sent. Where blank is a value of its own, the placeholder is what blank comes out as, or
  there is none: a greyed example there would read as what blank does. Core never reads it, and
  the forms for arguments do not draw it, since their placeholder already says whether the field
  is required. The filesystem's `root` and WebDAV's account address carry an example; are.na's
  account address carries the address an account without one is sent to. WebDAV's folder carries
  none, because blank is the account's own folder.
- **`establish` is the template's word alone**, and resolves at decision time: unestablished it asks
  the adapter to create, established it asks the adapter to require. No adapter ever hears it, so
  the arguments on a record are always the two-valued thing. The **argument it is carried in is
  notemap's own**, not a destination's — core writes it, an adapter declares it to accept it, and a
  surface drawing where an item went leaves it out of the place, a condition about getting somewhere
  not being the somewhere. The establishment is written in the
  transaction that stores the **first delivered** record naming the template, and is **cleared when
  the template is pointed anywhere else** — its arguments, its destination or its capability. A
  different place has not been established, and a **repointed** template is the largest version of
  that move: what was established was established at the destination that is gone. A first delivery
  that was abandoned leaves it unestablished, correctly: nothing landed.
- **A fired template waits, and never attempts inline**
  ([ADR 37](../adr/0037-a-fired-template-waits-and-a-route-that-never-landed-gives-the-tag-back.md)).
  Tagging mints the reservation and enqueues an ordinary delivery job due a **configured window**
  later. Nothing in the work model is new: a job with a future due time and no attempts behind it is
  what a backed-off retry already is, so the wait is a row and a host that dies inside it loses
  nothing. The window is host configuration, beside the retry policy and the sweep's grace. Its
  whole purpose is that a shell can offer a real *cancel* — inline, against a mounted vault, the
  note exists before the notice is on screen.
  The daemon's default is 10 seconds.
- **A route made by hand waits too**
  ([ADR 69](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)), for the
  undo window. A one-tap template route from the item has no review in it, like a trigger tag, so every decision
  that makes a delivery waits a window. A decision by hand writes a `delivery-held` entry carrying
  `until`; the landing writes the `routed` entry, carrying the pointer.
- **The tag and the reservation commit in one transaction.** There is no I/O to keep out of it,
  because the attempt is a job by construction. So *tagged but not reserved* is a state that cannot
  exist and nothing has to sweep for it — including for a tag that arrived from a client's outbox,
  which is one call like any other.
- **A reservation a template made, removed without delivering, takes its trigger tag with it**,
  whether it was cancelled inside the window or abandoned after a failure. Two reasons: tagging is
  idempotent, so an item that keeps the tag can never be filed by it again and the queue slowly
  fills with items wearing a tag that does nothing; and the tag is on the item exactly when it filed
  it somewhere, which is what makes it readable a year later. **Whichever way round** — the tag
  fired the record, or the composer applied the template and wrote the tag after it — the tag and
  the record are one act, and undoing half of it strands the other. A **delivered** record keeps
  its tag until it is withdrawn, and untagging does not unroute.
  The entry recording the removal names the record, so the tag does not read as having removed
  itself.
- **The pool derives how much of itself a template made** — how many records name it and when the
  last one did — beside the template, on the terms an item's routing summary is already derived.

### Pool settings

- A **pool setting** is a value true of the pool rather than of any item, destination or template —
  changed by a person while using notemap, on destinations' footing rather than an install's
  ([ADR 50](../adr/0050-pool-settings-are-pool-state.md)). The known ones are a closed list core
  exports as `POOL_SETTINGS`, and a host hands back on `PoolConfig.poolSettings`, on
  `PAYLOAD_TYPES`'s own pattern ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)): core
  validates against what it was given rather than what it found. A setting is of one of two types.
  `unfurl` is a boolean, defaulting to on. `keys` is a map of keys, defaulting to empty.
- **`keys` holds only the commands given another key than their default**
  ([ADR 89](../adr/0089-the-keys-are-the-pools-and-only-what-was-changed-is-kept.md)): a command's id
  with its key, or with `null` for none. A change names one command and its key, or resets it, which
  removes its entry; the pool merges it into what it holds, so two changes to two commands are both
  kept. Core knows neither the commands nor the keys: each is a string of 1 to 64 characters, and
  at most 500 commands are held.
- **Unset reads as the setting's default.** The store holds only what changed; a read answers the
  effective value for every known setting, and adding one later is an entry and a migration, never
  a backfill.
- **Writing always writes a row**, a value equal to the default included. Reverting a setting is an
  ordinary change with an ordinary action and an ordinary mirror write, not a delete path. A change
  to the value already stored changes nothing, and so writes no row, no action and no mirror write.
- **A change is an action**, `pool-setting-changed`, carrying the setting's name and the value
  before and after. For `keys` that is the one command and its key before and after, never the map,
  with whichever of the two was the default left out. `Action.subject` is not widened: a setting names itself in `detail`, exactly as
  a destination already does.
- **One mirror record per pool setting**, subject `{ kind: "pool-setting", setting }`. Rebuild is
  not built, so nothing reads these back yet. When it is, a record naming a setting the running code
  does not know is to be warned about and skipped — the mechanism ADR 43 already chose for a
  leftover `config.toml` key.
- **The client fails closed** ([client.md](client.md)): a client that has not yet read a setting
  from the pool treats it as off, never guessing from the constant's own default.
- **The shell's keys are the exception**: a command whose key has not been read has its default, since
  no keys at all would be worse.
- `unknown-pool-setting`, `pool-setting-invalid` and `pool-setting-full`, for one more command than
  `keys` may hold, are the refusals, facts and no sentence, on
  the status table [http-v1.md](http-v1.md) states.

### What the pool takes on disk

[ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md).

- **`pool.storage` answers how much the pool has taken**, in two methods split by what they cost.
  `recorded()` reads what the pool has written down — the store's footprint, and how many assets it
  holds with their bytes summed and what the same bytes under two names saved — and walks nothing,
  so a caller may ask on every read.
  `measure(signal)` walks the blob store and the mirror. Both are reads: neither deletes anything,
  and `measure` is abortable because a walk over years of captures is thousands of `stat` calls.
- **A driver answers how much it holds**, because the layout is the driver's: only a sqlite store
  knows a `-wal` sits beside its file, only a blob store knows it shards by hash prefix, only a
  mirror writer knows a record has a rendering beside it. So `PoolStore.footprint()` answers the
  database's bytes and how many of them it holds and is not using; `BlobStore.list()` answers each
  blob's `bytes` beside its hash and when it was last put; `MirrorWriter.footprint()` answers
  records, files and bytes. **Where any of them is is not core's**: the host authored those paths
  and handed them over, and free space is a question about the machine rather than about the pool.
- **A driver's debris is in none of these figures.** `list` does not answer a temporary file, and
  the mirror's walk skips its own temporary prefix, so neither is counted as something the pool
  holds — on the same terms that keep the reclaim from taking either.
- **The mirror's figures carry records and files apart**, since an item is a `.json` and a `.md`
  beside it: a count of files that is not twice the records is a rendering that never landed, which
  nothing else notices while verify is unbuilt.
- **The reclaimable figure is the reclaim's own rule, not a second reading of it.** `measure` splits
  the blobs nothing names into those **past the grace window** — what a reclaim would take if it ran
  now — and those **still within it**, which it would pass over. That split and
  `maintenance.reclaimUnnamedBlobs` read one predicate over `config.sweep.grace` in one function. A
  second implementation of "nothing names this, and it is old enough" is how a figure and the
  operation it describes come to disagree.
- **A measurement is not state.** Nothing is remembered: core walks when asked and answers what it
  found. Whether to hold that answer, and how to say when it was taken, is the host's
  ([http-v1.md](http-v1.md)).
- **The recorded sum and the walked total are both answered rather than reconciled**, and neither
  explains the other. Two assets naming one blob are summed twice in `recorded()` and counted once
  by `measure()`, but the walk also counts the blobs routing records' outputs name and the blobs
  nothing names, which the registry never held a row for — so the difference between the two is not
  a saving and nothing may draw it as one.
- **What content addressing saved is the registry's own answer**. `recorded().assets`
  carries `saved` beside its count and its summed bytes: the sum over every asset less the sum over
  the blobs they name, each counted once. It is one query over the `assets` table, costs no walk,
  and is the only figure that is about those rows alone.
- **A reclaim says what it took** — how many blobs and how many bytes — rather than a count alone,
  so the figure a person was shown and the figure they got back are the same kind of thing.

### The mirror

- Every capture is written to disk and never read back during normal operation. **Every mutation
  that changes mirrored material enqueues a mirror job for that item**, in the same atomic unit as
  the mutation itself: a change committed with nothing recording that its mirror is owed would
  never be written, and nothing would notice. A capture is only the first of an item's writes —
  tags, archive state, artifacts and routing records all arrive later and are all mirrored.
- **Mirror jobs coalesce against pending jobs only**.
  An abandoned job is not pending: it records a failure for a person, not a write still to come,
  so it holds no slot and a later mutation enqueues afresh. A mutation arriving
  while a pending, unleased job exists adds nothing, because that job will write current state.
  A mutation arriving while the item's only mirror job is *leased* enqueues a new one: the host
  holding the lease has already read the state it is writing, and absorbing the mutation into it
  would lose the mutation with nothing recording the loss. A mirror job is claimable only when
  its item has no leased mirror job, so at most one write per item is in flight and two writers
  never race on one file.
- The mirror is **lossless**: a pool can be rebuilt from the mirror and the assets alone. This
  is the only circumstance in which the mirror is read.
- The mirror carries captures, classification, **artifacts and their corrections** — the
  original transcript and the corrected one both — and routing records. It does not carry
  pending suggestions, which are regenerable by definition.
- **The record is core's; the bytes are the driver's**
  ([ADR 15](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md)). Core
  defines one item's mirror record, its canonical serialisation and its parse, so losslessness is
  proved once as a property test with no filesystem rather than by each driver. The plain-text
  file beside it is a **rendering that nothing ever parses**, produced by a host-wired renderer —
  which is what lets it be readable for payload types whose content could never round-trip
  through markdown.
- **Rebuild is its own entry point, not an operation on a live pool**. Not
  built. It takes the mirror reader explicitly and populates an empty pool, so a pool wired for
  capture holds nothing that can read the mirror. It writes items directly, enqueuing no mirror jobs
  and appending no actions, and derives enrichment state from mirrored artifacts so that nothing
  already enriched is enriched again. **A rebuilt pool mints a new identity**, since its
  `modified_at` sequence restarts and every cached delta cursor is therefore void rather than merely
  stale; what a client does about that is [sync.md](sync.md)'s.
- **The mirror may be disabled by wiring a pool without a mirror writer**, in which case nothing
  enqueues mirror jobs. Re-enabling is one verify/repair run, which is not built. The cost is that
  the database becomes the only copy.
- The on-disk layout and file formats are specified in [mirror.md](mirror.md).
- **Media is stored once, and named twice**
  ([ADR 13](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)). An **asset**
  keeps the filename exactly as uploaded; the **blob** it points at holds the bytes, is addressed
  by its SHA-256, and is shared by every asset with the same content. The same bytes uploaded
  under two names give two assets and one blob, and each download returns the name it was given.
  Both the pool and the mirror reference the same blob; the mirror records the filename beside
  it, since the blob itself is named for a machine.
- **A payload's asset reference names a slot and an asset, and nothing else.** A hash in the reference would catch nothing: a swept asset is
  `unknown-asset`, and a rebuilt pool restores asset identities so the id still resolves. Integrity
  belongs where two numbers have a wire between them, which is the upload
  ([http-v1.md](http-v1.md)): a hash copied into the reference would agree with the row it came
  from while the disk beneath both was wrong.
- A blob's name is its expected content hash, so a change made outside notemap is detected and
  reported rather than silently absorbed.
- Reading media is the single exception to never reading the mirror's storage area. Text and
  state are never read back.
- An external tool editing or deleting mirror text cannot corrupt the pool.

### The action log

- **Every action that changes state appends an entry**, in the same atomic unit as the change it
  describes ([ADR 12](../adr/0012-core-keeps-an-append-only-action-log.md)). An entry carries what
  happened, the agent who did it, the time core applied it, the subject where the action had one,
  and the facts of what changed.
- **The kinds are not listed here.** A kind arrives with the mutation that appends it, so the list
  is core's `ActionKind` and the code is where it is documented; a list kept in two places is one
  that disagrees with itself.
- **An entry's detail carries facts, never a sentence** — the rule a refusal follows, for the
  reason a refusal follows it: core has no locale and no interface, and rendering is the host's.
- **Archiving and routing are attributed to an anonymous person**, rather than
  taking an agent the way tagging does. A tag needs one because accepting a suggestion writes a tag
  attributed to the provider that suggested it; nothing else can archive or route, since both are
  always an explicit decision. A signature that cannot express an attribution the model forbids is
  worth more than one that is uniform, and with no user in core an anonymous person is the whole of
  what a host could supply anyway.
- **An entry may name the batch it was part of**. `tag` and `archive` take an
  optional batch id, as do `untag` and `unarchive`. Every entry they write carries it as `batch`:
  `tagged`, `template-fired`, `untagged`, `archived` and `unarchived`; and a batch's Manual mark's
  `routed`. Whoever made the batch made
  the id. Core does not check that the batch exists
  ([ADR 67](../adr/0067-a-batch-is-the-hosts-and-the-log-keeps-its-id.md)). `batch` passes its id
  to each of them ([a batch](#a-batch)), and a host calling them one by one may pass one too.
- **A reservation a batch's tag fired keeps the batch**, on the record's
  `applied`, beside the template and `firedByTag`. It is what a batch sent again reads to find what
  it reserved the first time. The log never reads the id back.
- **Every entry a batch's reservation goes on to write carries the batch**, read from the record's `applied`: `routed`, `delivery-failed`, `work-abandoned`,
  `delivery-cancelled`, and the `untagged` that gives the trigger tag back where the reservation
  never landed. A batch is then one thing in the log however long its deliveries took. Withdrawing
  what a batch filed, and putting it back, are gestures of their own and carry none.
- **`tag` and `untag` say what they did**: the item, whether anything changed,
  and for `tag` the reservation it fired where it fired one. An absorbed tag or untag answers
  `changed: false`, so a caller never works it out from a read before and after.
- **A delivery's entries are subject to the item**, not to the routing record the job names. Core
  resolves the one to the other, so reading an item's log still finds every attempt to deliver it.
- **The log records arrival.** Capture time comes from the source, so the entry is the only record
  of when the pool actually received something.
- **Failed attempts at work are logged; successful ones are not**. Work
  that produces material appears in the log as that material — an artifact added, a delivery
  routed — and an entry beside it would record one event twice. A mirror write is the only success
  with no product, and the file it wrote is its trace.
- The log is read **newest first by default**, ordered and paginated by position
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)), and may be narrowed to one subject, to a set of kinds, or both.
  Which end a reader starts from is the reader's, as it is for the feed.
- **A subject the pool does not hold answers an empty page, not a refusal.** The log outlives the
  material it describes, so a purged item's entries are exactly what someone asks for, and reads
  do not refuse.
- **Clearing the log is its own operation** — one item's entries, or the log entire — and nothing
  else clears it, purge included. Clearing appends an entry recording that it happened, so a log
  that has been emptied says so rather than lying by omission. Not built.
- **State is never derived from the log.** It is a record read by a person tracing something;
  nothing is replayed or rebuilt from it, and nothing in the pool becomes unanswerable if it is
  cleared.
- **A host may listen**. The ports take an optional observer that core tells
  each action once the transaction that appended it has committed — never before, and never one
  that rolled back, so what the observer hears is exactly what the log holds. What it does with
  an action is the host's business; core keeps no log of its own beyond the store's, and never
  writes to a console, a file or a socket.
- The log is operational state rather than the user's material, so it is not mirrored
  ([mirror.md](mirror.md)) and a pool rebuilt from its mirror has no history.

### Intake and sync

- Every intake path produces the same capture envelope regardless of origin, carrying a typed
  payload, the source, the source's own identifier, the capture time, and any tags the source
  already knows about. **Source-supplied tags are attributed to that source**, so importing from an already-classified system does not lose its classification.
- **A source is discovered, never declared.** Any source id is accepted at capture, and capturing
  under one is the whole of what brings it into existence: the sources that exist are read back off
  the items themselves. Refusing a capture for a paperwork reason is the wrong trade for a tool whose first job is that capture always works. The accepted cost: a
  typo'd source id mints a parallel identity rather than being caught, which shows up in
  attribution.
- **A relay holds nothing**
  ([ADR 39](../adr/0039-a-relay-is-outside-notemap-and-reaches-v1-like-anything-else.md)). It
  re-reads what it watches each poll — everything, or as far as the first page the pool already has,
  where an upstream asks not to be read in full every time — and the pool's own dedup makes that
  harmless, so it needs no job, no lease and no outbox. A failed poll is recovered by polling again.
  Each relay logs through `@notemap/log` and the daemon's `[log]` table, since a poll on a timer is
  read after the fact or not at all.
- **A relay may read a tag foot as tags.** Only the trailing line of nothing but `#tag`s is read: a
  `#tag` in the middle of a sentence is a word somebody wrote, and a line carrying anything that is
  not a hashtag is prose. A hashtag runs from a letter or a digit to a letter or a digit, so `#v1.0`,
  which the markdown kinds can write, is not read back. The relay does this before it captures; the
  pool only ever sees tags.
- **A source carries no policy yet, and the policy it will carry is the pool's**
  ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)). When enrichment exists, per-source policy lands
  as pool state on the destinations' pattern — with the difference that matters: there is no
  create, because a surface attaching policy lists what has already captured.
- **Every capture is identified twice: by its own id, and by its source's id for it**.
  Both are unique, and they answer different questions. The capture id
  makes replay harmless for a client that captured while unreachable. The source identity makes
  re-reading harmless for a source that is read repeatedly — a watched folder, a polled inbox.
- **A source that cannot remember an id does not supply one.** A client that captures offline
  mints its own id and replays it; a passive source has no capture moment at which to mint one
  and no memory across a restart, so it supplies only its source identity and core mints the
  id. Ids core mints are time-ordered UUIDv7s, and a client is encouraged to mint the same —
  but any unique id is accepted, not validated for shape, so nothing
  in the model may depend on ids sorting by time.
- Submitting the same capture twice has no additional effect, whichever identity matches, and
  the caller is told which one did. **Resubmitting under an identity that already exists, with
  content that differs, is refused** — for either identity. A source
  identity is answered by its line's head, below. An external
  change must not rewrite pool history, and a client whose replay disagrees with what the pool
  holds must be told rather than silently ignored.
- **A re-read answers to the source's word**
  ([ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md)). A
  capture matching an identity that a source already captured under resolves to the **head** of
  that identity's **line**, and is compared there. The line is the item holding the identity, the
  revisions made from it, and the continuation made when it diverged. The head is reached by
  following the latest revision, then the continuation, until there is neither. The comparison has
  three outcomes:
  - it says what the head says, or the head's **source's word** → `already-captured`, answering
    the head
  - it says something new, and the head says the source's word → `source-item-changed`, naming the
    head, which the source edits
  - it says something new, and so does the head → `source-item-diverged`, naming the head

  It is decided on the payload alone. A capture time or offset that differs from the one the pool
  first took is ignored, and the first is kept: no edit can change one, so a source told it had
  changed would send the same edit on every read.
- **The source's word is what the line's source last said, kept while the item says something
  else.** An edit from the line's own source makes its payload the source's word again, and the
  item keeps none. An edit from anywhere else keeps the word the item had, or the payload it
  replaced where it had none, and drops it where the edit writes the source's word back. A
  revision made from anywhere else carries it forward, so the word follows the line rather than
  the row. The line's source is the source of the item holding the identity, which a revision
  does not share. The word is only ever compared, never drawn or delivered, so the assets it names
  are ids and nothing holds their bytes for it. One swept since is uploaded again by the source
  that names it, and compares the same.
- **A divergence continues**. Notemap does not branch. A source told
  `source-item-diverged` captures afresh, under an identity of its own, naming the head it
  `continues`. The continuation becomes the line's head and is otherwise an ordinary capture: it
  starts unprocessed and processes nothing, and the trigger tags it arrives with stay behind, so
  nothing files a conflict before a person has looked at it. A capture naming anything but a head
  that somebody else has edited, in a line from its own source, is refused `continues-not-head`,
  and a head is continued at most once.
- Core's obligations to offline clients are idempotent operations and client-generated ids.
  The sync protocol — outbox replay, conflict resolution, delta reads, tombstones — is
  specified in [sync.md](sync.md).
- Intake must not accept a partially written file. A file source waits for the file to be
  complete before it becomes a capture. Not built: there is no file source.

---

## Constraints

- **TypeScript on Node, with pnpm workspaces**: core, adapters and each
  host are separate packages, so the dependency direction of
  [ADR 8](../adr/0008-adapters-are-in-process-and-wired-by-the-host.md) is enforced by tooling.
  **Core is idiomatic TypeScript.** A Rust port is not foreclosed, but it
  is not paid for in advance and does not influence how the domain layer is written
  ([ADR 5](../adr/0005-typescript-now-rust-later.md)). Explicit state
  modelling and narrow ports stay, on their own merits: the spec's guarantees are stated as
  states, and a narrow port is what a test can substitute.
- **Core takes no framework or runtime dependency.** No HTTP, no timers, no configuration
  sourcing, no filesystem or network access. Storage, mirroring, blob storage, the clock,
  providers and destinations are all ports. The media port is a **blob store** — `put`, `open`,
  `verify`, `delete` and the path a blob is at — keyed by hash and holding no names, because which
  assets exist is pool state ([ADR 16](../adr/0016-the-asset-registry-is-pool-state.md)). It also
  lists what it holds, with when each blob was last put and its **bytes**, for the reclaim
  ([ADR 58](../adr/0058-a-reclaim-walks-the-blob-store-and-a-naming-transaction-checks-its-blob.md)).
  The store and the mirror writer each answer their own **footprint**, because how much a driver
  holds is a fact only its own layout can be right about
  ([ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md)). Where
  any of them is, and how much room is left there, stay the host's. This is a rule about
  **reaching the outside world**, not a dependency count. Pure computational libraries — a
  schema validator, an id generator — are fine, and core carries `@types/node` so that runtime
  types such as `AbortSignal` are available. **`fs` is therefore importable and is avoided by
  convention, not by tooling.** The seam is a design rule that review defends; it is not
  worth a hand-rolled type to keep a compiler error.
- **Core takes configuration as data but never sources it.** The host reads config and secrets;
  core evaluates rules. A **destination is not configuration**: it is state a person creates, a
  record refers to and a rebuild restores, so it is the pool's
  ([ADR 20](../adr/0020-destinations-are-pool-state.md)). What the host reads is what an
  **install** is — paths, addresses, cadences, limits, and the accounts that carry a password
  ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)). What it hands core beyond those is
  the retry policy, the sweep's grace, the trigger and undo windows, the capture zone, and the
  **payload types** and **pool settings**, which are core's own constants rather than anything a
  file decides.
- **Core is a primitive API**. It exposes operations and the facts needed
  to decide on them; it does not impose interface policy. Confirmation prompts, warnings,
  choosing what a batch takes, and processing rituals belong to the host or client.
- **Every operation that changes state returns a result that may be a refusal**, whether or not that particular operation has anything to refuse today. Uniformity
  is the point: a caller never has to remember which operations can say no, and an operation
  that gains a refusal later does not change shape. Reads are exempt — absence is absence.
- **A refusal carries facts, never a sentence.** Core has no locale and no interface, so it
  reports what was wrong in structured terms — the payload type and the list that was accepted,
  the id that was not found — and the host renders that into a message or a status code.
- **A timestamp is an instant, not a spelling**. `Timestamp` is RFC 3339
  UTC, which admits more than one spelling of one instant, and a store is free to hand a
  timestamp back in its own canonical form. Timestamp equality is therefore instant equality —
  a replay is compared by what time it names, never by the string that names it — and nothing
  compares timestamps as text across the store boundary.
- **Core is instantiated per pool, never global.** No module-level state, no ambient
  configuration, no singleton connection.
- **A pool is disposed explicitly, by the host that built it**. Closing the pool releases every
  port holding something open, and **only those ports declare `close()`**: a clock and an id generator have nothing to release, and a method that
  does nothing on most implementations is one a host learns to ignore. Which ports hold
  something open is core's to know — the host wires the ports and closes the pool, and closes
  nothing else itself. **Closing twice is not an error**: a host sent the
  same signal twice, or closing on an error path and again on the way out, is stating what it
  already stated, and a port that declares `close()` answers a repeat rather than throwing.
- **The host wires adapters.** Core imports no adapter. Calls are in-process; there is no IPC.
- Repository layout separates the domain, the adapters and the hosts.
- **Core is storage-agnostic**
  ([ADR 1](../adr/0001-pool-is-a-database.md)). It states what it requires of a store —
  all-or-nothing application of a transaction core opens, ordered paginated reads asked for in
  domain terms, unique client-generated capture ids, monotonic `modified_at`,
  an asset registry whose references are counted and enforced, work whose subject may name a
  purged item — and does not know which store answers. **That includes the continuation.** A
  paginated read is continued from a **position** — the sort-key fields of the last row handed
  out, in domain terms — rather than from an opaque cursor the store minted
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)). The one exception is sync's delta
  cursor, which stays opaque deliberately: it names a store-internal sequence, which is exactly
  what should not be stated in domain terms. SQLite is the
  default driver and the one that ships; another may be wanted for a platform or a hosting
  arrangement that cannot use it. Core holds a transaction handle and reads and writes inside it,
  so preconditions are ordinary reads rather than assertions carried on a command. **Core performs
  no I/O inside a transaction** — the store holds a write lock for its duration — but that is a
  convention review defends rather than a structural impossibility, the same call made for `fs`.
- **Dispatch is a port of its own**. `WorkQueue` — claiming a job, extending
  and releasing a lease, and the abandoned-work surface — is separate from `PoolStore`, because
  none of it touches item state. **Enqueue and resolve are not**, and cannot be: they live on the
  transaction handle because a mutation that committed with nothing recording the work it owes is
  exactly what the mirror's guarantee forbids, and there is no atomic write across two stores. A
  driver may implement both ports as one object, and the SQLite one does. The split names which
  half would have to move to run the queue elsewhere — it is not a claim that anything has.
- **A pool lives on a local filesystem, never on a network share.** Concurrent hosts are made
  safe by leasing work, not by forbidding it. This is a limit of the SQLite driver, documented
  with it, rather than a requirement core places on storage.
- The HTTP surface is versioned from the first commit. `/v1` may take breaking changes, every
  client in this repository updated in the same change, until a client outside this repository
  depends on it; from then on breaking changes mean a new version and a changelog. What a pool has
  stored changes only by a migration that keeps it
  ([ADR 81](../adr/0081-a-live-pool-changes-only-by-migration.md)). The surface itself is specified
  in [http-v1.md](http-v1.md).
- **No authentication in core.** The daemon authenticates and core does not, gaining no user, no
  credential and no notion that a request has an author
  ([ADR 27](../adr/0027-the-daemon-authenticates-and-core-does-not.md)).
- Everything that leaves the pool carries identity and provenance, per
  [standards.md](../standards.md) — **where the destination writes it, and in that document's own
  words wherever it does**. A
  markdown kind can be told to write no frontmatter, as a setting on the destination and as an
  argument on one capture, and a note written that way carries no id, no capture time and no
  `derived_from`. The pool still holds all of it, and the routing record still says where the note
  went; what is given up is the file being traceable on its own. Absent means none, so a
  destination that never said writes none. **Tags are a second switch beside it**, on the same terms. They are not provenance —
  `standards.md`'s vocabulary does not name them — so where they go is a question about a vault's
  own conventions rather than about traceability. The switch is **`hashtags`**, a boolean. On, the
  tags go as `#tag` at the foot of the note and out of the block; off, they go among the
  frontmatter where there is one and nowhere where there is not. A boolean beside the frontmatter
  switch has no setting that means nothing. A note
  carrying them in its body still carries none of them in a block it is also writing. **A trigger tag
  goes with neither unless asked**: it is the pool's record of why the item
  went where it went rather than anything about the item, and it reads as noise in a vault that
  never heard of the template. Every tag under `route/` is left out, declared or not — the
  namespace is reserved for the purpose and a renderer knows tag names and no templates — and a
  `triggerTags` argument on the capability, absent meaning off, sends them with the rest. A
  template may save it, so one destination that wants them has them on every route it makes. The
  are.na kind copies the note's frontmatter into a block's metadata and leaves them out on the
  same terms, with no argument to send them. Local-only is the default for every provider; anything
  that sends content off-box is opt-in and named on the item.

---

## Prior decisions

Recorded in full under [docs/adr/](../adr/). In brief:

- **[The pool is a database](../adr/0001-pool-is-a-database.md)** — file-backed stores make
  external edits expensive, and the cost falls on reading files back, not writing them. A
  lossless write-only mirror buys ownership without reconciliation. *Amended 2026-08-03*:
  SQLite is the first driver, not the decision; core is storage-agnostic and states its
  requirements, including all-or-nothing application per domain operation, through a transaction
  handle core holds.
- **[Core is a host-agnostic library](../adr/0002-core-is-a-host-agnostic-library.md)** — the
  daemon is one host, not the architecture. The seam is nearly free now and expensive later.
- **[Clients hold an outbox; pools do not replicate](../adr/0003-clients-hold-an-outbox-pools-do-not-replicate.md)**
  — the real axis is reachability, not connectivity. Immutable id-addressed captures make
  offline sync need no merge.
- **[Purge leaves a minimal tombstone](../adr/0004-purge-leaves-a-minimal-tombstone.md)** — a
  delete that silently doesn't is the worst property a delete can have.
- **[TypeScript now, Rust later](../adr/0005-typescript-now-rust-later.md)** — iteration cost
  dominates while the model churns; Rust would exclude only JS hosts, and only as owners.
  Core is written as idiomatic TypeScript, without portability rules.
- **[Suggestions and artifacts](../adr/0006-enrichment-splits-into-suggestions-and-artifacts.md)**
  — only one of the two awaits a decision, and accepting must not discard provenance.
- **[Enrichments declare their needs](../adr/0007-enrichment-steps-declare-their-needs.md)** — one
  mechanism covers unconfigured providers, opt-in enrichments and unmet inputs, and keeps item status
  answerable.
- **[Adapters are in-process, wired by the host](../adr/0008-adapters-are-in-process-and-wired-by-the-host.md)**
  — direct calls, but the dependency points inward so core stays portable.
- **[Versioned API, mutable until the first real pool](../adr/0009-versioned-api-mutable-until-first-real-pool.md)**
  — the freeze is triggered by a checkable event, not by a feeling.
  [ADR 81](../adr/0081-a-live-pool-changes-only-by-migration.md) answers it for what a pool has
  stored, which changes only by a migration that keeps it; `/v1` stays free until a client outside
  this repository depends on it.
- **[Feed and queue sort differently](../adr/0010-feed-and-queue-sort-differently.md)** — each
  surface's default order is the one its job requires. Both sort by capture time
  ([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)), and the queue's job is done
  by what it holds rather than by a second key.
- **[An append-only action log](../adr/0012-core-keeps-an-append-only-action-log.md)** — every
  mutation is recorded for tracing; state stays authoritative and nothing is ever derived from
  the log.
- **[Assets name, blobs store](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)**
  — a filename is user data and must survive a round trip, so the human name and the
  deduplicated content live at different layers. Supersedes ADR 1's asset addressing.
- **[The asset registry is pool state](../adr/0016-the-asset-registry-is-pool-state.md)** — with
  the registry split across a port and the store, the sweep's subject was nameable by neither and
  a release moved two counts that could not be written together. The rows move into the pool and
  the port narrows to bytes. ADR 13's model is untouched; only the boundary moves.
- **[Pagination by domain position](../adr/0014-pagination-by-domain-position.md)** — an opaque
  cursor bought nothing a store's sort key does not already make public, and offsets drop rows
  in a domain where inserts land behind the reader. Supersedes ADR 10's cursor clause.
  *Amended 2026-08-11*: the abandoned surface covers work of every job kind, not enrichment
  alone.
- **[The mirror record is authoritative; the markdown is a
  rendering](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md)** — a
  payload's content is open-ended JSON, so markdown cannot carry losslessness for most payload
  types. The files divide by audience instead, and nothing ever parses the readable one.
  Supersedes ADR 1's capture-`.md` + state-`.json` split.
- **[Delivery is asynchronous, and retried only on
  evidence](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)** — most destinations
  are remote and unreachable for ordinary reasons, and a decision that evaporates because a server
  was restarting is one the person must make again. Delivery is not idempotent, so an automatic
  retry needs proof that nothing was delivered.
- **[Every decision that makes a delivery waits a short
  window](../adr/0069-every-decision-that-makes-a-delivery-waits-a-short-window.md)** — with one-tap
  template routes from the item there is no review left to stand in for one, and `undo` is honest
  only while nothing has been written. Amends ADR 17's inline attempt and ADR 37's exception for a
  hand route.
- **[A job's subject names what it is
  about](../adr/0018-a-jobs-subject-names-what-it-is-about.md)** — an optional field per job kind
  is a shape that rots, each with its own paired constraint and no way to say which combinations
  are real. Closes the "must a job be about an item?" question and unblocks the asset sweep.
- **[A destination converts, and the delivery records what
  went](../adr/0019-a-destination-converts-and-the-delivery-records-what-went.md)** — one item goes
  to many destinations in many dialects, so amending the capture into any one of them is a dead
  end. The reshaping belongs to the delivery, which is already asynchronous and leased, and the
  bytes that landed are recorded so provenance covers *what* and not only *where*.
- **[An item is editable until it is
  processed](../adr/0021-an-item-is-editable-until-it-is-processed.md)** — immutability is owed to
  the copy that left, so nothing but routing, archiving or being revised fixes a capture. A
  revision stops being a version of an item and becomes an ordinary capture holding a trace, which
  removes the feed tie. Supersedes ADR 11 and ADR 10's key clause. *Its sealing clause is amended
  by [ADR 53](../adr/0053-a-reservation-nothing-has-tried-does-not-seal-a-capture.md)*: a
  reservation nothing has tried seals nothing, since nothing could have left.
  [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md) revises
  only a line's head, so revisions form a chain and a line never forks.
- **[The feed may be read by when each item was processed](../adr/0065-the-feed-may-be-read-by-when-each-item-was-processed.md)** — a reader's choice of
  key on the feed, beside capture time, which stays the default. It counts processing decisions
  alone and leaves out edits, classification, enrichment and deliveries landing, so it is not
  `modifiedAt`. Supersedes ADR 10's feed-key clause for that reading only.

---

## Open questions

- [ ] 2026-08-02 — The routing-rule table: how rules are expressed, how fan-out to several
      destinations is presented, and whether a rule may ever be trusted to fire unattended.
      *Half closed 2026-09-07*: the last part is answered, and answered by not needing a rule. A
      **routing template** holds the decision and a trigger tag applies it, so a saved decision
      fires unattended because a person applied it — no condition is evaluated and nothing watches
      the pool ([ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)).
      What is still open is the table itself: **conditions** — a rule that fires on what an item
      *is* rather than on a gesture — **fan-out** to several destinations from one gesture, which
      also reopens what *cancel* means when one of two has landed, and **precedence** between rules
      that both match.
- [ ] 2026-08-02 — Whether removing an accepted tag should suppress that suggestion permanently,
      or only until the next revision.
- [ ] 2026-08-02 — Auto-archive: whether it is wanted at all, and after how long.
      `action-plan.md` lists this as a question the Obsidian trial should answer.
- [ ] 2026-08-02 — Where transcript correction happens: delegated to a provider's own interface,
      or a minimal editor in notemap.
- [ ] 2026-08-02 — Whether routing copies an asset to the destination or leaves a reference, which
      probably differs per destination. *Half closed 2026-08-13*: the filesystem destination
      **copies**, because a reference into notemap's blob layout breaks the moment notemap moves,
      and a vault has to keep working without it. The mechanism is settled generally — an adapter
      is handed each asset with its filename and a lazy stream — so what remains is whether any
      destination ever wants a reference instead.
- [ ] 2026-08-02 — Multiple pools per user, and multi-user operation. Nothing decided forecloses
      either; neither is designed.
- [ ] 2026-08-13 — What a destination names a file, when the domain has no title. A capture is an
      open-JSON payload and nothing in it is a title, so the filesystem destination derives from
      the first line of text and falls back to the item id. Serviceable for text, ugly for
      everything else. A title is plausibly an artifact — an enrichment could produce one — which
      would answer this and several conversion questions in `todo.md` at once.
      *Noted 2026-09-07*: a **routing template** answers it for the person who configured one —
      `research/{{captured_at}}.md` is a filename they chose, expanded per item — but that is an
      answer somebody had to write down. The general case, for a capture nobody has configured a
      template for, is still a title nobody has.
      *Narrowed 2026-11-01*
      ([ADR 68](../adr/0068-a-derived-note-name-is-a-short-slug-and-is-never-appended-to.md)): what
      the derived name is, for every script, is settled, and a taken one no longer files one capture
      into another's note. A title is still what nobody has.
- [ ] 2026-08-13 — Whether a capability may declare itself idempotent, and so opt into retrying a
      delivery whose outcome is unknown. ADR 17 abandons those deliberately, being conservative for
      adapters that can promise nothing. A content-addressed store or an API taking an idempotency
      key could promise more.
- [ ] 2026-08-11 — Action log retention: whether entries expire at all, and whether expiry is per
      kind. [ADR 12](../adr/0012-core-keeps-an-append-only-action-log.md) left it to be decided
      when the log's size becomes noticeable in practice. Nothing prunes it today, and the only
      way to shrink it is the clear operation, which is a decision rather than a policy.

---

## Acceptance criteria

- A capture submitted twice with the same client-generated id produces exactly one item.
- A capture whose source reports a capture time three days old appears at its chronological
  position in the feed, not at the position its arrival would give it.
- Editing an unprocessed item changes it in place and creates no revision, however old the item
  is and whatever has been captured since. Its position in the queue does not change.
- Editing a processed item appends a revision: an item with its own id, its own capture time of
  now and its own source identity, appearing at the newest end of the feed and in the queue, while
  the item it came from stays readable and unchanged where it was.
- Editing an item routed or filed by a trigger tag, while the window is still open, changes it in
  place: it stays out of the queue, and the delivery carries the edited words. The same edit once the
  delivery has been claimed, or after a first attempt failed, appends a revision.
- Editing that same processed item a second time is refused as `not-head`, naming the revision,
  which is what the next edit goes to.
- An edit resent after a lost response answers with the revision it already made, and the pool
  holds one revision rather than two.
- An item that has been routed no longer appears in the queue and still appears in the feed,
  with a record of where it went.
- An item routed to two destinations carries two routing records.
- An item read from the feed says how many records it holds, how many are pending, and where they
  went; one that has been nowhere says nothing at all, and one whose last reservation was
  cancelled says nothing again.
- The tags in use name every tag the pool carries, counting an archived item and a revised one
  alike, and drop a tag the last item carrying it lost. Each also counts the unprocessed items
  carrying it, which excludes an archived, a routed and a revised one.
- Read through a filter of two tags, the feed, the queue and the archive each answer only the items
  carrying both, paged from a position in either order; a tag nothing carries answers an empty
  page, and a tag that trims to nothing is refused as `tag-invalid`.
- Read through words, the feed, the queue and the archive each answer only the items whose text or
  attachment names hold every term, without regard to case or accents, in any script, and
  whatever parts a term's words: `to-watch` answers an item saying `to watch`; an item
  amended answers to its new words and not its old; words over 200 UTF-16 code units are refused as
  `words-too-long`.
- Read through `routed` and `archived` and a tag, the feed answers the items carrying the tag that
  are routed, archived or both; through a destination, only items holding a record naming it,
  pending included; through a source, only items captured through it.
- Read by processed at, the feed puts first the item most recently routed, marked, archived or
  revised from; editing or tagging an item or a delivery landing does not move it; cancelling the
  reservation that set it moves it back to the latest decision left. Read by capture time, none of
  these move it.
- Every item answers `processedAt`, equal to its capture time where nothing has processed it.
- Tagging an item that has been routed and revised succeeds, and the tag does not appear on the
  revision.
- Routing answers a pending record and `until`, takes the item out of the queue, and attempts
  nothing until the undo window has closed; the delivery job then lands it with a pointer.
- Cancelling inside the window removes the reservation and returns the item, and nothing reaches the
  destination; cancelling after it landed is refused as `not-pending`.
- A delivery to a destination unreachable when its job runs leaves the record pending after that
  first attempt, and the delivery job succeeds once the destination returns.
- A destination that refuses a delivery abandons it on the first attempt, leaves no routing record,
  and returns the item to the queue.
- A delivery abandoned after exhausting its retries removes its routing record, returns the item to
  the queue at its original position, and appears on the abandoned-work surface naming that item.
- A delivery whose lease expired with no outcome reported is abandoned rather than retried, and is
  distinguishable on that surface from one the destination refused.
- Cancelling a pending delivery removes its record and returns the item to the queue.
- An item purged inside its window is never handed to the destination.
- An adapter receives every asset the payload and artifacts reference, under the filename it was
  uploaded with, and can read the bytes without reaching any store.
- A capability that accepts no asset-bearing payload type never causes an asset stream to be
  opened.
- An archived item does not appear in the queue, does appear in the archive, and can still be
  routed from there.
- An item marked processed by hand leaves the queue, stays in the feed unarchived, and carries
  a routing record naming the user as destination.
- Editing a routed item whose delivery has been tried, or that was marked processed by hand,
  produces a revision that carries its tags with their attribution, carries
  none of its routing records or archive state, and appears in the queue; the item it came from
  keeps its routing records and stays out of the queue.
- Cancelling the only delivery of an item that has not been revised returns it to the queue and
  makes it editable in place again. Doing the same to an item that has been revised returns it to
  neither.
- Accepting a tag on an item does not change its position in the queue.
- Purging an item removes that item alone, its assets where unreferenced, and its mirror files; a
  client that had cached it learns it is gone on its next sync. A revision made from it survives,
  in the queue, its `revisionOf` naming a tombstone.
- Purging an item that has been routed or revised exposes, before proceeding, the destinations it
  reached and the revisions made from it. The warning itself is the host's; core's obligation is
  that both are on the item without asking for them.
- An archived item can be unarchived, and returns to the queue at its original position.
- A batch acts on an id named twice once. Sent again, it answers the reservation it made and skips
  an item another tag reserved and an item it already archived.
- The queue read newest first answers the same items as oldest first, in the opposite order, and a
  position taken from one continues the other from the same place.
- A pool rebuilt from its mirror and assets is equivalent to the original: same items, same
  order, same classification, same artifacts and corrections, same routing records.
- Deleting or editing a mirror text file leaves the pool unaffected.
- Editing a blob outside notemap is reported as a change rather than passing unnoticed.
- An upload under an id the pool already holds answers that asset where its content, filename and
  media type agree, and is refused where any of them does not.
- The same bytes uploaded under two filenames produce two assets and one blob, and downloading
  either returns the filename it was uploaded with.
- An upload whose capture never arrives leaves an unreferenced asset that is eventually swept,
  and never a reference that outlives the item.
- Purging one of two items that share an asset leaves the asset and its blob intact.
- A blob no asset and no routing record names is deleted once it has gone unput for the grace
  window, and no interleaving of an upload with a reclaim leaves an asset naming bytes that are
  gone.
- With no providers configured, every enrichment reports unavailable, and items remain
  fully classifiable, archivable and routable.
- An enrichment interrupted mid-run becomes eligible again and does not produce a duplicate
  artifact.
- An enrichment that keeps failing is eventually abandoned rather than retried forever, and the
  item then reports that nothing further is coming.
- A failure reported as not worth retrying is abandoned on the first attempt.
- An abandoned enrichment appears on the surface listing what needs attention, carries what went
  wrong, and runs again when requested by hand.
- Accepting a suggested tag produces a tag attributed to the provider that suggested it;
  removing that tag and re-running enrichment produces a new pending suggestion rather than
  restoring the tag.
- The entry recording a capture is timed by its arrival, not by the capture time its source
  reported, and is the only place that arrival appears.
- An attempt at work that failed appears in the log; one that succeeded does not.
- The log can be read for an item that has been purged, and answers that item's entries rather
  than refusing.
- A position taken from a newest-first read of the log continues an oldest-first read from the
  same place.
- A destination refuses a payload type it does not declare support for, rather than delivering
  an approximation, and refuses a capability it never declared at all.
- A template saved with a pattern naming a field or a format nobody declared is refused when it is
  saved, and one that saved expands against every item without a second refusal.
- Two templates cannot claim the same trigger tag, and neither can claim one outside `route/`.
- Repointing an established template at another destination leaves it unestablished, so its next
  delivery makes the folder rather than requiring one that was never there.
- Deleting a destination a template names goes through and says which templates it stranded;
  deleting one a routing record names is still refused.
- A template applied to a capture made at 22:32 with an offset of two hours files it under that
  day, and one made with no offset at all files it under the day the host's fallback zone was in.
- Tagging an item with a trigger tag leaves it holding the tag and one pending reservation, or
  holding neither: there is no state in which it carries the tag and nothing is coming.
- Nothing is handed to the destination while the window is open, and the delivery becomes claimable
  only once it has passed.
- Untagging a trigger tag whose record still stands is refused, and the item still carries it;
  the same call after the record is cancelled succeeds. Tagging with a trigger tag whose template
  already has a record on the item applies the tag and reserves nothing further.
- Cancelling inside the window removes the reservation, removes the trigger tag, and returns the
  item to the queue; a first attempt that is abandoned does the same. A delivery that landed keeps
  the tag.
- The same template taken by hand in a composer takes its trigger tag off the item when its
  delivery is cancelled, as a tag-fired one does — including where the item wore that tag before
  the template existed, which fires nothing and means nothing until a decision gives it a meaning.
- A trigger tag whose template names a destination that was deleted or retired is refused, and the
  item is left carrying neither the tag nor a record. The same tag on a capture is dropped and the
  capture stands.
- An `establish` template creates its folder on the first delivery that lands and requires it after;
  editing its arguments makes it establish again.
- A capability whose place field is called anything at all is folder-checked, and one that marks no
  path field is not checked rather than checked against nothing.
- A template whose capability splits its path into folders and a leaf is checked against every
  folder of the folders field, the deepest included.
- A template against a destination with no folders and a fixed set of places saves, expands the
  patterns in the fields that have them, leaves the fixed value untouched, routes and fires from a
  trigger tag, with no change to core.
- A file that is still being written is not ingested until it is complete. Not built: there is no
  file source.
- Core can be instantiated twice over two different pools in one process without interference.
