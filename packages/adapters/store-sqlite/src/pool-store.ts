import { randomUUID } from "node:crypto";

import type {
  AbandonedPosition,
  Action,
  ActionQuery,
  ArchiveState,
  Artifact,
  Counts,
  Asset,
  AssetId,
  AssetsHeld,
  Dimensions,
  BlobHash,
  ClaimRequest,
  Clock,
  Destination,
  DestinationId,
  DestinationRecord,
  JobResolution,
  JobSubject,
  RememberedAnswer,
  RememberedRequest,
  DeliveryLanding,
  PoolSettingRecord,
  RoutingRecord,
  RoutingRecordId,
  RoutingTemplate,
  RoutingTemplateId,
  RoutingTemplateRecord,
  IdGenerator,
  Item,
  ItemId,
  ItemRecord,
  Job,
  LeaseId,
  MintableId,
  OrderedPage,
  Page,
  Payload,
  PoolIdentity,
  JobKind,
  PoolStore,
  PoolTx,
  Position,
  Ranking,
  ReadOrder,
  Slice,
  SourceId,
  SourceUse,
  Tag,
  FeedFilter,
  FeedKey,
  FeedPage,
  ItemState,
  SurfaceFilter,
  TagName,
  TagUse,
  Timestamp,
  WorkQueue,
  WorkWithdrawal,
} from "@notemap/core";
import { fold } from "@notemap/text";

import {
  agentColumns,
  destinationParams,
  itemParams,
  sourceWordColumn,
  poolSettingParams,
  routingRecordParams,
  routingTemplateParams,
  toAction,
  toAsset,
  toDestination,
  toItem,
  toMillis,
  toPoolSettingRecord,
  toRoutingRecord,
  toRoutingSummary,
  toRoutingTemplate,
  toTimestamp,
} from "./mapping";
import { storeFootprint } from "./footprint";
import { poolIdentity } from "./identity";
import { abandonedWork, jobQueue, nextDue } from "./jobs";
import { BASELINE, LAST_MODIFIED_AT, MIGRATIONS, WORDS } from "./migrations";
import type {
  ActionRow,
  AssetRow,
  DestinationRow,
  ItemAssetJoinRow,
  ItemRoutingRow,
  ItemRow,
  ItemTagRow,
  PoolMetaRow,
  PoolSettingRow,
  RoutingRecordRow,
  RoutingTemplateRow,
  SourceUseRow,
  TagUseRow,
} from "./rows";
import {
  migrate,
  openDatabase,
  placeholders,
  statements,
  type Bindable,
  type Synchronous,
} from "@notemap/sqlite";
import { writeLock, type Fence } from "./write-lock";

export type SqlitePoolStoreConfig = {
  /** A local path or `:memory:`. Never a network share: SQLite's locking does not survive one. */
  readonly file: string;
  /** Core's clock, so a pool has one timeline. `modified_at` is read off it. */
  readonly clock?: Clock;
  /** Mints lease ids, which are the store's own. Defaults to random UUIDs. */
  readonly ids?: IdGenerator;
  /**
   * The backstop for a callback that never settles, which would otherwise stall
   * every write against the pool. Not a budget to design against.
   */
  readonly transactionTimeoutMs?: number;
  /**
   * How hard a commit is written down. Defaults to `full`, which is what a pool
   * anyone would miss needs. Opening migrates, which is an fsync per migration,
   * so a pool thrown away afterwards need not pay for any of them.
   */
  readonly synchronous?: Synchronous;
};

const ITEM_COLUMNS = `
  id, source_id, source_item_id, payload_type, payload_content,
  payload_metadata, created_at, utc_offset, content_updated_at, modified_at,
  revision_of, archived_at, archive_reason, continues, source_word,
  processed_at
`;

const ASSET_COLUMNS = `id, filename, mime, blob, bytes, width, height, stored_at`;

const DESTINATION_COLUMNS = `
  id, name, kind, settings, retired_at, created_at, modified_at
`;

const POOL_SETTING_COLUMNS = `name, value, changed_at`;

const ROUTING_COLUMNS = `
  id, item_id, target_kind, destination, capability, note, arguments, content,
  state, at, pointer, url, output_blob, output_mime, output_note, template_id,
  fired_by_tag, pointers, withdrawn_at, batch
`;

/** A record still standing: one a person withdrew counts for nothing an item's routing decides. */
const STANDS = `withdrawn_at IS NULL`;

/**
 * Whether routing record `r` is a use of what it names. A `delivered` record
 * counts outright; a `pending` one counts unless its delivery was abandoned — a
 * reservation still being retried is a place somebody is using, and one that
 * was given up on is not. That is the whole reason this reaches `jobs` rather
 * than reading records alone.
 */
const COUNTS_AS_USE = `r.${STANDS}
  AND (r.state = 'delivered'
       OR NOT EXISTS (SELECT 1 FROM jobs j
                       WHERE j.kind = 'delivery'
                         AND j.subject_kind = 'routing-record'
                         AND j.subject_id = r.id
                         AND j.abandoned_at IS NOT NULL))`;

/**
 * One use's weight in a frecency, binding `now` and the half-life in that
 * order. A use stamped after `now` weighs as one made now.
 */
function decayed(at: string): string {
  return `pow(0.5, MAX(0, ? - ${at}) * 1.0 / ?)`;
}

/** Binds what `decayed` asks for, once per use of it in a statement. */
function decay(ranking: Ranking & { by: "frecency" }): [number, number] {
  return [toMillis(ranking.now), ranking.halfLifeMs];
}

/**
 * What a template is, and what the pool made from it. The two counts are a
 * correlated subquery rather than a join and a group: a template with no
 * records still has to answer, and a `LEFT JOIN … GROUP BY` over ten templates
 * reads every routing record to say so.
 */
const TEMPLATE_COLUMNS = `
  id, name, destination_id, capability, arguments, folder, trigger_tag,
  established_at, created_at, modified_at, asked
`;

/**
 * The columns above, and what this template's **tag** filed beside them.
 * `fired_by_tag` is the filter rather than an afterthought: a template taken by
 * hand in the composer was applied, not fired, and a row saying "last fired"
 * about somebody's own decision says the wrong thing in the project's own words.
 */
const TEMPLATE_READ = `
  ${TEMPLATE_COLUMNS},
  (SELECT COUNT(*) FROM routing_records r
     WHERE r.template_id = routing_templates.id AND r.fired_by_tag = 1
       AND r.${STANDS})
    AS fired_records,
  (SELECT MAX(at) FROM routing_records r
     WHERE r.template_id = routing_templates.id AND r.fired_by_tag = 1
       AND r.${STANDS})
    AS fired_last_at
`;

/** What every surface orders on: capture time, and the id only to break a tie. */
const CAPTURE_KEY = `created_at`;

/** What the feed may be read by instead. */
const PROCESSED_KEY = `processed_at`;

function keyColumn(by: FeedKey): string {
  return by === "processed" ? PROCESSED_KEY : CAPTURE_KEY;
}

const REVISED = `EXISTS (
  SELECT 1 FROM items AS revision WHERE revision.revision_of = item.id
)`;

const ROUTED = `EXISTS (
  SELECT 1 FROM routing_records AS routed
  WHERE routed.item_id = item.id AND routed.${STANDS}
)`;

const ARCHIVED = `item.archived_at IS NOT NULL`;

const QUEUED = `
  item.archived_at IS NULL
  AND NOT ${REVISED}
  AND NOT ${ROUTED}
`;

const STATE_CLAUSES: Record<ItemState, string> = {
  unprocessed: `(${QUEUED})`,
  routed: ROUTED,
  archived: ARCHIVED,
  revised: REVISED,
};

type Clauses = {
  readonly sql: readonly string[];
  readonly params: Bindable[];
};

/** One `EXISTS` per tag, so an item is read only where it carries every one. */
function carrying(tags: readonly TagName[]): Clauses {
  return {
    sql: tags.map(
      () =>
        `EXISTS (SELECT 1 FROM item_tags AS carried
                 WHERE carried.item_id = item.id AND carried.name = ?)`,
    ),
    params: [...tags],
  };
}

function inStates(states: readonly ItemState[]): Clauses {
  if (states.length === 0) return { sql: [], params: [] };
  const any = [...new Set(states)].map((state) => STATE_CLAUSES[state]);
  return { sql: [`(${any.join(" OR ")})`], params: [] };
}

function routedTo(destinations: readonly DestinationId[]): Clauses {
  if (destinations.length === 0) return { sql: [], params: [] };
  return {
    sql: [
      `EXISTS (SELECT 1 FROM routing_records AS sent
               WHERE sent.item_id = item.id
                 AND sent.${STANDS}
                 AND sent.destination IN (${placeholders(destinations.length)}))`,
    ],
    params: [...destinations],
  };
}

/** One `instr` per term, against words folded as the terms were. */
function holding(terms: readonly string[]): Clauses {
  return {
    sql: terms.map(() => `instr(item.words, ?) > 0`),
    params: [...terms],
  };
}

function capturedThrough(sources: readonly SourceId[]): Clauses {
  if (sources.length === 0) return { sql: [], params: [] };
  return {
    sql: [`item.source_id IN (${placeholders(sources.length)})`],
    params: [...sources],
  };
}

function filtered(filter: FeedFilter = {}): Clauses {
  const parts = [
    carrying(filter.tags ?? []),
    holding(filter.words ?? []),
    inStates(filter.states ?? []),
    routedTo(filter.destinations ?? []),
    capturedThrough(filter.sources ?? []),
  ];
  return {
    sql: parts.flatMap((part) => part.sql),
    params: parts.flatMap((part) => part.params),
  };
}

/** The write lock serializes this process, so SQLITE_BUSY is only ever a second host. */
const BUSY_TIMEOUT_MS = 5_000;

const systemClock: Clock = {
  now: () => new Date().toISOString() as ReturnType<Clock["now"]>,
};

const randomIds: IdGenerator = {
  next: <T extends MintableId>() => randomUUID() as T,
};

function direction(order: ReadOrder): {
  readonly sql: "ASC" | "DESC";
  readonly comparison: "<" | ">";
} {
  return order === "newest-first"
    ? { sql: "DESC", comparison: "<" }
    : { sql: "ASC", comparison: ">" };
}

/** However much history a pool accumulates, past this the list is a search problem. */
const REMEMBERED_LIMIT = 50;

/** `json_extract` answers whatever the arguments held, so the value is narrowed on the way out. */
type RememberedRow = {
  readonly value: unknown;
  readonly uses: number;
  readonly last_at: number;
};

/** A position in the store's own units. */
type Bound = { readonly at: number; readonly id?: string };

function bound(position: Position): Bound {
  return {
    at: toMillis(position.at),
    ...(position.id === undefined ? {} : { id: position.id }),
  };
}

/**
 * The comparison that continues a read past one position, in whichever
 * direction it runs. A row value rather than the `OR` form that spells out the
 * same thing: SQLite seeks straight to the position, where the `OR` form scans
 * the index from the end and costs a page its offset in rows.
 */
function keysetClause(
  column: string,
  after: Bound,
  comparison: "<" | ">",
): { readonly sql: string; readonly params: Bindable[] } {
  if (after.id === undefined) {
    return { sql: `${column} ${comparison} ?`, params: [after.at] };
  }

  return {
    sql: `(${column}, id) ${comparison} (?, ?)`,
    params: [after.at, after.id],
  };
}

function unimplemented(method: string): () => never {
  return () => {
    throw new Error(`store-sqlite: ${method} is not implemented yet`);
  };
}

/**
 * Both ports in one object: the queue is rows in the same database, so its
 * claims share the write lock with the transactions they race against.
 */
export type SqlitePoolStore = PoolStore & WorkQueue;

export function createSqlitePoolStore(
  config: SqlitePoolStoreConfig,
): SqlitePoolStore {
  const database = openDatabase({
    file: config.file,
    busyTimeoutMs: BUSY_TIMEOUT_MS,
    foreignKeys: true,
    reader: true,
    ...(config.synchronous === undefined
      ? {}
      : { synchronous: config.synchronous }),
  });
  const { writer, reader } = database;
  let shut = false;
  let identity: PoolIdentity;
  try {
    for (const connection of [writer, reader]) {
      connection.function("notemap_fold", { deterministic: true }, (text) =>
        fold(typeof text === "string" ? text : ""),
      );
    }
    migrate(writer, MIGRATIONS, "pool", BASELINE);
    identity = poolIdentity(writer);
  } catch (cause) {
    // A store that failed to open leaves the caller no connection to close.
    database.close();
    throw cause;
  }

  const write = statements(writer);
  const read = statements(reader);
  const writes = writeLock(writer, config.transactionTimeoutMs);
  const clock = config.clock ?? systemClock;

  const insertItem = write.query(`
    INSERT INTO items (${ITEM_COLUMNS})
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  /**
   * Worked out from scratch rather than moved, so a decision taken back moves
   * the key back as surely as one made moves it on.
   */
  const reprocess = write.query<never, [string]>(`
    UPDATE items SET processed_at = MAX(
      created_at,
      COALESCE(archived_at, created_at),
      COALESCE((SELECT MAX(record.at) FROM routing_records AS record
                WHERE record.item_id = items.id AND record.${STANDS}),
               created_at),
      COALESCE((SELECT MAX(revision.created_at) FROM items AS revision
                WHERE revision.revision_of = items.id), created_at)
    )
    WHERE id = ?
  `);
  const amend = write.query<
    never,
    [string, string, string, number, number, string | null, string]
  >(`
    UPDATE items
    SET payload_type = ?, payload_content = ?, payload_metadata = ?,
        content_updated_at = ?, modified_at = ?, source_word = ?
    WHERE id = ?
  `);
  /** After the content and its attachments are written, since the words are read from both. */
  const refold = write.query<never, [string]>(
    `UPDATE items SET words = ${WORDS} WHERE id = ?`,
  );
  const dropReferences = write.query<never, [string]>(
    `DELETE FROM item_assets WHERE item_id = ?`,
  );
  const insertTag = write.query(`
    INSERT INTO item_tags (item_id, name, by_kind, by_ref, added_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const deleteTag = write.query<never, [string, string]>(
    `DELETE FROM item_tags WHERE item_id = ? AND name = ?`,
  );
  const insertReference = write.query(`
    INSERT INTO item_assets (item_id, slot, asset_id) VALUES (?, ?, ?)
  `);
  const insertAsset = write.query<
    never,
    [
      string,
      string,
      string,
      string,
      number,
      number | null,
      number | null,
      number,
    ]
  >(`
    INSERT INTO assets (id, filename, mime, blob, bytes, width, height, stored_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const measureAsset = write.query<never, [number, number, string]>(
    `UPDATE assets SET width = ?, height = ? WHERE id = ?`,
  );
  const deleteAsset = write.query<never, [string]>(
    `DELETE FROM assets WHERE id = ?`,
  );
  const insertDestination = write.query<
    never,
    ReturnType<typeof destinationParams>
  >(`
    INSERT INTO destinations (${DESTINATION_COLUMNS})
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const updateDestination = write.query<
    never,
    [string, string, string, number | null, number, number, string]
  >(`
    UPDATE destinations
    SET name = ?, kind = ?, settings = ?, retired_at = ?, created_at = ?,
        modified_at = ?
    WHERE id = ?
  `);
  const deleteDestination = write.query<never, [string]>(
    `DELETE FROM destinations WHERE id = ?`,
  );
  const upsertPoolSetting = write.query<never, [string, 0 | 1, number]>(`
    INSERT INTO pool_settings (${POOL_SETTING_COLUMNS}) VALUES (?, ?, ?)
    ON CONFLICT (name) DO UPDATE SET value = excluded.value, changed_at = excluded.changed_at
  `);
  const insertTemplate = write.query<
    never,
    ReturnType<typeof routingTemplateParams>
  >(`
    INSERT INTO routing_templates (${TEMPLATE_COLUMNS})
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateTemplate = write.query<
    never,
    [
      string,
      string,
      string,
      string,
      string,
      string | null,
      number | null,
      number,
      number,
      string | null,
      string,
    ]
  >(`
    UPDATE routing_templates
    SET name = ?, destination_id = ?, capability = ?, arguments = ?, folder = ?,
        trigger_tag = ?, established_at = ?, created_at = ?, modified_at = ?,
        asked = ?
    WHERE id = ?
  `);
  const deleteTemplate = write.query<never, [string]>(
    `DELETE FROM routing_templates WHERE id = ?`,
  );
  const insertRouting = write.query<
    never,
    ReturnType<typeof routingRecordParams>
  >(`
    INSERT INTO routing_records (${ROUTING_COLUMNS})
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const deliverRouting = write.query<
    never,
    [
      string | null,
      string | null,
      string | null,
      string | null,
      string | null,
      string | null,
      string,
    ]
  >(`
    UPDATE routing_records
    SET state = 'delivered', pointer = ?, pointers = ?, url = ?,
        output_blob = ?, output_mime = ?, output_note = ?
    WHERE id = ?
  `);
  const withdrawRouting = write.query<never, [number | null, string]>(
    `UPDATE routing_records SET withdrawn_at = ? WHERE id = ?`,
  );
  const deleteRouting = write.query<never, [string]>(
    `DELETE FROM routing_records WHERE id = ?`,
  );
  /** Read before a removal, so the item can still be touched after the record goes. */
  const routingItem = write.query<{ item_id: string }, [string]>(
    `SELECT item_id FROM routing_records WHERE id = ?`,
  );
  const setArchive = write.query<
    never,
    [number | null, string | null, number, string]
  >(`
    UPDATE items SET archived_at = ?, archive_reason = ?, modified_at = ?
    WHERE id = ?
  `);
  const touchItem = write.query<never, [number, string]>(
    `UPDATE items SET modified_at = ? WHERE id = ?`,
  );
  const jobs = jobQueue(write, config.ids ?? randomIds);
  const insertAction = write.query(`
    INSERT INTO actions (id, kind, subject, batch, by_kind, by_ref, at, detail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const lastModifiedAt = write.query<PoolMetaRow, [string]>(
    `SELECT key, value FROM pool_meta WHERE key = ?`,
  );
  const setLastModifiedAt = write.query<never, [string, number]>(`
    INSERT INTO pool_meta (key, value) VALUES (?, ?)
    ON CONFLICT (key) DO UPDATE SET value = excluded.value
  `);

  function nextModifiedAt(): number {
    const previous = lastModifiedAt.get(LAST_MODIFIED_AT);
    const next = Math.max(toMillis(clock.now()), (previous?.value ?? 0) + 1);
    setLastModifiedAt.run(LAST_MODIFIED_AT, next);
    return next;
  }

  /** Reads inside a transaction must see it; reads outside it must not. */
  function on(inTransaction: boolean) {
    const source = inTransaction ? write : read;

    const itemById = source.query<ItemRow, [string]>(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`,
    );
    const itemBySource = source.query<ItemRow, [string, string]>(
      `SELECT ${ITEM_COLUMNS} FROM items
       WHERE source_id = ? AND source_item_id = ?`,
    );
    const continuation = source.query<ItemRow, [string]>(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE continues = ?`,
    );
    const assetById = source.query<AssetRow, [string]>(
      `SELECT ${ASSET_COLUMNS} FROM assets WHERE id = ?`,
    );
    /**
     * The sweep's subject: stored long enough ago that "just uploaded" is not
     * mistaken for "abandoned", and named by no item at all — not by an item
     * that has gone, which is purge's, but by none that ever arrived.
     */
    const unreferenced = source.query<{ id: string }, [number, number]>(`
      SELECT id FROM assets
      WHERE stored_at < ?
        AND NOT EXISTS (SELECT 1 FROM item_assets WHERE asset_id = assets.id)
      ORDER BY stored_at, id
      LIMIT ?
    `);
    const namedByAsset = source.query<{ blob: string }, [string]>(
      `SELECT blob FROM assets WHERE blob = ? LIMIT 1`,
    );
    const namedAsOutput = source.query<{ output_blob: string }, [string]>(
      `SELECT output_blob FROM routing_records WHERE output_blob = ? LIMIT 1`,
    );
    const unmeasured = source.query<AssetRow, [string, number]>(`
      SELECT ${ASSET_COLUMNS} FROM assets
      WHERE mime LIKE 'image/%' AND width IS NULL AND id > ?
      ORDER BY id
      LIMIT ?
    `);
    const queueCount = source.query<{ count: number }, []>(
      `SELECT COUNT(*) AS count FROM items AS item WHERE ${QUEUED}`,
    );
    const capturedSince = source.query<{ count: number }, [number]>(
      `SELECT COUNT(*) AS count FROM items
       WHERE created_at >= ? AND revision_of IS NULL`,
    );
    // `saved` is the registry against itself: the sum over every asset less the
    // sum over the blobs they name, each counted once. It is not the blob
    // store's total — that also holds the outputs routing records name, which
    // no asset ever does.
    const assetsHeld = source.query<
      { count: number; bytes: number; saved: number },
      []
    >(`
      SELECT COUNT(*) AS count,
             COALESCE(SUM(bytes), 0) AS bytes,
             COALESCE(SUM(bytes), 0) - COALESCE((
               SELECT SUM(once) FROM (
                 SELECT MAX(bytes) AS once FROM assets GROUP BY blob
               )
             ), 0) AS saved
      FROM assets
    `);
    const TAG_USE = `
      SELECT tag.name AS name, COUNT(*) AS items,
             SUM(CASE WHEN ${QUEUED} THEN 1 ELSE 0 END) AS unprocessed
      FROM item_tags AS tag
      JOIN items AS item ON item.id = tag.item_id
      GROUP BY tag.name
    `;
    /**
     * A revision carries its tags over stamped as they were, so a tag the item
     * it revises holds from the same moment is that application again.
     */
    const tagsByFrecency = source.query<TagUseRow, [number, number]>(`
      ${TAG_USE}
      ORDER BY SUM(CASE WHEN EXISTS (
                 SELECT 1 FROM item_tags AS carried
                  WHERE carried.item_id = item.revision_of
                    AND carried.name = tag.name
                    AND carried.added_at = tag.added_at)
               THEN 0 ELSE ${decayed("tag.added_at")} END) DESC,
               notemap_fold(tag.name) ASC, tag.name ASC
    `);
    const tagsByName = source.query<TagUseRow, []>(`
      ${TAG_USE}
      ORDER BY notemap_fold(tag.name) ASC, tag.name ASC
    `);
    /**
     * By capture time rather than by arrival: a relay posting a backlog would
     * otherwise put itself at the top for as long as the backlog reaches back.
     */
    const sourcesInUse = source.query<SourceUseRow, []>(`
      SELECT source_id, COUNT(*) AS items, MAX(created_at) AS last_captured_at,
             SUM(CASE WHEN ${QUEUED} THEN 1 ELSE 0 END) AS unprocessed
      FROM items AS item
      GROUP BY source_id
      ORDER BY last_captured_at DESC, source_id ASC
    `);
    const routingFor = source.query<RoutingRecordRow, [string]>(
      `SELECT ${ROUTING_COLUMNS} FROM routing_records
       WHERE item_id = ? ORDER BY at, id`,
    );
    const routingById = source.query<RoutingRecordRow, [string]>(
      `SELECT ${ROUTING_COLUMNS} FROM routing_records WHERE id = ?`,
    );

    /**
     * What a field has held on one destination, and how much.
     *
     * One past the cap is read so `truncated` can be answered without counting
     * the whole history, and the cap keeps the first in the order asked for.
     *
     * The field is quoted into the JSON path rather than concatenated bare: a
     * name holding a `.` would otherwise walk into a nested object, and one
     * holding a `-` would match nothing and say so as an empty answer.
     */
    const REMEMBERED = `
       SELECT json_extract(r.arguments, '$."' || ? || '"') AS value,
              COUNT(*) AS uses,
              MAX(r.at) AS last_at
         FROM routing_records r
        WHERE r.destination = ?
          AND r.capability = ?
          AND r.target_kind = 'destination'
          AND json_extract(r.arguments, '$."' || ? || '"') IS NOT NULL
          AND ${COUNTS_AS_USE}
        GROUP BY value`;
    const rememberedByFrecency = source.query<
      RememberedRow,
      [string, string, string, string, number, number, number]
    >(
      `${REMEMBERED}
        ORDER BY SUM(${decayed("r.at")}) DESC, notemap_fold(value), value
        LIMIT ?`,
    );
    const rememberedByName = source.query<
      RememberedRow,
      [string, string, string, string, number]
    >(
      `${REMEMBERED}
        ORDER BY notemap_fold(value), value
        LIMIT ?`,
    );
    const destinationsByFrecency = source.query<
      DestinationRow,
      [number, number]
    >(
      `SELECT ${DESTINATION_COLUMNS} FROM destinations
       ORDER BY (SELECT COALESCE(SUM(${decayed("r.at")}), 0)
                   FROM routing_records r
                  WHERE r.destination = destinations.id
                    AND ${COUNTS_AS_USE}) DESC,
                notemap_fold(name), name, id`,
    );
    const destinationsByName = source.query<DestinationRow, []>(
      `SELECT ${DESTINATION_COLUMNS} FROM destinations
       ORDER BY notemap_fold(name), name, id`,
    );
    const destinationById = source.query<DestinationRow, [string]>(
      `SELECT ${DESTINATION_COLUMNS} FROM destinations WHERE id = ?`,
    );
    /** A reservation counts as much as a delivered record: both name it. */
    const namedBy = source.query<{ one: number }, [string]>(
      `SELECT 1 AS one FROM routing_records WHERE destination = ? LIMIT 1`,
    );
    const everyPoolSetting = source.query<PoolSettingRow, []>(
      `SELECT ${POOL_SETTING_COLUMNS} FROM pool_settings ORDER BY name`,
    );
    const templatesByFrecency = source.query<
      RoutingTemplateRow,
      [number, number]
    >(
      `SELECT ${TEMPLATE_READ} FROM routing_templates
       ORDER BY (SELECT COALESCE(SUM(${decayed("r.at")}), 0)
                   FROM routing_records r
                  WHERE r.template_id = routing_templates.id
                    AND ${COUNTS_AS_USE}) DESC,
                notemap_fold(name), name, id`,
    );
    const templatesByName = source.query<RoutingTemplateRow, []>(
      `SELECT ${TEMPLATE_READ} FROM routing_templates
       ORDER BY notemap_fold(name), name, id`,
    );
    const templateById = source.query<RoutingTemplateRow, [string]>(
      `SELECT ${TEMPLATE_READ} FROM routing_templates WHERE id = ?`,
    );
    const templateByTag = source.query<RoutingTemplateRow, [string]>(
      `SELECT ${TEMPLATE_READ} FROM routing_templates WHERE trigger_tag = ?`,
    );
    const templatesNaming = source.query<RoutingTemplateRow, [string]>(
      `SELECT ${TEMPLATE_READ} FROM routing_templates
       WHERE destination_id = ?
       ORDER BY created_at, id`,
    );

    function hydrate(rows: readonly ItemRow[]): Item[] {
      if (rows.length === 0) return [];
      const ids = rows.map((row) => row.id);
      const slots = placeholders(ids.length);

      const tagRows = source
        .query<ItemTagRow, Bindable[]>(
          `SELECT item_id, name, by_kind, by_ref, added_at FROM item_tags
           WHERE item_id IN (${slots}) ORDER BY name`,
        )
        .all(...ids);
      const assetRows = source
        .query<ItemAssetJoinRow, Bindable[]>(
          `SELECT reference.item_id, reference.slot, reference.asset_id,
                  asset.filename, asset.mime, asset.blob, asset.bytes,
                  asset.width, asset.height
           FROM item_assets AS reference
           JOIN assets AS asset ON asset.id = reference.asset_id
           WHERE reference.item_id IN (${slots}) ORDER BY reference.slot`,
        )
        .all(...ids);
      const revisionRows = source
        .query<{ id: string; revision_of: string }, Bindable[]>(
          `SELECT id, revision_of FROM items WHERE revision_of IN (${slots})
           ORDER BY created_at, id`,
        )
        .all(...ids);
      const routingRows = source
        .query<ItemRoutingRow, Bindable[]>(
          `SELECT item_id, target_kind, destination, state, template_id FROM routing_records
           WHERE item_id IN (${slots}) AND ${STANDS} ORDER BY at, id`,
        )
        .all(...ids);

      const group = <T extends { item_id: string }>(all: readonly T[]) => {
        const byItem = new Map<string, T[]>();
        for (const row of all) {
          const existing = byItem.get(row.item_id);
          if (existing) existing.push(row);
          else byItem.set(row.item_id, [row]);
        }
        return byItem;
      };

      const tags = group(tagRows);
      const assets = group(assetRows);
      const routing = group(routingRows);

      const revisedInto = new Map<string, string[]>();
      for (const row of revisionRows) {
        const made = revisedInto.get(row.revision_of);
        if (made) made.push(row.id);
        else revisedInto.set(row.revision_of, [row.id]);
      }

      return rows.map((row) =>
        toItem(
          row,
          tags.get(row.id) ?? [],
          assets.get(row.id) ?? [],
          revisedInto.get(row.id) ?? [],
          toRoutingSummary(routing.get(row.id) ?? []),
        ),
      );
    }

    function one(row: ItemRow | undefined): Item | undefined {
      return row === undefined ? undefined : hydrate([row])[0];
    }

    function byKey(
      page: OrderedPage,
      filter: FeedFilter | undefined,
      where?: string,
      key = CAPTURE_KEY,
    ): Slice<Item> {
      const way = direction(page.order);
      const within = filtered(filter);

      const { rows, next } = keysetPage(page, (after, limit) => {
        const keyset =
          after === undefined
            ? undefined
            : keysetClause(key, after, way.comparison);
        const clauses = [
          ...(where === undefined ? [] : [where]),
          ...within.sql,
          ...(keyset === undefined ? [] : [keyset.sql]),
        ];
        const params: Bindable[] = [
          ...within.params,
          ...(keyset?.params ?? []),
          limit,
        ];

        return source
          .query<ItemRow & { at: number }, Bindable[]>(
            `SELECT ${ITEM_COLUMNS}, ${key} AS at FROM items AS item
             ${clauses.length === 0 ? "" : `WHERE ${clauses.join(" AND ")}`}
             ORDER BY ${key} ${way.sql}, id ${way.sql} LIMIT ?`,
          )
          .all(...params);
      });

      return { values: hydrate(rows), ...(next === undefined ? {} : { next }) };
    }

    /**
     * Keyset, not offset: a row inserted behind the reader cannot make a page
     * skip or repeat.
     */
    function keysetPage<T extends { at: number; id: string }>(
      page: Page,
      fetch: (after: Bound | undefined, limit: number) => readonly T[],
    ): { readonly rows: readonly T[]; readonly next: Position | undefined } {
      if (!Number.isInteger(page.limit) || page.limit <= 0) {
        throw new TypeError(
          `page limit must be a positive integer: ${page.limit}`,
        );
      }

      const after = page.after && bound(page.after);
      // One more row than asked for, so exhaustion is known rather than guessed.
      const rows = fetch(after, page.limit + 1);
      const hasMore = rows.length > page.limit;
      const values = hasMore ? rows.slice(0, page.limit) : rows;
      const last = values.at(-1);

      return {
        rows: values,
        next:
          hasMore && last
            ? { at: toTimestamp(last.at), id: last.id }
            : undefined,
      };
    }

    return {
      item: async (id: ItemId): Promise<Item | undefined> =>
        one(itemById.get(id)),

      items: async (ids: readonly ItemId[]): Promise<readonly Item[]> => {
        const asked = [...new Set(ids)];
        if (asked.length === 0) return [];

        const rows = source
          .query<ItemRow, Bindable[]>(
            `SELECT ${ITEM_COLUMNS} FROM items
             WHERE id IN (${placeholders(asked.length)})`,
          )
          .all(...asked);
        const byId = new Map(hydrate(rows).map((item) => [item.id, item]));

        return asked.flatMap((id) => {
          const item = byId.get(id);
          return item === undefined ? [] : [item];
        });
      },

      abandonedWork: async (page: Page<AbandonedPosition>) =>
        abandonedWork(source, page),

      nextDue: async (kinds: readonly JobKind[], after: Timestamp) =>
        nextDue(source, kinds, after),

      // No table yet, so empty is what an item genuinely has.
      artifacts: async (): Promise<readonly Artifact[]> => [],

      tagsInUse: async (ranking: Ranking): Promise<readonly TagUse[]> =>
        (ranking.by === "name"
          ? tagsByName.all()
          : tagsByFrecency.all(...decay(ranking))
        ).map((row) => ({
          name: row.name as TagName,
          items: row.items,
          unprocessed: row.unprocessed,
        })),

      sourcesInUse: async (): Promise<readonly SourceUse[]> =>
        sourcesInUse.all().map((row) => ({
          id: row.source_id as SourceId,
          items: row.items,
          unprocessed: row.unprocessed,
          lastCapturedAt: toTimestamp(row.last_captured_at),
        })),

      routingRecords: async (item: ItemId): Promise<readonly RoutingRecord[]> =>
        routingFor.all(item).map(toRoutingRecord),

      routingRecord: async (
        id: RoutingRecordId,
      ): Promise<RoutingRecord | undefined> => {
        const row = routingById.get(id);
        return row === undefined ? undefined : toRoutingRecord(row);
      },

      remembered: async (
        request: RememberedRequest,
        ranking: Ranking,
      ): Promise<RememberedAnswer> => {
        const asked = [
          request.field,
          request.destination,
          request.capability,
          request.field,
        ] as const;
        const rows =
          ranking.by === "name"
            ? rememberedByName.all(...asked, REMEMBERED_LIMIT + 1)
            : rememberedByFrecency.all(
                ...asked,
                ...decay(ranking),
                REMEMBERED_LIMIT + 1,
              );

        return {
          truncated: rows.length > REMEMBERED_LIMIT,
          places: rows.slice(0, REMEMBERED_LIMIT).map((row) => ({
            value: String(row.value),
            uses: row.uses,
            lastAt: toTimestamp(row.last_at),
          })),
        };
      },

      destinations: async (ranking: Ranking): Promise<readonly Destination[]> =>
        (ranking.by === "name"
          ? destinationsByName.all()
          : destinationsByFrecency.all(...decay(ranking))
        ).map(toDestination),

      destination: async (
        id: DestinationId,
      ): Promise<Destination | undefined> => {
        const row = destinationById.get(id);
        return row === undefined ? undefined : toDestination(row);
      },

      destinationEverNamed: async (id: DestinationId): Promise<boolean> =>
        namedBy.get(id) !== undefined,

      poolSettings: async (): Promise<readonly PoolSettingRecord[]> =>
        everyPoolSetting.all().map(toPoolSettingRecord),

      routingTemplates: async (
        ranking: Ranking,
      ): Promise<readonly RoutingTemplate[]> =>
        (ranking.by === "name"
          ? templatesByName.all()
          : templatesByFrecency.all(...decay(ranking))
        ).map(toRoutingTemplate),

      routingTemplate: async (
        id: RoutingTemplateId,
      ): Promise<RoutingTemplate | undefined> => {
        const row = templateById.get(id);
        return row === undefined ? undefined : toRoutingTemplate(row);
      },

      routingTemplateByTriggerTag: async (
        tag: TagName,
      ): Promise<RoutingTemplate | undefined> => {
        const row = templateByTag.get(tag);
        return row === undefined ? undefined : toRoutingTemplate(row);
      },

      routingTemplatesNaming: async (
        destination: DestinationId,
      ): Promise<readonly RoutingTemplate[]> =>
        templatesNaming.all(destination).map(toRoutingTemplate),

      asset: async (id: AssetId): Promise<Asset | undefined> => {
        const row = assetById.get(id);
        return row === undefined ? undefined : toAsset(row);
      },

      unmeasuredPictures: async (
        after: AssetId | undefined,
        limit: number,
      ): Promise<readonly Asset[]> =>
        unmeasured.all(after ?? "", limit).map(toAsset),

      unreferencedAssets: async (
        olderThan: Timestamp,
        limit: number,
      ): Promise<readonly AssetId[]> =>
        unreferenced
          .all(toMillis(olderThan), limit)
          .map((row) => row.id as AssetId),

      blobNamed: async (blob: BlobHash): Promise<boolean> =>
        namedByAsset.get(blob) !== undefined ||
        namedAsOutput.get(blob) !== undefined,

      itemBySourceIdentity: async (
        sourceId: SourceId,
        sourceItemId: string,
      ): Promise<Item | undefined> =>
        one(itemBySource.get(sourceId, sourceItemId)),

      continuationOf: async (id: ItemId): Promise<Item | undefined> =>
        one(continuation.get(id)),

      feed: async (page: FeedPage, filter?: FeedFilter): Promise<Slice<Item>> =>
        byKey(page, filter, undefined, keyColumn(page.by ?? "capture")),

      queue: async (
        page: OrderedPage,
        filter?: SurfaceFilter,
      ): Promise<Slice<Item>> => byKey(page, filter, QUEUED),

      archived: async (
        page: OrderedPage,
        filter?: SurfaceFilter,
      ): Promise<Slice<Item>> => byKey(page, filter, ARCHIVED),

      counts: async (since?: Timestamp): Promise<Counts> => ({
        queue: queueCount.get()?.count ?? 0,
        ...(since === undefined
          ? {}
          : { captured: capturedSince.get(toMillis(since))?.count ?? 0 }),
      }),

      assetsHeld: async (): Promise<AssetsHeld> =>
        assetsHeld.get() ?? { count: 0, bytes: 0, saved: 0 },

      actions: async (
        query: ActionQuery,
        page: OrderedPage,
      ): Promise<Slice<Action>> => {
        const way = direction(page.order);

        const { rows, next } = keysetPage(page, (after, limit) => {
          const clauses: string[] = [];
          const params: Bindable[] = [];

          if (query.item !== undefined) {
            clauses.push("subject = ?");
            params.push(query.item);
          }
          if (query.batch !== undefined) {
            clauses.push("batch = ?");
            params.push(query.batch);
          }
          if (query.kinds !== undefined && query.kinds.length > 0) {
            clauses.push(`kind IN (${placeholders(query.kinds.length)})`);
            params.push(...query.kinds);
          }
          if (after !== undefined) {
            const keyset = keysetClause("at", after, way.comparison);
            clauses.push(keyset.sql);
            params.push(...keyset.params);
          }

          const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
          params.push(limit);

          return source
            .query<ActionRow, Bindable[]>(
              `SELECT id, kind, subject, batch, by_kind, by_ref, at, detail FROM actions
               ${where} ORDER BY at ${way.sql}, id ${way.sql} LIMIT ?`,
            )
            .all(...params);
        });

        return {
          values: rows.map(toAction),
          ...(next === undefined ? {} : { next }),
        };
      },
    };
  }

  const committed = on(false);
  const uncommitted = on(true);

  async function readDestinationBack(id: DestinationId): Promise<Destination> {
    const stored = await uncommitted.destination(id);
    if (stored === undefined) {
      throw new Error(`no destination ${id} to read back`);
    }
    return stored;
  }

  async function readTemplateBack(
    id: RoutingTemplateId,
  ): Promise<RoutingTemplate> {
    const stored = await uncommitted.routingTemplate(id);
    if (stored === undefined) {
      throw new Error(`no routing template ${id} to read back`);
    }
    return stored;
  }

  /** Built per transaction, because every method has to consult that transaction's fence. */
  function poolTx(fence: Fence): PoolTx {
    const guard = <A extends unknown[], R>(
      method: (...args: A) => Promise<R>,
    ) => {
      return async (...args: A): Promise<R> => {
        fence.check();
        return method(...args);
      };
    };

    /** A change to an item that owns no column of its own, then the row it left. */
    async function touched(item: ItemId, what: string): Promise<Item> {
      touchItem.run(nextModifiedAt(), item);

      const stored = await uncommitted.item(item);
      if (stored === undefined) throw new Error(`no item ${item} to ${what}`);
      return stored;
    }

    return {
      ...notYetImplementedReads(),

      item: guard(uncommitted.item),
      items: guard(uncommitted.items),
      artifacts: guard(uncommitted.artifacts),
      tagsInUse: guard(uncommitted.tagsInUse),
      sourcesInUse: guard(uncommitted.sourcesInUse),
      routingRecords: guard(uncommitted.routingRecords),
      routingRecord: guard(uncommitted.routingRecord),
      remembered: guard(uncommitted.remembered),
      destinations: guard(uncommitted.destinations),
      destination: guard(uncommitted.destination),
      destinationEverNamed: guard(uncommitted.destinationEverNamed),
      poolSettings: guard(uncommitted.poolSettings),
      routingTemplates: guard(uncommitted.routingTemplates),
      routingTemplate: guard(uncommitted.routingTemplate),
      routingTemplateByTriggerTag: guard(
        uncommitted.routingTemplateByTriggerTag,
      ),
      routingTemplatesNaming: guard(uncommitted.routingTemplatesNaming),
      itemBySourceIdentity: guard(uncommitted.itemBySourceIdentity),
      continuationOf: guard(uncommitted.continuationOf),
      feed: guard(uncommitted.feed),
      queue: guard(uncommitted.queue),
      archived: guard(uncommitted.archived),
      counts: guard(uncommitted.counts),
      assetsHeld: guard(uncommitted.assetsHeld),
      actions: guard(uncommitted.actions),
      asset: guard(uncommitted.asset),
      unreferencedAssets: guard(uncommitted.unreferencedAssets),
      blobNamed: guard(uncommitted.blobNamed),
      unmeasuredPictures: guard(uncommitted.unmeasuredPictures),

      insertItem: guard(async (record: ItemRecord): Promise<Item> => {
        insertItem.run(...itemParams(record, nextModifiedAt()));
        reprocess.run(record.id);

        if (record.revisionOf !== undefined) {
          // Being revised takes the item it came from out of the queue, which a
          // delta read that missed it would leave a client still showing.
          touchItem.run(nextModifiedAt(), record.revisionOf);
          reprocess.run(record.revisionOf);
        }

        for (const tag of record.tags) {
          insertTag.run(
            record.id,
            tag.name,
            ...agentColumns(tag.by),
            toMillis(tag.addedAt),
          );
        }

        for (const ref of record.payload.assets) {
          insertReference.run(record.id, ref.slot, ref.asset);
        }
        refold.run(record.id);

        const stored = await uncommitted.item(record.id);
        if (stored === undefined) {
          throw new Error("the item just written could not be read back");
        }
        return stored;
      }),

      setArchiveState: guard(
        async (item: ItemId, state?: ArchiveState): Promise<Item> => {
          setArchive.run(
            state === undefined ? null : toMillis(state.archivedAt),
            state?.reason ?? null,
            nextModifiedAt(),
            item,
          );
          reprocess.run(item);

          const stored = await uncommitted.item(item);
          if (stored === undefined) {
            throw new Error(`no item ${item} to set the archive state of`);
          }
          return stored;
        },
      ),

      amendItem: guard(
        async (
          item: ItemId,
          payload: Payload,
          at: Timestamp,
          sourceWord: Payload | undefined,
        ): Promise<Item> => {
          amend.run(
            payload.type,
            JSON.stringify(payload.content),
            JSON.stringify(payload.metadata),
            toMillis(at),
            nextModifiedAt(),
            sourceWordColumn(sourceWord),
            item,
          );

          // An amendment may drop a slot as readily as add one.
          dropReferences.run(item);
          for (const ref of payload.assets) {
            insertReference.run(item, ref.slot, ref.asset);
          }
          refold.run(item);

          const stored = await uncommitted.item(item);
          if (stored === undefined) throw new Error(`no item ${item} to amend`);
          return stored;
        },
      ),

      addTag: guard(async (item: ItemId, added: Tag): Promise<Item> => {
        insertTag.run(
          item,
          added.name,
          ...agentColumns(added.by),
          toMillis(added.addedAt),
        );
        return touched(item, "add a tag to");
      }),

      removeTag: guard(async (item: ItemId, name: TagName): Promise<Item> => {
        deleteTag.run(item, name);
        return touched(item, "remove a tag from");
      }),

      insertDestination: guard(
        async (record: DestinationRecord): Promise<Destination> => {
          insertDestination.run(...destinationParams(record, nextModifiedAt()));
          return readDestinationBack(record.id);
        },
      ),

      updateDestination: guard(
        async (record: DestinationRecord): Promise<Destination> => {
          const [id, ...rest] = destinationParams(record, nextModifiedAt());
          updateDestination.run(...rest, id);
          return readDestinationBack(record.id);
        },
      ),

      /** The foreign key refuses one a record names, which is the rule itself. */
      deleteDestination: guard(async (id: DestinationId): Promise<void> => {
        deleteDestination.run(id);
      }),

      setPoolSetting: guard(
        async (record: PoolSettingRecord): Promise<void> => {
          upsertPoolSetting.run(...poolSettingParams(record));
        },
      ),

      insertRoutingTemplate: guard(
        async (record: RoutingTemplateRecord): Promise<RoutingTemplate> => {
          insertTemplate.run(
            ...routingTemplateParams(record, nextModifiedAt()),
          );
          return readTemplateBack(record.id);
        },
      ),

      updateRoutingTemplate: guard(
        async (record: RoutingTemplateRecord): Promise<RoutingTemplate> => {
          const [id, ...rest] = routingTemplateParams(record, nextModifiedAt());
          updateTemplate.run(...rest, id);
          return readTemplateBack(record.id);
        },
      ),

      /** No foreign key stands in the way: a record keeps what it routed as. */
      deleteRoutingTemplate: guard(
        async (id: RoutingTemplateId): Promise<void> => {
          deleteTemplate.run(id);
        },
      ),

      insertRoutingRecord: guard(
        async (record: RoutingRecord): Promise<void> => {
          insertRouting.run(...routingRecordParams(record));
          // Routing is a change to the item, and a delta read has to carry it.
          touchItem.run(nextModifiedAt(), record.item);
          reprocess.run(record.item);
        },
      ),

      resolveRoutingRecord: guard(
        async (
          record: RoutingRecordId,
          landing: DeliveryLanding,
        ): Promise<void> => {
          const row = routingItem.get(record);
          if (row === undefined) {
            throw new Error(`no routing record ${record} to resolve`);
          }

          const output = landing.output;
          deliverRouting.run(
            landing.pointer ?? null,
            landing.pointers === undefined
              ? null
              : JSON.stringify(landing.pointers),
            landing.url ?? null,
            output?.content?.blob ?? null,
            output?.content?.mediaType ?? null,
            output?.note ?? null,
            record,
          );
          touchItem.run(nextModifiedAt(), row.item_id);
        },
      ),

      removeRoutingRecord: guard(
        async (record: RoutingRecordId): Promise<void> => {
          const row = routingItem.get(record);
          if (row === undefined) return;

          deleteRouting.run(record);
          // The item is back in the queue, which is a change a delta carries.
          touchItem.run(nextModifiedAt(), row.item_id);
          reprocess.run(row.item_id);
        },
      ),

      setRoutingRecordWithdrawn: guard(
        async (
          record: RoutingRecordId,
          at: Timestamp | undefined,
        ): Promise<void> => {
          const row = routingItem.get(record);
          if (row === undefined) {
            throw new Error(`no routing record ${record} to withdraw`);
          }

          withdrawRouting.run(at === undefined ? null : toMillis(at), record);
          // In the queue or out of it again, which a delta has to carry.
          touchItem.run(nextModifiedAt(), row.item_id);
          reprocess.run(row.item_id);
        },
      ),

      withdrawWork: guard(
        async (subject: JobSubject): Promise<WorkWithdrawal> =>
          jobs.withdrawWork(subject),
      ),

      deliveryUntried: guard(
        async (record: RoutingRecordId): Promise<boolean> =>
          jobs.untried({ kind: "routing-record", record }),
      ),

      appendAction: guard(async (action: Action): Promise<void> => {
        insertAction.run(
          action.id,
          action.kind,
          action.subject ?? null,
          action.batch ?? null,
          ...agentColumns(action.by),
          toMillis(action.at),
          JSON.stringify(action.detail),
        );
      }),

      enqueue: guard(async (enqueued: readonly Job[]): Promise<void> => {
        jobs.enqueue(enqueued);
      }),

      insertAsset: guard(async (asset: Asset): Promise<void> => {
        insertAsset.run(
          asset.id,
          asset.filename,
          asset.mime,
          asset.blob,
          asset.bytes,
          asset.dimensions?.width ?? null,
          asset.dimensions?.height ?? null,
          toMillis(clock.now()),
        );
      }),

      measureAsset: guard(
        async (id: AssetId, dimensions: Dimensions): Promise<void> => {
          measureAsset.run(dimensions.width, dimensions.height, id);
        },
      ),

      deleteAssets: guard(async (assets: readonly AssetId[]): Promise<void> => {
        for (const asset of assets) deleteAsset.run(asset);
      }),

      leasedJob: guard(async (lease: LeaseId) => jobs.leasedJob(lease)),

      resolveJob: guard(
        async (lease: LeaseId, resolution: JobResolution): Promise<void> => {
          jobs.resolveJob(lease, resolution);
        },
      ),
    };
  }

  return {
    ...committed,
    ...notYetImplementedReads(),

    identity: () => Promise.resolve(identity),

    footprint: storeFootprint(reader, config.file),

    transaction: <T>(work: (handle: PoolTx) => Promise<T>): Promise<T> =>
      writes.transact((fence) => work(poolTx(fence))),

    claim: (request: ClaimRequest, now: Timestamp) =>
      writes.transact(async () => jobs.claim(request, now)),

    extendLease: (lease: LeaseId, until: Timestamp) =>
      writes.transact(async () => jobs.extendLease(lease, until)),

    releaseLease: (lease: LeaseId) =>
      writes.transact(async () => jobs.releaseLease(lease)),

    /**
     * A host closes on the signal it was sent, and may be sent it twice, or
     * close on an error path and again on the way out. The second close is the
     * same statement as the first, so it answers rather than throwing.
     */
    close: async () => {
      if (shut) return;
      shut = true;

      database.close();
    },
  };
}

/**
 * The reads the store will answer once their slice is built. Stubbed rather
 * than omitted so the driver is a whole `PoolStore` and a host can wire it
 * without knowing how far along it is.
 */
function notYetImplementedReads() {
  return {
    tombstone: unimplemented("tombstone"),
    suggestions: unimplemented("suggestions"),
    suggestion: unimplemented("suggestion"),
    enrichmentStates: unimplemented("enrichmentStates"),
    changesSince: unimplemented("changesSince"),
  };
}
