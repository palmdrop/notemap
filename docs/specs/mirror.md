# Spec: The mirror on disk

**Status**: Draft
**Last updated**: 2026-12-12
**Shipped**:

- 2026-12-12 — **A mirror runner releases the leases of mirror jobs it had not started when its batch
  stops on a throw**, and extends each to its full length just before its write. The runner is
  shared with deliveries. ([plan](../plans/audit-2026-12.md))

- 2026-10-30 — **A rendering's frontmatter is snake_case throughout.** `wasRevisionOf` is `revision_of`, and `wasAttributedTo`, which repeated `capture_source`, is gone. ([plan](../plans/provenance-keys-one-case.md))
- 2026-10-26 — **A mirrored routing record carries `withdrawnAt` and `pointers`.** ([plan](../plans/withdraw-a-routing-record.md), [ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md))

- 2026-10-21 — **Nothing new is mirrored for when an item was processed**: it is derived from
  what a record already carries, which is what a rebuild will recompute it from.
  ([plan](../plans/feed-reading-options.md))

- 2026-10-20 — **An item's record carries the head it continues and its source's word.** Both are
  in the `.json` and neither in the rendering's frontmatter.
  ([plan](../plans/relay-re-reads-and-local-edits.md),
  [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md))

- 2026-10-19 — **A template's record carries what it asks for.** ([plan](../plans/template-arguments.md), [ADR 63](../adr/0063-a-template-may-ask-for-an-argument-each-time-it-is-applied.md))

- 2026-10-16 — **A mirrored item holds only delivered routing records, on both sides.** The rule
  was already stated here and kept by the projection; now the record's type cannot hold a pending
  one, and reading a file that names one refuses it as malformed rather than restoring a
  reservation. ([mirror-holds-only-delivered-routes](../plans/mirror-holds-only-delivered-routes.md))

- 2026-10-12 — **The writer says how much the mirror holds.** `MirrorWriter.footprint()` walks the
  tree and answers records, files and bytes — records and files apart, since an item is a `.json`
  and a `.md` beside it, so any other ratio surfaces a rendering that never landed. A crashed
  write's temporary is in neither, and where the root is stays the host's.
  ([plan](../plans/what-notemap-takes-on-disk.md), [ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md))

- 2026-09-24 — **The mirror carries pool settings, its fourth unit and third non-item one.** A pool
  setting is a value someone changed about the pool itself, and writing always writes a row — a
  value equal to the default included — so there is no delete path to grow a repair for. One
  `.json` per setting under `pool-mirror/settings/`, beside the destinations and templates
  directories and on the same terms: no rendering, and a write owed when one changes. Rebuild is not
  built, so nothing reads these records back yet.
  ([ADR 50](../adr/0050-pool-settings-are-pool-state.md),
  [a-pool-holds-settings](../plans/a-pool-holds-settings.md))

- 2026-09-10 — **A mirrored routing record says what words went.** Where a delivery carried its
  own content, the record's destination target holds it beside the arguments, so a rebuilt pool
  answers which of two wordings reached which destination. Nothing new in the file's shape: it is
  one more field of a target that was already opaque JSON.
  ([routing-edits](../plans/routing-edits.md),
  [ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md))

- 2026-09-07 — **One renderer, and an attachment drawn by its media type.** The payload types
  collapsed into `note` ([ADR 38](../adr/0038-text-and-image-collapse-into-one-payload-type.md)),
  so the two renderers this spec described became one: attachments in slot order above the prose,
  each embedded where its media type is an image and linked where it is not — a recording beside a
  note is no longer written as a picture that will not draw. The migration that rewrote existing
  `image` payloads enqueues the mirror write each one owes, so the copy is not left describing
  items that no longer exist that way. ([plan](../plans/memos-relay.md))

- 2026-09-07 — **The mirror carries routing templates, its third non-item unit.** A template is
  something a person set up and would otherwise recreate by hand, which is the argument
  destinations already won; and a routing record now names the template it came from, which is the
  argument items already made. One `.json` per template under `pool-mirror/templates/`, beside the
  destinations directory and on the same terms — no rendering, a write owed when one changes.
  ([plan](../plans/routing-templates.md),
  [ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md))

- 2026-09-04 — **A mirrored routing record says what was sent, not only where.** A delivery may
  now record the content it produced, and the record carries its blob hash, its media type, a
  prose note about what could not be carried, and a URL where the destination offered one. No new
  body of content: the bytes are a blob in `assets/`, which the pool and the mirror already share,
  so the record names them exactly as it names an asset's.
  ([plan](../plans/delivery-output-and-preview.md),
  [ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md))

- 2026-08-25 — **The pool identity this spec has been asserting is readable now is.** A pool mints
  one when it is created and answers the same one for as long as it exists; `GET /v1/health` serves
  it ([http-v1.md](http-v1.md#health)). Rebuild is still unbuilt, so what a rebuilt pool answers is
  a consequence of a rebuild making a new pool rather than something a test has watched happen.
  ([plan](../plans/client-minted-assets-and-health.md))

- 2026-08-24 — **`revisedInto` is derived, so the mirror does not carry it.** A revision is
  mirrored as the capture it is, holding its own capture time and the `revisionOf` link; the item it
  was made from is written again because being revised moves its `modifiedAt`.
  ([plan](../plans/editable-until-processed.md),
  [ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md))

- 2026-08-18 — **The mirror carries destinations, its first non-item unit.** A delivered routing
  record names a destination, so a mirror of items alone would rebuild a pool whose records refer to
  destinations it cannot produce. A destination record is defined and serialised beside the item
  record, retired ones included; a write is owed whenever one changes and a removal when one is
  deleted, on the same terms as an item's; and the filesystem driver writes them under their own
  directory. Verify and repair still do not exist, so they do not reach them yet.
  ([plan](../plans/destinations-in-the-pool.md),
  [ADR 20](../adr/0020-destinations-are-pool-state.md))
- 2026-08-14 — **A delivery reaches the mirror when it lands, and not when it is decided.** A
  routing record carries its state, and only the delivered ones are projected into a record — so an
  item whose delivery is still pending mirrors as unrouted, and a rebuild from those files would
  restore it unprocessed rather than restoring a promise nothing is left to keep. Resolving a
  delivery enqueues the write it owes; minting a reservation enqueues nothing, and abandoning or
  cancelling one leaves nothing to undo. ([plan](../plans/delivery-machinery.md),
  [ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md))
- 2026-08-14 — **Archive state and routing records reach the mirror.** Both were already in the
  record's shape and neither could ever appear in one: nothing could archive an item, and its
  routing read as empty by construction. Archiving, unarchiving and marking an item processed each
  enqueue the write they owe, in the transaction that caused them, and a record now carries the
  routing log the pool actually holds. The debt rule needed no change to cover them, which is what
  it was widened for. ([plan](../plans/queue-drains.md))
- 2026-08-12 — **`assets/` is real, and a rendering can point into it.** A local filesystem blob
  store (`@notemap/blob-fs`) writes content-addressed blobs under `assets/<2-char shard>/<sha-256>`,
  and the daemon wires it. A record can no longer fail to be made: references resolve against rows
  in the same pool, so `asset-missing` left the non-retryable list. A renderer is now told which
  directory it is writing into and may be handed the blob driver's `pathFor`, which is how a
  rendering emits a markdown image pointing at the blob itself rather than at a copy.
  ([plan](../plans/asset-upload-and-images.md))
- 2026-08-12 — **Frontmatter strings are single-quoted.** The YAML library is now `js-yaml`,
  which ships ESM: `yaml` is CommonJS on node, and the `require("process")` inside it survived
  into the daemon's ESM bundle as a call that throws on load. Values are still quoted without
  exception and keys still are not, so nothing reads back as a number, a bool or null; only the
  quote character changed. A smoke test now runs `dist/main.js`, which is what nothing did.

- 2026-08-11 — **The writer half.** The mirror record, its canonical serialisation and its parse
  live in core, proved lossless by a property test over generated pools. Mirror jobs can be
  claimed, coalesce against unleased jobs only, and are claimable only when their item has no
  write in flight. A local filesystem driver (`@notemap/mirror-fs`) writes a record and a
  rendering per item, atomically, record first. The daemon wires it, polls for owed writes, and
  captures normally with it turned off. **Rebuild, verify and repair are not built**, so what
  exists today is a complete copy that notemap cannot yet read back.
- 2026-08-11 — **Review fixes.** Coalescing counts *pending* jobs, so an abandoned job no longer
  swallows the writes its item goes on to owe, and a retry whose rival is already pending is
  dropped rather than rejected. Removal matches the id inside a record instead of the filename,
  which was deleting every item whose id merely ended with the one asked for. Filenames fold
  case. A missing asset carries its own non-retryable code. The frontmatter block is emitted by
  a YAML library and its key mapping is exhaustive over `ItemRecord`, so a field added to the
  domain fails to compile until someone decides where it goes. `MirrorReader` now describes what
  a record mirror holds. ([review](../reviews/mirror-writer-2026-08-11.md))
  ([plan](../plans/mirror-writer-first-slice.md),
  [ADR 15](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md))

---

## Outcome

Everything worth keeping accumulates as plain files while notemap runs, without notemap ever
reading them back. A lost pool is rebuilt from the mirror and the assets alone, and
uninstalling notemap costs nothing but the tooling.

---

## Scope

### In scope

- The **mirror record**: what one item's durable state is on disk, what is left out, and how it
  is serialised.
- Write semantics: what makes a mirror write owed, when it happens relative to the pool write,
  and what a failed write means.
- The on-disk layout and file formats of the local filesystem driver, including `pool-mirror/`.
- Rebuild of a pool from mirror and assets, and the verify/repair operation.

### Out of scope

- The mirror as an interop surface. It is a safety net; nothing builds against it
  ([standards.md](../standards.md#conformance)).
- Routed-output formats at destinations — the router's concern, per
  [standards.md](../standards.md#routing-dialects-one-item-many-destinations).
- The layout of `assets/`, which belongs to the asset-store driver
  ([ADR 13](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)). It appears
  here only because the backup unit spans both and a rebuild needs both.
- What a client does once it learns its pool was rebuilt — [sync.md](sync.md).

---

## Behavior

### What the mirror carries

The unit is the **mirror record**: one item's complete durable state, sufficient on its own to
restore that item. It carries

- the item — its id, source and source item id, capture time, content time, revision link,
  the head it `continues` and the **source's word** where it keeps one (added 2026-10-20,
  [ADR 64](../adr/0064-a-re-read-answers-to-the-source-word-and-a-divergence-continues.md)),
  archive state, and its tags with their attribution. Neither of the two is in the rendering's
  frontmatter, so the `.json` alone carries them;
- the payload — type, content, metadata, and its asset references;
- the assets those references reach, each with its id, filename, media type, size and blob
  hash, so a rebuild restores the same asset identities and a human can find the bytes. Not a
  picture's dimensions *(2026-10-08, [ADR 56](../adr/0056-the-pool-measures-a-picture-from-its-bytes.md))*: they are read from the blob, so a
  rebuild measures them again rather than restoring them;
- the item's artifacts, including corrections, each with its attribution and `correctionOf`
  link;
- the item's **delivered** routing records — a record still pending delivery is a reservation
  rather than durable state, and a rebuild that restored one would restore a promise no job
  exists to keep (added 2026-08-13,
  [ADR 17](../adr/0017-delivery-is-asynchronous-and-retried-on-evidence.md)) — each with the
  **output** its delivery reported, where it reported one: the blob hash, the media type and the
  prose note about what could not be carried, beside the pointer and the URL (added 2026-09-04,
  [ADR 33](../adr/0033-a-lossy-delivery-carries-its-output-and-a-preview-is-indicative.md)), and
  the **content** it was decided with, where the delivery carried words of its own rather than the
  capture's (added 2026-09-10,
  [ADR 45](../adr/0045-a-delivery-may-carry-its-own-content.md)) — a record whose words were the
  item's carries none, and reads exactly as every record written before this existed. A record
  carries `pointers` where its delivery made several things, and `withdrawnAt` where a person
  withdrew it, which a rebuild restores as it restores the rest of the record (added 2026-10-26,
  [ADR 66](../adr/0066-a-delivered-record-may-be-withdrawn.md));
- the item's `modified_at`, recorded for verification only and never restored.

It does not carry suggestions, decided or pending; enrichment states; jobs, leases or the action
log ([ADR 12](../adr/0012-core-keeps-an-append-only-action-log.md)); tombstones; or anything
derived, `revisedInto` included. This is the material-not-operational rule of 2026-08-03 held
to: what the user kept is mirrored, how notemap ran is not. A rebuilt pool therefore has no
history and no rejection signal, and both losses are accepted.

**Destinations are mirrored too, and were the mirror's first non-item unit** (added 2026-08-17,
[ADR 20](../adr/0020-destinations-are-pool-state.md)). A destination is pool state rather than
configuration, and a delivered routing record names one, so a mirror that carried only items would
rebuild a pool whose records refer to destinations it cannot produce. The unit is the destination
itself — id, name, kind, settings, retired — and **retired ones are carried**, because being
retired is exactly the state of a destination that records still name. A write is owed when one
changes, on the same terms as an item's, and verify and repair reach it the same way.

It is the one place the material-not-operational rule needs stating rather than reading off: a
destination is something the user set up and would otherwise recreate by hand, which puts it on the
material side, while the delivery cadence that drives it stays in `config.toml` and is not
mirrored.

**Routing templates are the third unit** (added 2026-09-07,
[ADR 34](../adr/0034-a-routing-template-is-a-saved-decision-and-a-tag-applies-it.md)), and are
carried on exactly the destination's reasoning twice over. A template is something a person set up
— a place, a filename pattern, a tag that applies it — and losing it means recreating it by hand,
which is the material side of the 2026-08-03 rule. And a routing record may **name** one, so a
mirror carrying only items and destinations would rebuild a pool whose records refer to templates
it cannot produce, which is the destination's own argument unchanged.

The unit is the template itself: id, name, destination, capability, the arguments **as patterns**,
the arguments it asks for *(2026-10-19)*, the folder mode, its trigger tag, when it was established
and its timestamps. The patterns are
mirrored **unexpanded**, because unexpanded is what a template is; what a decision expanded them to
is on the record that decision wrote. How much of the pool a template made is derived from the
records naming it and is not mirrored, on the rule that already keeps `revisedInto` out.

A template that names a destination the pool no longer holds is mirrored as it stands. Stranding is
an ordinary state a person repairs, not corruption, and a mirror that dropped the row would turn a
repairable template into one nobody can find.

**Pool settings are the fourth unit, and the third that is not an item** (added 2026-09-24,
[ADR 50](../adr/0050-pool-settings-are-pool-state.md)). A pool setting is a value someone changed
about the pool itself rather than about anything in it, and it is material a person set up and
would otherwise have to redo, which is the destination's argument a third time. The unit is the
setting itself: its name and its value. **There is no removal.** Writing always writes a row, a
value equal to the default included, so reverting a setting is an ordinary write rather than a
delete — the mirror never needs a job or a repair path to take a settings record away, which is the
one way this unit is simpler than the other three.

**An output's bytes need no home of their own.** They are a blob like any other, so a mirrored
record names a hash and `assets/` holds the content once however many records name it. A mirror
copied without `assets/` answers *where* an item went and no longer *what* went — the same loss a
missing blob is for an asset, and reported the same way rather than being fatal. A **preview** is
never mirrored, having never been stored anywhere: it is indicative, and the delivery that follows
it is what leaves a record.

**Media is stored once**, in `assets/`, referenced by both the pool and the mirror. Blobs are
content-addressed and sharded by hash prefix
([ADR 13](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)); a blob's name
is its own SHA-256, so drift is detected and reported, never silently absorbed. `assets/` is
therefore not browsable the way a folder of named files would be: a human who has lost notemap
finds the bytes by reading the record, which names them. The data is there and findable, not
arranged the way it arrived.

### The record is core's; the bytes are the driver's

Core defines the mirror record, its canonical serialisation and its parse. Every field in it is
domain vocabulary, and losslessness is a domain guarantee, so it is proved once — as a property
test over generated pools, with no filesystem — rather than by each driver separately
([ADR 15](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md)).

Serialisation is **canonical**: stable key order, and one spelling per instant. A timestamp is
an instant rather than a spelling ([core.md](core.md#constraints)), and a store is free to hand
one back in its own form, so without canonicalisation the byte comparison that verify performs
would report drift forever.

The driver decides where the bytes go: paths, layout, atomicity, and the entire human-facing
rendering. A different driver could put the same records in object storage without touching the
domain.

So the driver also answers **how much it holds** *(added 2026-10-12,
[ADR 60](../adr/0060-a-driver-answers-how-much-it-holds-and-the-host-owns-the-paths.md))*:
`MirrorWriter.footprint()` answers **records, files and bytes**, walked when asked. Records and
files are apart because an item is a `.json` and a `.md` beside it — `1,204 records, 2,408 files`
says the pairs are whole, and any other ratio surfaces a rendering that never landed, which nothing
else notices while verify is unbuilt. Everything the mirror holds counts as a file, the non-item
records included; what a crashed write left behind does not, being the driver's own debris under
its temporary prefix rather than something the mirror holds. Where the root is is not answered: the
host handed it over, and it is the host that asks the filesystem how much room is left there.

Because a job carries no snapshot, core also answers **the record for an item as it stands now**,
which is what whatever performs a write asks for at the moment it writes. That is a read of the
pool, not of the mirror; nothing about it can reach a mirror file, and nothing in it can fail —
an item is either there or it is gone.

### What makes a write owed

**Every mutation that changes mirrored material enqueues a mirror job for that item**, in the
same transaction as the mutation itself. A capture, an amendment, a revision, a tag added or
removed, an archive or unarchive, an artifact or a correction, a routing record: each leaves the
pool owing the mirror a write, and a mutation committed with nothing recording that debt would
never be written and nothing would notice. A destination created or changed, a template saved or
edited, and a pool setting changed each owe a write the same way, on the unit they are about rather
than on any item.

**A routing record owes a write when its delivery lands, not when it is decided** (added
2026-08-13). Minting a reservation changes nothing the mirror carries, so it enqueues nothing;
resolving one to delivered does, and so does removing a delivered record by purge. A reservation
that is abandoned or cancelled was never mirrored and leaves nothing to undo.

Jobs **coalesce against pending jobs only**. A mutation arriving while an item already has a
pending, unleased mirror job adds nothing — that job will write the current state when it runs.
A mutation arriving while the item's only mirror job is *leased* enqueues a new one, because the
host holding that lease has already read the state it is writing and would otherwise absorb the
mutation into a write that cannot contain it.

**Abandoned jobs are not pending** (decided 2026-08-11). An abandoned job records a failure a
person has to look at; it is not a write that is still going to happen, so it holds no slot and
a later mutation — or a repair — enqueues afresh. Treating it as pending made it swallow every
write its item went on to owe, which is exactly the loss the debt rule exists to prevent. A job
that ends by being *retried* while a rival is already pending is dropped instead: the rival
writes state read fresh, so it says everything the retry would have. An abandoned job stops
being reported once a later write for that item succeeds — the failure it names is settled.

A mirror job is **claimable only when its item has no leased mirror job**. At most one write per
item is ever in flight, so two writers never race on one file and a write carrying older state
can never land second. At most two mirror jobs exist for an item at any time.

The writer writes the item's current state, read fresh. A job carries no snapshot.

### Writing

A write produces two files, in this order:

1. The **record**, serialised canonically, written to a temporary name in its target directory,
   flushed, and renamed over the target. The rename is atomic within a directory, so a crash
   leaves either the previous complete record or the new one, never a truncated file that a
   rebuild would read as authoritative.
2. The **rendering**, produced by the host's renderer for that payload type, written the same
   way.

Material is durable before presentation is attempted. A renderer is host-supplied code, and a
bug in it must not keep material out of the mirror.

**A record without its rendering is therefore a state the mirror can be in** (stated 2026-08-11),
and an expected one: an abandoned rendering leaves it so indefinitely. It is not drift and it is
not a torn write — the record is complete and a rebuild reads only the record. Verify reports the
missing rendering, and a repair rewrites the pair. The reverse — a rendering with no record — is
a stray, because nothing ever writes one in that order.

### The markdown is a rendering

Nothing ever parses the `.md`. It exists for a person who has lost notemap, and losslessness
rides entirely on the record beside it, so **a renderer may be as lossy, opinionated and pretty
as it likes** — dropping fields, reordering, summarising, emitting a dialect that suits wherever
those notes were destined. This is worth stating because the instinct on reading "mirror" is
that everything on disk must round-trip, and here half of it deliberately does not.

Renderers are wired by the host, per payload type, because a payload's content is an open JSON
object and nothing in core knows which part of it is prose. A payload type with no renderer
falls back to the driver's default: frontmatter and a fenced JSON block of the content, whose
fence is made longer than any backtick run inside it — a payload's content is open JSON and may
hold one of any length. A
renderer that throws **fails the job**, so a broken renderer is visible rather than silently
degrading into JSON blocks — and because the record is already durable by then, nothing is lost
while it is broken.

**A rendering may point at a blob, and never copies one** (added 2026-08-11). An image renders as
a markdown image whose target is the blob's own file, relative to the rendering — `assets/` is
shared and written once, and a second copy beside the `.md` would double every photo on disk for
a link. The path scheme is the blob driver's, so the renderer is handed that driver's `pathFor`
at wiring time and is told which directory it is writing into; the mirror learns no second layout.
Two things follow and are accepted: a blob file has no extension, so a viewer that guesses by
suffix will not preview it, and the alt text carries the **filename** — the only place in the
readable file that says what the bytes were called.

**Frontmatter is the driver's, not the renderer's.** The driver emits a fixed block from the
record — identity, capture time and source, tags, and the provenance relations of
[standards.md](../standards.md#identity--provenance-the-cross-app-glue) — and the renderer
supplies the body, plus any extra keys, which may not shadow the fixed ones. Provenance is a
standing guarantee and not something a host's renderer may drop.

### When a write fails

Mirror jobs report an outcome the way enrichment jobs do, and every attempt is an entry in the
action log.

- A **retryable** failure — the folder is offline, the disk is full, a mount is stale — retries
  indefinitely with capped backoff. The work is genuinely still owed and will eventually
  succeed, and a bounded limit would abandon every pending job at once the first time a synced
  folder went away for a day.
- A **non-retryable** failure — a renderer that throws, a record that will not serialise — is
  abandoned on the first attempt. It will fail identically on every attempt, and retrying forever
  would keep it off the surface that exists to say something needs a person.

**An unrecognised failure is retryable.** That default is deliberate: giving up on work that is
genuinely still owed loses material until someone runs a repair, where retrying something
hopeless costs a row on a surface that already says it needs a person. It follows that a case
worth abandoning has to *say so*, rather than falling through to the default (decided
2026-08-11).

**A missing asset is no longer one of them** (amended 2026-08-11). A record used to be assembled
by resolving each reference through the asset store, which could answer that it had no such
asset, so projecting a record was itself a way for a write to fail. Assets are now rows in the
pool beside the references that count them
([ADR 16](../adr/0016-the-asset-registry-is-pool-state.md)), and a foreign key makes an
unresolvable reference impossible — so **the record a write asks for cannot fail**, and
`asset-missing` leaves the list. A blob's bytes are not in the picture either: the mirror writes
no blobs. `assets/` is written once by the blob store and shared, and a record names a blob
rather than carrying it, so nothing about a missing or drifted blob can fail a mirror write.
Deep verify is what reports one. Rebuild takes the same stance on the same fact, and correctly: a
missing blob is reported and never fatal, because by then nothing can be done about it.

Abandoned mirror work appears on the same surface as abandoned enrichment
([core.md](core.md#enrichment)), so one read answers "what needs me". Repair re-enqueues it, and
the abandoned row stops being reported once that write lands.

### Purge

Purge removes an item's mirror files. The removal is a **job carrying the item's bare id**,
enqueued as purge deletes the item's other jobs, and it therefore outlives the item it is about.
It inherits leasing, retry, abandonment and the abandoned-work surface: a purge whose files could
not be deleted is visible rather than silent, which is what [ADR
4](../adr/0004-purge-leaves-a-minimal-tombstone.md) demands of the one destructive operation.

Blobs are not the mirror's to free. An asset is released when its last item goes, and a blob by
the reclaim once nothing names it.

### Layout — the local filesystem driver

```
notemap/
  state/notemap.db                 <- authoritative, never synced
  pool-mirror/YYYY/MM/DD/          <- write-only: one .json + one .md per item
  pool-mirror/destinations/        <- one .json per destination, no rendering
  pool-mirror/templates/           <- one .json per routing template, no rendering
  pool-mirror/settings/            <- one .json per pool setting, no rendering
  assets/<hash-prefix>/            <- blobs, single copy, content-addressed
```

One file pair per **item**, revisions included. A revision is a first-class item in the feed, and
a chain sharing one pair would put two items behind one file, breaking the one-write-per-file
guarantee that coalescing buys.

```
pool-mirror/2026/08/11/T142305-text-<item-id>.json
pool-mirror/2026/08/11/T142305-text-<item-id>.md
```

Directory and time prefix come from the item's capture time **in UTC**; the type is the payload
type; the id is the item's. Every component is immutable, so **the path is computable from the
item alone**, identically on every machine, forever.

A destination's file is `pool-mirror/destinations/<destination-id>.json`, and there is no rendering
beside it: the id is minted and immutable, so unlike an item it needs no path composed of the
things about it that cannot change, and its five fields are readable as JSON by a person who has
lost notemap. The directory sits beside the years rather than under one, since a destination
belongs to no day.

A template's file is `pool-mirror/templates/<template-id>.json`, on every one of those terms.

A pool setting's file is `pool-mirror/settings/<name>.json`, on the same terms again: no rendering,
its name being immutable and its two fields readable as JSON by a person who has lost notemap. The
directory sits beside destinations and templates, and belongs to no day.

Ids are client-minted and may hold anything, so the id in the filename is a **one-way encoding**
(stated 2026-08-11): anything but a lowercase safe name is replaced *and* given a digest of the
original. Case is folded because `abc` and `ABC` are two items but one file on macOS and Windows,
and a digest is what keeps two ids that sanitise alike in two files. The consequence is that a
filename cannot be turned back into an id — so removal, which is given a bare id because the item
may already be purged, walks the tree and matches on the id **inside** each record. Matching on
the name would take every item whose id merely ends with the one asked for. This is what lets a rewrite, a removal and a
repair address a file directly, in a store that may never be read for an index. A revision
carries its original's capture time and so lands in the same directory at the same instant; the
id keeps them distinct.

The cost is that late-evening captures file under the previous UTC day, and that a filename says
when and what rather than what it is about. The mirror's promise is that material is there and
findable, which is the same narrowing ADR 13 already accepted for `assets/`. The exact capture
time is in the filename, the frontmatter and the record.

Amending an item **rewrites the pair in place**. Appending would only make sense if the mirror were
an event log, which ADR 12 deliberately keeps it from being, and an amendment overwrites content
the pool no longer holds either. *Amended 2026-08-24*: amendment is now the ordinary way an
unprocessed item changes rather than a courtesy window on the newest one
([ADR 21](../adr/0021-an-item-is-editable-until-it-is-processed.md)), so the mirror is rewritten in
place far more often. Nothing about the pair changes; only how often the job runs.

Because mirror text is never read, `pool-mirror/` is safe inside a synced folder. Neither half is
portable alone: **the backup unit is the whole `notemap/` directory**, and rebuilding needs the
mirror *and* the assets.

### Rebuild

Rebuild is **its own entry point**, not an operation on a live pool: it populates an empty pool
from a source that normal operation must never touch. It takes the mirror reader explicitly, and
`PoolPorts` therefore carries no reader at all — a pool wired for capture is handed nothing that
can read the mirror, which makes the write-only rule structural rather than a convention review
defends.

It does not go through capture. Capture mints ids, enqueues mirror jobs and appends actions, all
wrong when replaying material that already has ids and already has files on disk. Rebuild writes
items directly, enqueues nothing and logs nothing. **Nor does it go through `tag`**, for the same
reason and one more: tagging now applies a template, and a rebuild replaying an item that carries
`route/research` must restore a tag, not file the note somewhere a second time.

- **When an item was processed is recomputed, never restored** *(added 2026-10-21)*. It is derived
  from the capture time, archive state and delivered records an item's record already carries and
  the revision links its revisions' records carry, so the mirror holds no copy of it, and a rebuild
  computes it from what it wrote ([core.md](core.md#the-pool-and-the-feed)). A pending reservation
  is not restored, so neither is the decision time it set.
- **Order: destinations, then templates, then items.** A template names a destination and a routing
  record names both, so each is restored before the thing that refers to it. Within the items there
  is no order to keep — a revision carries its own capture time and refers to its original by id,
  and a continuation names the head it continues by id the same way.
  **Pool settings have no order to keep either**, and none with the other three: a setting names
  nothing and is named by nothing, so its record can be restored whenever the reader hands it over.
- **A record naming a pool setting the running code does not know is to be warned about and
  skipped**,
  the same mechanism a leftover `config.toml` key already uses
  ([ADR 43](../adr/0043-config-holds-what-an-install-is.md)); the rebuild goes on rather than
  failing on a file describing a setting nobody ships anymore.

- **Enrichment state is derived from material.** An `(item, enrichment)` pair with at least one
  mirrored artifact is `done`; everything else falls to normal per-source policy. Without this a
  rebuilt pool re-requests everything, and since enrichment is never destructive, every voice
  memo would acquire a third transcript beside the mirrored original and its correction. No
  operational state has to be mirrored to get it: done-ness is a fact about material.
  An enrichment that only ever produces suggestions leaves no artifact and so runs again, which
  is right — suggestions are regenerable by definition and were never mirrored.
- **A missing or drifted blob is reported, never fatal.** The item is restored with its asset
  references intact and the blob is simply absent or drifted. A voice memo keeps its text, tags,
  corrected transcript and routing history when its audio is gone; refusing the whole rebuild
  over one bad blob would fail at the moment recovery matters most. **An output's blob is the same
  case**: the record is restored naming it, and a rebuilt pool whose `assets/` came with it can
  still answer what it sent.
- **A rebuilt pool mints a new identity.** Its `modified_at` sequence restarts from zero, and
  delta cursors name that store-internal sequence
  ([ADR 14](../adr/0014-pagination-by-domain-position.md)), so every cached client cursor becomes
  not merely stale but plausibly wrong. A client comparing the pool identity it cached learns
  its cursor is void instead of receiving a confidently incorrect delta. What it then does is
  [sync.md](sync.md)'s. *(2026-08-25: the identity is real and readable — minted with the pool,
  stable for its life, and served by `GET /v1/health`. It is a property of a pool rather than of a
  rebuild, so a rebuild takes a new one by making a new pool.)*

### Verify and repair

Mirror writes are asynchronous, so the lossless claim is "lossless up to pending mirror jobs".
Verify closes that gap, and backup tooling runs it first. Like rebuild, it takes the mirror
reader explicitly — walking the mirror is not normal operation.

**Fast** checks that every item has a pair, that the record parses, and that the `modified_at` it
records matches the item's; and it reports orphaned files and temporary files left by crashed
writes.

**Deep** additionally re-serialises each record canonically and compares it byte for byte, which
catches an external edit that fast mode cannot, and verifies every referenced blob through the
asset store. It hashes every byte in the pool, so it is run on request rather than at every
backup.

The reader hands back **one entry per pair**, each of which is a record that parsed, a file that
would not parse, or a stray — a temporary file a crash left, a rendering with no record. A record
entry names the rendering beside it, and **a record whose rendering is absent is a finding, not a
fault**: writes are record-first, so an abandoned renderer leaves exactly that. Whether a record
is an *orphan* is not the reader's to say: that needs the pool. Artifacts and routing are not
asked for per item, because a record already carries them.

**Repair only enqueues.** A mirror job for every item whose files are missing or stale, a removal
job for every orphan — and then the job runner writes, as it does for everything else. There is
exactly one write path into the mirror, so repair cannot race a running daemon, cannot half-write,
and inherits leasing, retry and the abandoned-work surface. Repair is a pool mutation and nothing
more; the caller drains the queue afterwards.

Repair never touches the pool's material. The pool is authoritative and the mirror is the copy;
a mirror file that disagrees is rewritten, never read back.

### Disabling the mirror

A pool may be wired without a mirror writer, in which case nothing enqueues mirror jobs.
Re-enabling is one repair run, which enqueues a write for every item.

Two consequences, stated plainly because they are easy to acquire without noticing: the SQLite
file becomes the only copy of everything, and the drop-and-rebuild migration path of
[ADR 9](../adr/0009-versioned-api-mutable-until-first-real-pool.md) — which makes pre-freeze
schema churn cheap — does not apply to that pool.

---

## Constraints

- **The mirror is never read during normal operation.** Rebuild and verify are the only readers
  of mirror text, and both take the reader as an explicit argument. Media bytes in `assets/` are
  the single runtime exception.
- **The reader enumerates, and reports rather than skips.** Verify has to find files that belong
  to no item and temporary files left by a crash, so reading the mirror is not only "give me the
  records": a file that fails to parse is a finding, not something to pass over quietly, and a
  reader that silently skipped one would let verify report a healthy mirror that cannot rebuild.
- **A capture never fails because a mirror write did.** Mirror writes go through the same
  job/lease machinery as enrichment.
- **An external tool editing or deleting mirror text cannot corrupt the pool.** Deep verify
  reports the divergence; repair rewrites from the pool.
- **Tombstones are not carried.** A rebuilt pool has no purge history; the consequences for
  clients live in [sync.md](sync.md).
- Pre-freeze the format is cheap to change: the mirror is regenerable from the database
  ([ADR 9](../adr/0009-versioned-api-mutable-until-first-real-pool.md)), and repair is the
  regeneration.

---

## Prior decisions

- **[The mirror record is authoritative; the markdown is a
  rendering](../adr/0015-the-mirror-record-is-authoritative-markdown-is-a-rendering.md)** — a
  payload's content is open-ended JSON, so markdown cannot carry losslessness for most payload
  types. The two files divide by audience instead. Supersedes ADR 1's capture-`.md` +
  state-`.json` split.
- **[The pool is a database](../adr/0001-pool-is-a-database.md)** — a lossless write-only mirror
  buys ownership without reconciliation, and the round-trip test is what keeps it honest.
- **[Assets name, blobs store](../adr/0013-assets-are-named-references-to-content-addressed-blobs.md)**
  — the mirror records each asset's filename beside its blob reference, which is what makes an
  unbrowsable `assets/` acceptable.
- **[The asset registry is pool state](../adr/0016-the-asset-registry-is-pool-state.md)** — an
  asset is a row beside the references that count it, so projecting a record resolves them by
  reading the same pool. The mirror writes no blobs, and a record can no longer fail to be made.
- **[An append-only action log](../adr/0012-core-keeps-an-append-only-action-log.md)** — the log
  is operational and not mirrored, which is also why the mirror is not an event log and an
  amendment rewrites in place.

---

## Open questions

- [ ] 2026-08-11 — Whether a mirror record should be compressed on disk, and whether that is the
      driver's choice alone. A long transcript is rewritten whole whenever an unrelated tag is
      added, which is fine at personal scale and might not stay fine.
- [ ] 2026-08-11 — Whether the abandoned-work surface needs a companion that answers "how far
      behind is the mirror?". Abandonment is visible; a large backlog of healthy pending jobs is
      not, and only a verify run reports it today.
- [ ] 2026-08-11 — Whether repair should be able to delete an orphan it cannot attribute to a
      purge. It enqueues a removal today, which is right for purge residue and possibly wrong for
      a file a person put there.

---

## Acceptance criteria

- A pool rebuilt from its mirror and assets is equivalent to the original: same items, same
  order, same classification with the same attribution, same artifacts and corrections, same
  routing records, same destinations, same routing templates, same asset identities and filenames.
- A pool round-trips through mirror records and back with no filesystem involved, over generated
  pools, as a property test.
- Tagging, archiving, correcting an artifact and routing each leave the item's mirror files
  matching the pool once the queue drains.
- Creating, editing or deleting a routing template leaves `pool-mirror/templates/` matching the
  pool once the queue drains, with its arguments unexpanded.
- A rebuilt pool holds its templates, and a record naming one still names it. A template whose
  destination was deleted before the mirror was taken rebuilds stranded rather than being dropped.
- A rebuild restores an item carrying a trigger tag as an item carrying that tag, and files
  nothing.
- A delivery still pending is absent from the item's mirror record, and appears in it once it
  lands. A pool rebuilt while a delivery was pending holds no record of it, so the item rebuilds
  unprocessed and returns to the queue.
- A mutation arriving while an item's mirror write is in flight is written by a subsequent job,
  not absorbed into the one already running.
- Two mirror writes for one item are never in flight at once.
- A crash mid-write leaves either the previous complete record or the new one, never a partial
  file.
- A renderer that throws leaves the record durable, fails the job, and puts the item on the
  abandoned-work surface; the item still rebuilds.
- A payload type with no renderer wired still produces a readable file with provenance
  frontmatter.
- A mirror write failing because the folder is offline retries when it returns, without having
  been abandoned in the meantime.
- Deleting or editing a mirror text file leaves the pool unaffected; deep verify reports it and
  repair restores it.
- Editing a blob outside notemap is reported as a change rather than passing unnoticed.
- Purging an item removes its mirror files; a purge whose removal fails is visible on the
  abandoned-work surface rather than reported as complete.
- The same item rewritten from a machine in another timezone writes the same path.
- A rebuild over a mirror missing some blobs restores every item and reports every missing blob.
- A rebuilt pool re-runs no enrichment that already produced an artifact.
- A client that cached a pool identity can tell that the pool it is now talking to was rebuilt.
- A pool wired without a mirror writer captures normally and enqueues no mirror jobs; a repair
  run afterwards mirrors every item.
