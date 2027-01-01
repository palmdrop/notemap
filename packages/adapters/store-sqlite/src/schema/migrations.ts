import type { Baseline } from "@notemap/sqlite";

/**
 * Every string the payload's content holds and the filenames of its
 * attachments, folded by `notemap_fold`, which the store registers on the
 * connection before migrating. Order does not matter: a term never spans a
 * line break.
 */
export const WORDS = `notemap_fold(
    COALESCE((SELECT group_concat(said.value, char(10))
              FROM json_tree(items.payload_content) AS said
              WHERE said.type = 'text'), '')
    || char(10) ||
    COALESCE((SELECT group_concat(asset.filename, char(10))
              FROM item_assets AS ref JOIN assets AS asset ON asset.id = ref.asset_id
              WHERE ref.item_id = items.id), '')
  )`;

/**
 * The schema as it stood at version 37, which a new pool is built from in one
 * statement and stamped with.
 *
 * Timestamps are epoch milliseconds rather than the RFC 3339 text they are in
 * the domain. Two sources may spell one instant `09:00:00Z` and `09:00:00.000Z`,
 * and those sort half a second apart in the wrong order as text, which would
 * break feed order. Sub-millisecond precision does not survive the round trip.
 */
export const BASELINE: Baseline = {
  version: 37,
  upgradeThrough: "v0.20.0",
  schema: `
  CREATE TABLE items (
    id                 TEXT    NOT NULL PRIMARY KEY,
    -- No foreign key to a sources table, because there is none: sources are
    -- configuration core is handed, not rows it owns.
    source_id          TEXT    NOT NULL,
    source_item_id     TEXT    NOT NULL,
    payload_type       TEXT    NOT NULL,
    payload_content    TEXT    NOT NULL,
    payload_metadata   TEXT    NOT NULL,
    created_at         INTEGER NOT NULL,
    content_updated_at INTEGER,
    modified_at        INTEGER NOT NULL,
    revision_of        TEXT    REFERENCES items (id),
    archived_at        INTEGER,
    archive_reason     TEXT,
    -- What the clock said where the capture was made: minutes east of UTC, DST
    -- included. Only a browser knows it exactly, so it is optional, and a
    -- capture without one falls back to the zone the host names.
    utc_offset         INTEGER CHECK (utc_offset BETWEEN -1440 AND 1440),
    -- The whole payload as JSON, NULL while the item says what its source said.
    source_word        TEXT,
    continues          TEXT    REFERENCES items (id),
    -- When an item was processed, derived from its archiving and the records
    -- and revisions naming it, and held so a feed read by it pages on an index.
    processed_at       INTEGER NOT NULL DEFAULT 0,
    -- An item's words as a search compares them: derived, so never mirrored.
    words              TEXT    NOT NULL DEFAULT ''
  ) STRICT;

  -- A source cannot duplicate what it already captured. A revision mints its
  -- own identity from whoever made the edit, so the rule covers every row.
  CREATE UNIQUE INDEX items_source_identity
    ON items (source_id, source_item_id);

  -- One key for all three surfaces: the feed, the queue and the archive are
  -- one ordering read through three filters. The queue and the archive take
  -- one partial index each: the two halves cover the table once between them,
  -- and the archive is the half that accumulates.
  CREATE INDEX items_feed ON items (created_at, id);

  CREATE INDEX items_queue
    ON items (created_at, id)
    WHERE archived_at IS NULL;

  CREATE INDEX items_archived
    ON items (created_at, id)
    WHERE archived_at IS NOT NULL;

  CREATE INDEX items_modified_at ON items (modified_at);

  -- An item may be revised any number of times, so this is not unique. The
  -- queue's revision anti-join and the read that answers \`revisedInto\` both
  -- seek on it and would otherwise scan the table.
  CREATE INDEX items_revision_of
    ON items (revision_of)
    WHERE revision_of IS NOT NULL;

  -- A head is continued at most once, which is what keeps a line from forking.
  CREATE UNIQUE INDEX items_continues
    ON items (continues)
    WHERE continues IS NOT NULL;

  CREATE INDEX items_processed ON items (processed_at, id);

  CREATE TABLE item_tags (
    item_id  TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    name     TEXT    NOT NULL,
    by_kind  TEXT    NOT NULL CHECK (by_kind IN ('person', 'provider', 'source')),
    -- A person is anonymous; a provider or source is named. The mapper reads
    -- by_ref back on exactly that assumption, so the row may not break it.
    by_ref   TEXT    CHECK ((by_kind = 'person') = (by_ref IS NULL)),
    added_at INTEGER NOT NULL,
    PRIMARY KEY (item_id, name)
  ) STRICT;

  -- The tags in use are grouped by name; the key already serves a filter.
  CREATE INDEX item_tags_name ON item_tags (name, item_id);

  -- \`stored_at\` is what the sweep's grace window is measured against.
  CREATE TABLE assets (
    id        TEXT    NOT NULL PRIMARY KEY,
    filename  TEXT    NOT NULL,
    mime      TEXT    NOT NULL,
    blob      TEXT    NOT NULL,
    bytes     INTEGER NOT NULL,
    stored_at INTEGER NOT NULL,
    width     INTEGER CHECK (width > 0),
    height    INTEGER CHECK (height > 0 AND (width IS NULL) = (height IS NULL))
  ) STRICT;

  CREATE INDEX assets_blob      ON assets (blob);
  CREATE INDEX assets_stored_at ON assets (stored_at);

  -- Four tables are named in quotes, as the rebuilds that produced them left
  -- them, so that this builds the very schema text an upgraded pool holds.

  -- An item's references to assets, which is also the count deciding when an
  -- asset may be released. The reference exists from the moment the capture
  -- commits, so a client that uploads and then crashes leaks space rather than
  -- leaving a reference to a capture that never arrived.
  CREATE TABLE "item_assets" (
    item_id  TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    slot     TEXT NOT NULL,
    -- Restricts rather than cascades: releasing an asset an item still
    -- references must fail loudly.
    asset_id TEXT NOT NULL REFERENCES assets (id),
    PRIMARY KEY (item_id, slot)
  ) STRICT;

  CREATE INDEX item_assets_asset ON item_assets (asset_id);

  -- \`subject\` has no foreign key, and so no cascade: removing a purged item's
  -- mirror files is work about an item that no longer exists, so a cascade
  -- would delete the job that records the debt. A \`mirror-remove\` outlives a
  -- destination, template or setting it names in the same way.
  --
  -- \`subject_item\` is resolved when the job is enqueued because it outlives
  -- the subject: an abandoned delivery's reservation is removed, and the
  -- surface reporting the abandonment still has to name the capture that is
  -- stuck. A destination's, a template's or a setting's mirror write is about
  -- no capture at all.
  CREATE TABLE "jobs" (
    id                  TEXT    NOT NULL PRIMARY KEY,
    kind                TEXT    NOT NULL
                        CHECK (kind IN ('enrichment', 'mirror', 'mirror-remove',
                                        'delivery')),
    subject_kind        TEXT    NOT NULL
                        CHECK (subject_kind IN ('item', 'routing-record',
                                                'destination', 'template',
                                                'pool-setting')),
    subject_id          TEXT    NOT NULL,
    subject_item        TEXT    CHECK ((subject_kind IN ('destination', 'template',
                                                          'pool-setting'))
                                       = (subject_item IS NULL)),
    -- An enrichment job that does not say which enrichment is meaningless, and
    -- nothing else has one to name.
    enrichment          TEXT    CHECK ((kind = 'enrichment') = (enrichment IS NOT NULL)),
    attempt             INTEGER NOT NULL,
    enqueued_at         INTEGER NOT NULL,
    -- Backoff: a job is invisible to \`claim\` until this passes.
    next_attempt_at     INTEGER NOT NULL,
    lease_id            TEXT,
    lease_expires_at    INTEGER CHECK ((lease_id IS NULL) = (lease_expires_at IS NULL)),
    abandoned_at        INTEGER,
    last_failure_code   TEXT,
    last_failure_detail TEXT
                        CHECK ((last_failure_code IS NULL) = (last_failure_detail IS NULL))
  ) STRICT;

  -- Coalescing, as a constraint rather than a convention: at most one *pending*
  -- mirror job per subject. A mutation arriving while one is pending is
  -- absorbed by it, because that job writes current state when it runs; a
  -- mutation arriving while the only job is leased inserts, because this index
  -- does not cover leased rows and the host holding the lease has already read
  -- its state.
  --
  -- Neither leased nor abandoned counts as pending. An abandoned job records a
  -- failure for a person, not a write still to come, so holding a slot would
  -- make it swallow every write its subject went on to owe. Deliveries are not
  -- covered: two pending deliveries of one item name two records.
  CREATE UNIQUE INDEX jobs_one_pending_mirror
    ON jobs (subject_kind, subject_id, kind)
    WHERE kind IN ('mirror', 'mirror-remove')
      AND lease_id IS NULL
      AND abandoned_at IS NULL;

  CREATE UNIQUE INDEX jobs_lease ON jobs (lease_id) WHERE lease_id IS NOT NULL;

  CREATE INDEX jobs_claimable ON jobs (kind, next_attempt_at, enqueued_at, id);
  CREATE INDEX jobs_subject   ON jobs (subject_kind, subject_id, kind);

  CREATE INDEX jobs_abandoned
    ON jobs (abandoned_at, subject_kind, subject_id, kind)
    WHERE abandoned_at IS NOT NULL;

  -- No foreign key to items, and so no cascade: purging an item does not clear
  -- its log entries. Erasing the trace of what happened is a separate operation
  -- from erasing the material.
  --
  -- Notemap is its own agent for work it drives rather than performs on
  -- anyone's behalf. \`item_tags\` keeps the narrower set: a tag is always
  -- somebody's.
  CREATE TABLE "actions" (
    id      TEXT    NOT NULL PRIMARY KEY,
    kind    TEXT    NOT NULL,
    subject TEXT,
    by_kind TEXT    NOT NULL
            CHECK (by_kind IN ('notemap', 'person', 'provider', 'source')),
    by_ref  TEXT    CHECK ((by_kind IN ('notemap', 'person')) = (by_ref IS NULL)),
    at      INTEGER NOT NULL,
    detail  TEXT    NOT NULL,
    batch   TEXT
  ) STRICT;

  -- The log is read from either end, and its keyset compares \`(at, id)\`. An
  -- index on \`at\` alone cannot answer that comparison: a read would seek on the
  -- prefix and then sort every entry sharing an instant, which is every entry a
  -- single transaction appended.
  CREATE INDEX actions_subject ON actions (subject, at, id);
  CREATE INDEX actions_at      ON actions (at, id);
  CREATE INDEX actions_batch   ON actions (batch, at, id) WHERE batch IS NOT NULL;

  -- \`modified_at\` must increase strictly, or a client's delta read can skip a
  -- write that committed while its cursor sat on the same millisecond. The last
  -- value issued is kept here rather than read back from \`items\`, which purge
  -- would otherwise be able to lower.
  CREATE TABLE pool_meta (
    key   TEXT    NOT NULL PRIMARY KEY,
    value INTEGER NOT NULL
  ) STRICT;

  -- Created empty: the store mints the identity when it opens a pool that has
  -- none.
  CREATE TABLE pool_identity (
    singleton INTEGER NOT NULL PRIMARY KEY CHECK (singleton = 1),
    identity  TEXT    NOT NULL
  ) STRICT;

  -- Holds only what someone changed; core reads a missing name as its default.
  -- The known names are a list core is handed, so nothing here constrains them.
  CREATE TABLE pool_settings (
    name       TEXT    NOT NULL PRIMARY KEY,
    value      INTEGER NOT NULL CHECK (value IN (0, 1)),
    changed_at INTEGER NOT NULL
  ) STRICT;

  -- \`settings\` is the kind's own JSON, opaque here and to core alike.
  CREATE TABLE destinations (
    id          TEXT    NOT NULL PRIMARY KEY,
    name        TEXT    NOT NULL,
    kind        TEXT    NOT NULL,
    settings    TEXT    NOT NULL,
    retired_at  INTEGER,
    created_at  INTEGER NOT NULL,
    modified_at INTEGER NOT NULL
  ) STRICT;

  CREATE INDEX destinations_created_at ON destinations (created_at, id);

  -- Item state, so purge takes it: a routing record says where *this item* went.
  CREATE TABLE "routing_records" (
    id           TEXT    NOT NULL PRIMARY KEY,
    item_id      TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    target_kind  TEXT    NOT NULL CHECK (target_kind IN ('destination', 'user')),
    -- RESTRICT rather than CASCADE: a destination a record has ever named can
    -- never stop resolving, so the in-use refusal is the schema's rather than
    -- a check the code has to remember. A destination target names it and a
    -- capability; a user target names neither.
    destination  TEXT    REFERENCES destinations (id) ON DELETE RESTRICT
                 CHECK ((target_kind = 'destination') = (destination IS NOT NULL)),
    capability   TEXT    CHECK ((target_kind = 'destination') = (capability IS NOT NULL)),
    -- The word a person left when they carried the item themselves.
    note         TEXT    CHECK (note IS NULL OR target_kind = 'user'),
    -- What the capability was pointed at. A reservation is attempted again
    -- from the record alone, so its arguments are remembered rather than
    -- consumed by the one attempt \`route\` makes.
    arguments    TEXT    CHECK ((target_kind = 'destination') = (arguments IS NOT NULL)),
    state        TEXT    NOT NULL CHECK (state IN ('pending', 'delivered')),
    at           INTEGER NOT NULL,
    pointer      TEXT,
    -- What a delivery produced, beside where it landed. The blob is in the
    -- same content-addressed store an asset's bytes are in, so routing one item
    -- to two destinations that convert alike costs one copy. No foreign key and
    -- no reference count: blobs are the blob driver's, and nothing here is an
    -- asset.
    url          TEXT,
    output_blob  TEXT,
    output_mime  TEXT    CHECK ((output_blob IS NULL) = (output_mime IS NULL)),
    output_note  TEXT,
    -- Which template a decision came from, and whether the tag applied it.
    -- Stated as a pair: fired by a tag with no template is not a state, and a
    -- hand-made decision is neither. No foreign key: a template is deleted
    -- freely, and a record is history that should still say it was filed by
    -- \`research\` a year after that template went.
    template_id  TEXT,
    fired_by_tag INTEGER CHECK (fired_by_tag IN (0, 1)
                                AND (template_id IS NULL) = (fired_by_tag IS NULL)),
    -- The words one delivery carries in place of the capture's, remembered on
    -- \`arguments\`' terms: a rewrite consumed by the one inline attempt would
    -- come back as the capture on every retry. A \`user\` target had nothing
    -- converted for it.
    content      TEXT    CHECK (content IS NULL OR target_kind = 'destination'),
    -- Each thing a delivery made, where it made several, as a JSON array.
    pointers     TEXT,
    -- A delivered record a person said no longer stands. It stays, and counts
    -- for nothing.
    withdrawn_at INTEGER,
    -- The batch whose tag fired a record, which that batch sent again reads back.
    batch        TEXT
  ) STRICT;

  -- The queue's routing anti-join. SQLite cannot index a NOT EXISTS, so it
  -- rides on this rather than on the queue's own index.
  CREATE INDEX routing_records_item ON routing_records (item_id, at, id);

  -- What "has any routing record ever named this" seeks on, which is both the
  -- deletion refusal's read and the foreign key's own.
  CREATE INDEX routing_records_destination
    ON routing_records (destination)
    WHERE destination IS NOT NULL;

  -- What the sweep asks before releasing a blob whose last asset has gone: an
  -- output is named by a record rather than by an asset, and the two may be
  -- the same bytes.
  CREATE INDEX routing_records_output
    ON routing_records (output_blob)
    WHERE output_blob IS NOT NULL;

  CREATE INDEX routing_records_template
    ON routing_records (template_id)
    WHERE template_id IS NOT NULL;

  -- A saved routing decision. Deleted rather than retired: a record made from
  -- one carries what it routed as, so it keeps resolving with the template
  -- gone.
  --
  -- The trigger tag is unique where it is present, and a template with none is
  -- one applied by hand. \`established_at\` is when the first delivery from it
  -- landed, which is the whole of what \`establish\` needs to know.
  CREATE TABLE routing_templates (
    id             TEXT    NOT NULL PRIMARY KEY,
    name           TEXT    NOT NULL,
    -- No foreign key, deliberately: a destination a template names stays
    -- deletable — a template is configuration, where a record is history — and
    -- the stranded template goes on naming what it named, so it can be
    -- repointed rather than silently emptied.
    destination_id TEXT    NOT NULL,
    capability     TEXT    NOT NULL,
    arguments      TEXT    NOT NULL,
    folder         TEXT    NOT NULL CHECK (folder IN ('create', 'require', 'establish')),
    trigger_tag    TEXT,
    established_at INTEGER,
    created_at     INTEGER NOT NULL,
    modified_at    INTEGER NOT NULL,
    -- JSON, by field name. NULL is a template that asks for nothing.
    asked          TEXT
  ) STRICT;

  CREATE INDEX routing_templates_created_at ON routing_templates (created_at, id);
  CREATE INDEX routing_templates_destination ON routing_templates (destination_id);

  CREATE UNIQUE INDEX routing_templates_trigger_tag
    ON routing_templates (trigger_tag)
    WHERE trigger_tag IS NOT NULL;
  `,
};

/**
 * What follows the baseline, applied in order and tracked by `PRAGMA
 * user_version`. Never edited once it has run anywhere real — a new statement
 * goes in a new migration.
 */
export const MIGRATIONS: readonly string[] = [
  // 38: whether an item is processed, held so the queue pages on an index that
  // leaves out everything routed, archived or revised, as processed_at is held
  // for the feed read by it. The baseline's comments predate this:
  // items_queue and items_archived no longer cover the table between them,
  // since an item routed and not archived is in neither, and the revision and
  // routing anti-joins they name now serve reprocess and the state filters,
  // not the queue.
  `
  ALTER TABLE items
    ADD COLUMN processed INTEGER NOT NULL DEFAULT 0 CHECK (processed IN (0, 1));

  UPDATE items SET processed = (
    archived_at IS NOT NULL
    OR EXISTS (SELECT 1 FROM routing_records AS routed
               WHERE routed.item_id = items.id AND routed.withdrawn_at IS NULL)
    OR EXISTS (SELECT 1 FROM items AS revision
               WHERE revision.revision_of = items.id)
  );

  DROP INDEX items_queue;
  CREATE INDEX items_queue ON items (created_at, id) WHERE processed = 0;
  `,
  // 39: what the tags in use read of each tag and each tagged item, so ranking
  // them reads no row of either table.
  `
  CREATE INDEX items_tag_use ON items (id, processed, revision_of);

  DROP INDEX item_tags_name;
  CREATE INDEX item_tags_name ON item_tags (name, item_id, added_at);
  `,
  // 40: every item's words folded again, now that a dash and an underscore
  // fold to a space.
  `
  UPDATE items SET words = ${WORDS};
  `,
  // 41: where a Manual mark says it went, a destination or words of a
  // person's own, and neither for a mark by hand. Its own column rather than
  // \`destination\`, whose check holds it to a destination target. RESTRICT
  // for the reason \`destination\` is: a destination a mark names keeps
  // resolving, so it is retired rather than deleted.
  `
  ALTER TABLE routing_records
    ADD COLUMN place_destination TEXT
      REFERENCES destinations (id) ON DELETE RESTRICT
      CHECK (place_destination IS NULL OR target_kind = 'user');

  ALTER TABLE routing_records
    ADD COLUMN place_words TEXT
      CHECK (place_words IS NULL
             OR (target_kind = 'user' AND place_destination IS NULL));

  CREATE INDEX routing_records_place_destination
    ON routing_records (place_destination)
    WHERE place_destination IS NOT NULL;
  `,
  // 42: a pool setting's value as JSON, now that one is a map of keys and not
  // a yes or no. The table is built again because SQLite cannot change a
  // column's type or its check.
  `
  CREATE TABLE pool_settings_as_json (
    name       TEXT    NOT NULL PRIMARY KEY,
    value      TEXT    NOT NULL CHECK (json_valid(value)),
    changed_at INTEGER NOT NULL
  ) STRICT;

  INSERT INTO pool_settings_as_json (name, value, changed_at)
    SELECT name, CASE value WHEN 1 THEN 'true' ELSE 'false' END, changed_at
    FROM pool_settings;

  DROP TABLE pool_settings;
  ALTER TABLE pool_settings_as_json RENAME TO pool_settings;
  `,
];

export const LAST_MODIFIED_AT = "last_modified_at";
