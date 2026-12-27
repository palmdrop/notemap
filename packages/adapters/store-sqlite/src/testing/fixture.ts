import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import type {
  Action,
  ActionId,
  ActionKind,
  Asset,
  AssetId,
  BlobHash,
  CapabilityName,
  Clock,
  DestinationId,
  DestinationKindName,
  DestinationRecord,
  FolderMode,
  IdGenerator,
  Item,
  ItemId,
  ItemRecord,
  Job,
  JobId,
  JsonObject,
  ManualPlace,
  MintableId,
  PayloadTypeName,
  Ranking,
  RoutingRecord,
  RoutingRecordId,
  RoutingTemplateId,
  RoutingTemplateRecord,
  SourceId,
  TagAgent,
  TagName,
  Timestamp,
} from "@notemap/core";

import { createSqlitePoolStore, type SqlitePoolStore } from "../store";

export const SCRATCHPAD = "scratchpad" as SourceId;
export const TEXT = "text" as PayloadTypeName;

export function at(value: string): Timestamp {
  return value as Timestamp;
}

export const BY_NAME: Ranking = { by: "name" };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Frecency read at `now`, with the pool's two-week half-life unless told otherwise. */
export function frecencyAt(now: string, halfLifeMs = 14 * DAY_MS): Ranking {
  return { by: "frecency", now: at(now), halfLifeMs };
}

/**
 * A store over a file in its own temporary directory, torn down after the test.
 *
 * Files rather than `:memory:` on purpose: a `:memory:` database cannot have
 * the second connection reads use, so it would exercise different isolation
 * from the one that ships. Nothing fsyncs, the file being gone either way.
 */
export type StoreOptions = {
  readonly clock?: Clock;
  readonly ids?: IdGenerator;
  readonly transactionTimeoutMs?: number;
};

/**
 * The rule core states for whether an item is processed, read from the tables
 * rather than the column the store holds it in.
 */
const PROCESSED_DISAGREEING = `
  SELECT id FROM items
  WHERE processed != (
    archived_at IS NOT NULL
    OR EXISTS (SELECT 1 FROM routing_records AS routed
               WHERE routed.item_id = items.id AND routed.withdrawn_at IS NULL)
    OR EXISTS (SELECT 1 FROM items AS revision
               WHERE revision.revision_of = items.id)
  )
  ORDER BY id
`;

/** The items whose held `processed` disagrees with the rule. */
export function processedDisagreeing(raw: DatabaseSync): readonly string[] {
  return (raw.prepare(PROCESSED_DISAGREEING).all() as { id: string }[]).map(
    (row) => row.id,
  );
}

export type Cleanup = (options?: {
  /** For a test that wrote rows itself, past the store that keeps `processed`. */
  readonly wroteRows?: boolean;
}) => Promise<void>;

export function store(options: StoreOptions = {}): {
  pool: SqlitePoolStore;
  file: string;
  /** A second connection, for asserting on tables no port method reaches yet. */
  raw: DatabaseSync;
  /** Fails where any write the test made left `processed` disagreeing with the rule. */
  cleanup: Cleanup;
} {
  const directory = mkdtempSync(join(tmpdir(), "notemap-store-"));
  const file = join(directory, "pool.db");
  const pool = createSqlitePoolStore({
    file,
    synchronous: "off",
    ...options,
  });
  const raw = new DatabaseSync(file);

  return {
    pool,
    file,
    raw,
    cleanup: async (cleaning = {}) => {
      try {
        const disagreeing = cleaning.wroteRows ? [] : processedDisagreeing(raw);
        if (disagreeing.length > 0) {
          throw new Error(
            `processed disagrees with the rule for ${disagreeing.join(", ")}`,
          );
        }
      } finally {
        raw.close();
        await pool.close();
        rmSync(directory, { recursive: true, force: true });
      }
    },
  };
}

/** Names every minted id after its order, so a test can predict a lease. */
export function countingIds(prefix = "lease"): IdGenerator {
  let count = 0;
  return { next: <T extends MintableId>() => `${prefix}-${++count}` as T };
}

/** A clock that stands still until a test moves it. */
export function frozenClock(start = "2026-08-03T09:00:00.000Z"): Clock & {
  set: (value: string) => void;
} {
  let current = start;
  return {
    now: () => current as Timestamp,
    set: (value) => {
      current = value;
    },
  };
}

type CaptureOverrides = {
  readonly id?: string;
  readonly source?: SourceId;
  readonly sourceItemId?: string;
  readonly text?: string;
  readonly createdAt?: string;
  readonly contentUpdatedAt?: string;
  readonly tags?: readonly { name: string; by: TagAgent; addedAt: string }[];
  readonly assets?: readonly { slot: string; asset: string }[];
  readonly revisionOf?: string;
};

export function capture(overrides: CaptureOverrides = {}): ItemRecord {
  const id = overrides.id ?? "item-1";
  return {
    id: id as ItemId,
    source: overrides.source ?? SCRATCHPAD,
    sourceItemId: overrides.sourceItemId ?? `src-${id}`,
    payload: {
      type: TEXT,
      content: { text: overrides.text ?? "a thought" },
      metadata: {},
      assets: (overrides.assets ?? []).map((ref) => ({
        slot: ref.slot,
        asset: ref.asset as AssetId,
      })),
    },
    tags: (overrides.tags ?? []).map((tag) => ({
      name: tag.name as TagName,
      by: tag.by,
      addedAt: at(tag.addedAt),
    })),
    createdAt: at(overrides.createdAt ?? "2026-08-03T09:00:00.000Z"),
    ...(overrides.contentUpdatedAt === undefined
      ? {}
      : { contentUpdatedAt: at(overrides.contentUpdatedAt) }),
    ...(overrides.revisionOf === undefined
      ? {}
      : { revisionOf: overrides.revisionOf as ItemId }),
  };
}

export function asset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: (overrides.id ?? "asset-1") as AssetId,
    filename: overrides.filename ?? "photo.png",
    mime: overrides.mime ?? "image/png",
    blob: (overrides.blob ?? "blob-abc") as BlobHash,
    bytes: overrides.bytes ?? 12,
    ...(overrides.dimensions === undefined
      ? {}
      : { dimensions: overrides.dimensions }),
  };
}

export const VAULT = "vault" as DestinationId;

export function destination(
  overrides: {
    id?: string;
    name?: string;
    kind?: string;
    settings?: Record<string, string>;
    retiredAt?: string;
    createdAt?: string;
  } = {},
): DestinationRecord {
  return {
    id: (overrides.id ?? VAULT) as DestinationId,
    name: overrides.name ?? "Vault",
    kind: (overrides.kind ?? "filesystem") as DestinationKindName,
    settings: overrides.settings ?? { root: "~/notes" },
    ...(overrides.retiredAt === undefined
      ? {}
      : { retiredAt: at(overrides.retiredAt) }),
    createdAt: at(overrides.createdAt ?? "2026-08-03T08:00:00.000Z"),
  };
}

/** A foreign key stands under every record naming one, so a destination exists first. */
export function putDestinations(
  pool: SqlitePoolStore,
  ...destinations: readonly DestinationRecord[]
): Promise<void> {
  return pool.transaction(async (tx) => {
    for (const each of destinations) await tx.insertDestination(each);
  });
}

export function template(
  overrides: {
    id?: string;
    name?: string;
    destination?: string;
    capability?: string;
    arguments?: JsonObject;
    folder?: FolderMode;
    triggerTag?: string;
    establishedAt?: string;
    createdAt?: string;
  } = {},
): RoutingTemplateRecord {
  return {
    id: (overrides.id ?? "tpl-research") as RoutingTemplateId,
    name: overrides.name ?? "Research links",
    destination: (overrides.destination ?? VAULT) as DestinationId,
    capability: (overrides.capability ?? "create") as CapabilityName,
    arguments: overrides.arguments ?? { path: "research/{{captured_at}}.md" },
    folder: overrides.folder ?? "create",
    ...(overrides.triggerTag === undefined
      ? {}
      : { triggerTag: overrides.triggerTag as TagName }),
    ...(overrides.establishedAt === undefined
      ? {}
      : { establishedAt: at(overrides.establishedAt) }),
    createdAt: at(overrides.createdAt ?? "2026-09-05T08:00:00.000Z"),
  };
}

export function putTemplates(
  pool: SqlitePoolStore,
  ...templates: readonly RoutingTemplateRecord[]
): Promise<void> {
  return pool.transaction(async (tx) => {
    for (const each of templates) await tx.insertRoutingTemplate(each);
  });
}

/** A foreign key stands under every reference, so a capture's assets exist first. */
export function putAssets(
  pool: SqlitePoolStore,
  ...assets: readonly Asset[]
): Promise<void> {
  return pool.transaction(async (tx) => {
    for (const each of assets) await tx.insertAsset(each);
  });
}

/** Carries the original's capture time and source identity; the edit is recorded separately. */
/** An ordinary capture carrying a link: its own id, its own time, its own identity. */
export function revisionOf(
  original: ItemRecord,
  overrides: { id: string; text: string; at: string },
): ItemRecord {
  return capture({
    id: overrides.id,
    text: overrides.text,
    createdAt: overrides.at,
    revisionOf: original.id,
  });
}

export function captured(
  item: ItemRecord,
  actionId = `action-${item.id}`,
): Action {
  return {
    id: actionId as ActionId,
    kind: "captured" satisfies ActionKind,
    subject: item.id,
    by: { kind: "source", source: item.source },
    at: item.createdAt,
    detail: {},
  };
}

export function markedProcessed(
  item: ItemRecord,
  overrides: {
    id?: string;
    at?: string;
    note?: string;
    place?: ManualPlace;
  } = {},
): RoutingRecord {
  return {
    id: (overrides.id ?? `routing-${item.id}`) as RoutingRecordId,
    item: item.id,
    target: {
      kind: "user",
      ...(overrides.place === undefined ? {} : { place: overrides.place }),
      ...(overrides.note === undefined ? {} : { note: overrides.note }),
    },
    state: "delivered",
    at: at(overrides.at ?? "2026-08-03T10:00:00.000Z"),
  };
}

export function reserved(
  item: ItemRecord,
  overrides: {
    id?: string;
    at?: string;
    capability?: string;
    arguments?: JsonObject;
  } = {},
): RoutingRecord {
  return {
    id: (overrides.id ?? `routing-${item.id}`) as RoutingRecordId,
    item: item.id,
    target: {
      kind: "destination",
      destination: "vault" as DestinationId,
      capability: (overrides.capability ?? "create-note") as CapabilityName,
      arguments: overrides.arguments ?? { path: "inbox/a-thought.md" },
    },
    state: "pending",
    at: at(overrides.at ?? "2026-08-03T10:00:00.000Z"),
  };
}

export function deliveryJob(
  record: RoutingRecord,
  jobId = `job-${record.id}`,
): Job {
  return {
    id: jobId as JobId,
    kind: "delivery",
    subject: { kind: "routing-record", record: record.id },
    attempt: 0,
    enqueuedAt: record.at,
  };
}

export function mirrorJob(item: ItemRecord, jobId = `job-${item.id}`): Job {
  return {
    id: jobId as JobId,
    kind: "mirror",
    subject: { kind: "item", item: item.id },
    attempt: 0,
    enqueuedAt: item.createdAt,
  };
}

/**
 * A capture as core will perform one: the item, the work it owes and the entry
 * recording it, all in one transaction. The store has no `appendCapture` — the
 * shape of a domain operation is core's, not the driver's — so the tests
 * assemble it here rather than repeating it.
 */
export function appendCapture(
  pool: SqlitePoolStore,
  record: ItemRecord,
  enqueued: readonly Job[] = [],
  action: Action = captured(record),
): Promise<Item> {
  return pool.transaction(async (tx) => {
    const item = await tx.insertItem(record);
    await tx.enqueue(enqueued);
    await tx.appendAction(action);
    return item;
  });
}
