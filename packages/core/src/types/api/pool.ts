import type { JsonObject, JsonValue } from "../json";
import type {
  FeedPageRequest,
  Page,
  PageRequest,
  PickKey,
  Result,
  Slice,
} from "../result";
import type { Action, ActionQuery } from "../domain/action-log";
import type { Agent } from "../domain/agent";
import type {
  Asset,
  AssetMeta,
  AssetOutcome,
  BlobIntegrity,
} from "../domain/asset";
import type {
  CaptureEnvelope,
  CaptureOutcome,
  EditEnvelope,
} from "../domain/capture";
import type {
  CandidatesReport,
  CandidatesRequest,
  Destination,
  DestinationChanges,
  DestinationDraft,
  DestinationKind,
  DestinationProbe,
  DestinationReport,
  NamingReport,
  NamingRequest,
} from "../domain/destination";
import type {
  RoutingTemplate,
  RoutingTemplateChanges,
  RoutingTemplateDraft,
  SuppliedArguments,
} from "../domain/template";
import type { ResolvedTemplate } from "#pool/templates/apply";
import type { RoutingTemplateReport } from "#pool/templates/report";
import type { Artifact, EnrichmentStatus } from "../domain/enrichment";
import type {
  ArtifactId,
  AssetId,
  BatchId,
  DestinationId,
  RoutingTemplateId,
  Duration,
  EnrichmentName,
  ItemId,
  LeaseId,
  PoolIdentity,
  PoolSettingName,
  RoutingRecordId,
  SuggestionId,
  SyncCursor,
  TagName,
  Timestamp,
} from "../domain/ids";
import type { Counts, EditOutcome, Item, TagUse } from "../domain/item";
import type { FeedFilter, SurfaceFilter } from "../domain/filter";
import type { MirrorRecord, MirrorSubject } from "../domain/mirror";
import type { AbandonedPosition } from "../domain/position";
import type { PoolSetting } from "../domain/pool-setting";
import type {
  AttemptableDelivery,
  DeliveryRequest,
  OpenedOutput,
  Presence,
  PreviewReport,
  RememberedAnswer,
  RememberedRequest,
  RoutedRecord,
  RoutingRecord,
} from "../domain/routing";
import type { SourceUse } from "../domain/source";
import type {
  MeasuredStorage,
  ReclaimOutcome,
  RecordedStorage,
} from "../domain/storage";
import type { Suggestion } from "../domain/suggestion";
import type { Delta, Tombstone } from "../domain/sync";
import type {
  AbandonedWork,
  ClaimRequest,
  JobKind,
  Lease,
  WorkOutcome,
} from "../domain/work";
import type { MirrorReader } from "./ports";
import type {
  ActionLogRefusal,
  ArchiveRefusal,
  ArtifactRefusal,
  AssetRefusal,
  AssetStoreRefusal,
  CaptureRefusal,
  CancelRefusal,
  LocateRefusal,
  ReinstateRefusal,
  WithdrawRefusal,
  CompletionRefusal,
  DeliveryRefusal,
  DestinationDeletionRefusal,
  DestinationRefusal,
  RoutingTemplateRefusal,
  TemplateResolveRefusal,
  TemplateRoutingRefusal,
  EditRefusal,
  EnrichmentRefusal,
  LeaseRefusal,
  OutputRefusal,
  PoolSettingRefusal,
  PreviewRefusal,
  PurgeRefusal,
  RetireRefusal,
  RoutingRefusal,
  SuggestionRefusal,
  TagRefusal,
} from "./refusal";

export interface ItemsApi {
  get(id: ItemId): Promise<Item | undefined>;
  /** In the order asked, each once, leaving out an id the pool does not hold. */
  many(ids: readonly ItemId[]): Promise<readonly Item[]>;
  edit(
    id: ItemId,
    envelope: EditEnvelope,
    by: Agent,
  ): Promise<Result<EditOutcome, EditRefusal>>;
  /**
   * The signal is the caller's, for the same reason a capture's is: a trigger
   * tag asks the template's destination what it can do before anything is
   * written, and that is the one thing here that reaches off this machine.
   */
  tag(
    id: ItemId,
    tag: TagName,
    by: Agent,
    options?: Tagging,
  ): Promise<Result<Tagged, TagRefusal>>;
  untag(
    id: ItemId,
    tag: TagName,
    by: Agent,
    batch?: BatchId,
  ): Promise<Result<Tagged, TagRefusal>>;
  archive(
    id: ItemId,
    reason?: string,
    batch?: BatchId,
  ): Promise<Result<Item, ArchiveRefusal>>;
  unarchive(id: ItemId, batch?: BatchId): Promise<Result<Item, ArchiveRefusal>>;
  /**
   * One thing done to many items, each in turn and each on its own: an item
   * lands or is refused without the others, and a batch that stops halfway has
   * done half. An id named twice is acted on once. Sent again, the batch
   * answers what landed as it stands.
   */
  batch(
    batch: BatchId,
    items: readonly ItemId[],
    action: BatchAction,
  ): Promise<readonly BatchOutcome[]>;
  purge(id: ItemId): Promise<Result<readonly Tombstone[], PurgeRefusal>>;
}

export interface ViewsApi {
  feed(page: FeedPageRequest, filter?: FeedFilter): Promise<Slice<Item>>;
  /** Oldest first unless asked otherwise, which is the only way it differs from the feed. */
  queue(page: PageRequest, filter?: SurfaceFilter): Promise<Slice<Item>>;
  archived(page: PageRequest, filter?: SurfaceFilter): Promise<Slice<Item>>;
  /** `since` adds how many were captured from then on: a shell asks from its own midnight. */
  counts(since?: Timestamp): Promise<Counts>;
}

export interface TagsApi {
  /**
   * Whole and unpaginated: a caller completing a tag holds the set and matches
   * it itself. By frecency unless asked by name.
   */
  inUse(by?: PickKey): Promise<readonly TagUse[]>;
}

export interface SourcesApi {
  /**
   * Every source the pool has seen, most recently captured first. Whole and
   * unnarrowed, as tags are: a source is discovered rather than created, so
   * there is nothing to list beside what the items say.
   */
  inUse(): Promise<readonly SourceUse[]>;
}

export interface SuggestionsApi {
  pendingFor(item: ItemId): Promise<readonly Suggestion[]>;
  accept(id: SuggestionId): Promise<Result<Item, SuggestionRefusal>>;
  reject(id: SuggestionId): Promise<Result<Suggestion, SuggestionRefusal>>;
}

export interface EnrichmentApi {
  statusOf(item: ItemId): Promise<readonly EnrichmentStatus[]>;
  request(
    item: ItemId,
    enrichment: EnrichmentName,
  ): Promise<Result<EnrichmentStatus, EnrichmentRefusal>>;
  artifactsFor(item: ItemId): Promise<readonly Artifact[]>;
  correct(
    artifact: ArtifactId,
    content: JsonObject,
  ): Promise<Result<Artifact, ArtifactRefusal>>;
}

export interface DestinationsApi {
  /**
   * Instant and probing nothing; retired ones included, since a record may
   * still name one. By frecency unless asked by name.
   */
  list(by?: PickKey): Promise<readonly Destination[]>;
  /** The one call that reaches the outside world. Absent means no destination has that id. */
  describe(
    id: DestinationId,
    signal?: AbortSignal,
  ): Promise<DestinationReport | undefined>;
  /**
   * What one field of one capability's arguments could hold. Also reaches the
   * outside world, and may be asked one scope at a time. Absent means no
   * destination has that id.
   */
  candidates(
    id: DestinationId,
    request: CandidatesRequest,
    signal?: AbortSignal,
  ): Promise<CandidatesReport | undefined>;
  /**
   * What one value that field holds is called, asked of the destination. The
   * other direction of `candidates`, and a separate ask because it is a
   * separate question: a browse is a capped sample and may be truncated, and
   * the value a surface is holding is exactly the one a sample may not carry.
   * Absent means no destination has that id.
   */
  naming(
    id: DestinationId,
    request: NamingRequest,
    signal?: AbortSignal,
  ): Promise<NamingReport | undefined>;
  /**
   * The same question `candidates` asks, answered from the pool's own routing
   * records: what this field has already held here, how often, and when last.
   * Nothing goes and looks, so this answers whether or not the destination can
   * be reached. Absent means no destination has that id.
   */
  remembered(
    id: DestinationId,
    request: Omit<RememberedRequest, "destination">,
    by?: PickKey,
  ): Promise<RememberedAnswer | undefined>;
  /**
   * Whether it is really there, which describing never asks. Writes nothing.
   * Absent means no destination has that id.
   */
  probe(
    id: DestinationId,
    signal?: AbortSignal,
  ): Promise<DestinationProbe | undefined>;
  /** Every kind the host wired an adapter for, with the schema its settings must satisfy. */
  kinds(): readonly DestinationKind[];

  create(
    draft: DestinationDraft,
  ): Promise<Result<Destination, DestinationRefusal>>;
  /**
   * Name, settings or both, in one transaction: two calls would leave an edit
   * half-applied. The kind is not among them, and a half that arrives
   * unchanged appends nothing.
   */
  edit(
    id: DestinationId,
    changes: DestinationChanges,
  ): Promise<Result<Destination, DestinationRefusal>>;

  retire(id: DestinationId): Promise<Result<Destination, RetireRefusal>>;
  unretire(id: DestinationId): Promise<Result<Destination, RetireRefusal>>;

  /** Allowed only where no routing record has ever named it. */
  delete(id: DestinationId): Promise<Result<void, DestinationDeletionRefusal>>;
}

export interface TemplatesApi {
  /** Instant and asking nothing: what the pool holds, by frecency unless asked by name. */
  list(by?: PickKey): Promise<readonly RoutingTemplate[]>;
  get(id: RoutingTemplateId): Promise<RoutingTemplate | undefined>;

  create(
    draft: RoutingTemplateDraft,
  ): Promise<Result<RoutingTemplate, RoutingTemplateRefusal>>;
  /**
   * Every field a person supplied, in one transaction, on `destinations.edit`'s
   * terms. A `triggerTag` of `null` takes the tag off.
   */
  edit(
    id: RoutingTemplateId,
    changes: RoutingTemplateChanges,
  ): Promise<Result<RoutingTemplate, RoutingTemplateRefusal>>;
  /**
   * Deleted rather than retired: a record made from one keeps resolving without
   * it, since the record carries what it routed as.
   */
  delete(id: RoutingTemplateId): Promise<Result<void, RoutingTemplateRefusal>>;

  /**
   * Whether its destination can support it *now*: the one call here that
   * reaches the outside world, and so the one that can hang. Asked per
   * template. Absent means no template has that id.
   */
  report(
    id: RoutingTemplateId,
    signal?: AbortSignal,
  ): Promise<RoutingTemplateReport | undefined>;

  /**
   * What this template would route this item as — the destination, the
   * capability and the expanded arguments — reserving nothing. A different
   * question from a preview, which answers bytes.
   */
  resolve(
    item: ItemId,
    id: RoutingTemplateId,
    supplied?: SuppliedArguments,
  ): Promise<Result<ResolvedTemplate, TemplateResolveRefusal>>;

  /**
   * The decision, made from a template. Lands in the same path a hand-made one
   * takes, with the arguments expanded and the record naming the template.
   */
  route(
    item: ItemId,
    id: RoutingTemplateId,
    options?: TemplateRouting,
  ): Promise<Result<RoutedRecord, TemplateRoutingRefusal>>;
}

/** What a decision from a template carries that the template itself does not. */
export type TemplateRouting = {
  readonly firedByTag?: boolean;
  readonly signal?: AbortSignal;
  /** The words this one delivery carries. A template holds none of its own. */
  readonly content?: JsonObject;
  /** Values for the template's asked arguments. */
  readonly arguments?: SuppliedArguments;
};

/**
 * What a tag or an untag did. `changed` is false where it was absorbed: the
 * item already carried the tag, or did not. `fired` is the reservation a
 * trigger tag made, where it made one.
 */
export type Tagged = {
  readonly item: Item;
  readonly changed: boolean;
  readonly fired?: RoutingRecordId;
};

export type BatchAction =
  | {
      readonly kind: "tag";
      readonly tag: TagName;
      readonly arguments?: SuppliedArguments;
    }
  | { readonly kind: "untag"; readonly tag: TagName }
  | { readonly kind: "archive"; readonly reason?: string }
  | { readonly kind: "unarchive" };

/**
 * `reserved` is the record the batch's trigger tag holds pending on the item,
 * which is what calling the batch off cancels. `skipped` is an item already as
 * asked, or one a trigger tag landed on without reserving anything.
 */
export type BatchOutcome =
  | {
      readonly id: ItemId;
      readonly outcome: "reserved";
      readonly record: RoutingRecordId;
      readonly item: Item;
    }
  | {
      readonly id: ItemId;
      readonly outcome:
        "tagged" | "untagged" | "archived" | "unarchived" | "skipped";
      readonly item: Item;
    }
  | {
      readonly id: ItemId;
      readonly outcome: "refused";
      readonly refusal: TagRefusal | ArchiveRefusal;
    };

export type Tagging = {
  readonly signal?: AbortSignal;
  /** Values for the asked arguments of the template the tag fires. */
  readonly arguments?: SuppliedArguments;
  readonly batch?: BatchId;
};

export interface PoolSettingsApi {
  /** Every known pool setting, with its effective value — unset reads as its default. */
  list(): Promise<readonly PoolSetting[]>;
  /** One at a time, so two callers changing two settings never clobber each other. */
  change(
    name: PoolSettingName,
    value: JsonValue,
  ): Promise<Result<PoolSetting, PoolSettingRefusal>>;
}

export interface RoutingApi {
  /** The record it answers is pending: its delivery comes due at `until`, and lands later. */
  route(
    item: ItemId,
    delivery: DeliveryRequest,
    /** Bounds asking the destination to describe itself. Core imposes no timeout of its own. */
    signal?: AbortSignal,
  ): Promise<Result<RoutedRecord, DeliveryRefusal>>;
  /**
   * Projected on demand rather than handed over as a snapshot, so what leaves
   * is the item as it now stands and the destination as it now is. Absent where
   * there is nothing left to carry out.
   */
  deliveryFor(
    record: RoutingRecordId,
    /** From 1, which the delivery carries to its adapter. */
    attempt: number,
  ): Promise<AttemptableDelivery | undefined>;
  /**
   * What this destination would write, committing nothing. Indicative rather
   * than binding: the delivery converts again when it runs.
   */
  preview(
    item: ItemId,
    delivery: DeliveryRequest,
    signal?: AbortSignal,
  ): Promise<Result<PreviewReport, PreviewRefusal>>;
  /** Returns the item to the queue, and answers it as it now stands. */
  cancelDelivery(record: RoutingRecordId): Promise<Result<Item, CancelRefusal>>;
  /**
   * The record stays and stops counting, so the item returns to the queue and
   * is no longer sealed by it. A trigger tag it was made by comes off with it.
   */
  withdraw(
    record: RoutingRecordId,
  ): Promise<Result<RoutingRecord, WithdrawRefusal>>;
  /**
   * Asks the destination whether what the record points at is still there.
   * Advisory: nothing in the pool reads the answer, and anything the
   * destination could not say is `unknown`.
   */
  locate(
    record: RoutingRecordId,
    signal?: AbortSignal,
  ): Promise<Result<Presence, LocateRefusal>>;
  /** Puts back the trigger tag, without firing it, where the item no longer holds it. */
  reinstate(
    record: RoutingRecordId,
  ): Promise<Result<RoutingRecord, ReinstateRefusal>>;
  markProcessed(
    item: ItemId,
    note?: string,
  ): Promise<Result<RoutingRecord, RoutingRefusal>>;
  recordsFor(item: ItemId): Promise<readonly RoutingRecord[]>;
  /** A record carrying no output is refused rather than answered empty. */
  openOutput(
    record: RoutingRecordId,
    signal?: AbortSignal,
  ): Promise<Result<OpenedOutput, OutputRefusal>>;
}

export interface AssetsApi {
  /**
   * The id is the uploader's, so a capture naming an asset can be written
   * before its bytes are sent. Everything else an upload is declined for — a
   * size cap, a digest that disagrees — is interface policy and stays the
   * host's.
   */
  store(
    id: AssetId,
    bytes: AsyncIterable<Uint8Array>,
    meta: AssetMeta,
  ): Promise<Result<AssetOutcome, AssetStoreRefusal>>;
  get(id: AssetId): Promise<Asset | undefined>;
  open(
    id: AssetId,
    signal?: AbortSignal,
  ): Promise<Result<AsyncIterable<Uint8Array>, AssetRefusal>>;
  verify(id: AssetId): Promise<BlobIntegrity>;
}

export interface WorkApi {
  claim(request: ClaimRequest): Promise<readonly Lease[]>;
  complete(
    lease: LeaseId,
    outcome: WorkOutcome,
  ): Promise<Result<void, CompletionRefusal>>;
  extend(lease: LeaseId, by: Duration): Promise<Result<Lease, LeaseRefusal>>;
  /**
   * Hands the job back as though never claimed. A delivery's lease is released
   * only where nothing was asked for under it: a delivery nobody has tried
   * leaves its item amendable, so releasing one that was read would let an
   * edit change words already on their way.
   */
  release(lease: LeaseId): Promise<Result<void, LeaseRefusal>>;

  /**
   * How long until the next job of these kinds waiting on a time comes due — a
   * fired template's window, a retry's backoff — so a host can wake for it
   * rather than for its next poll. Nothing where none is waiting.
   *
   * `since` is when the host last claimed, read from the pool's clock: a job
   * that came due after it is one that claim may have missed, and answers
   * zero. One due by then is left out, as one the claim passed over.
   */
  dueIn(
    kinds: readonly JobKind[],
    since?: Timestamp,
  ): Promise<Duration | undefined>;

  /** Everything core has stopped retrying, of every kind, in one list. */
  abandoned(
    page: Page<AbandonedPosition>,
  ): Promise<Slice<AbandonedWork, AbandonedPosition>>;
}

export interface ActionsApi {
  read(query: ActionQuery, page: PageRequest): Promise<Slice<Action>>;
  clear(item?: ItemId): Promise<Result<void, ActionLogRefusal>>;
}

export interface SyncApi {
  changesSince(cursor: SyncCursor | undefined, limit: number): Promise<Delta>;
}

export interface MirrorApi {
  /** What the mirror would write for this now, or nothing if it has gone. */
  recordFor(subject: MirrorSubject): Promise<MirrorRecord | undefined>;
}

export type MirrorReport = {
  readonly checked: number;
  readonly missing: readonly ItemId[];
  readonly drifted: readonly AssetId[];
};

/**
 * Fast checks that every item has a pair that parses and records the right
 * `modified_at`; deep additionally re-serialises and compares byte for byte,
 * and hashes every referenced blob.
 */
export type VerifyDepth = "fast" | "deep";

/**
 * Rebuild is absent: it makes a pool rather than operating on one. Verify and
 * repair take a reader as an argument, so a pool never holds one.
 */
export interface MaintenanceApi {
  verifyMirror(reader: MirrorReader, depth: VerifyDepth): Promise<MirrorReport>;
  repairMirror(reader: MirrorReader): Promise<MirrorReport>;
  sweepUnreferencedAssets(): Promise<readonly AssetId[]>;
  /** Answers what it took; stopped, what it had taken by then. */
  reclaimUnnamedBlobs(signal?: AbortSignal): Promise<ReclaimOutcome>;
}

/**
 * How much the pool has taken, split by what the answer costs: `recorded` is
 * two reads, `measure` is a walk of every blob and every mirror file. Neither
 * deletes anything, and neither remembers an answer — whether to hold one, and
 * how to say when it was taken, is the host's.
 */
export interface StorageApi {
  recorded(): Promise<RecordedStorage>;
  /**
   * Walks. Throws where the signal fires rather than answering what it had
   * reached by then, since a measurement is read as the whole of something.
   */
  measure(signal?: AbortSignal): Promise<MeasuredStorage>;
}

export interface Pool {
  identity(): Promise<PoolIdentity>;

  /**
   * The signal is the caller's: a capture carrying a trigger tag asks the
   * template's destination what it can do, which is the one thing here that
   * reaches beyond this machine and the one thing that can hang.
   */
  capture(
    envelope: CaptureEnvelope,
    signal?: AbortSignal,
  ): Promise<Result<CaptureOutcome, CaptureRefusal>>;

  readonly items: ItemsApi;
  readonly views: ViewsApi;
  readonly tags: TagsApi;
  readonly sources: SourcesApi;
  readonly suggestions: SuggestionsApi;
  readonly enrichment: EnrichmentApi;
  readonly destinations: DestinationsApi;
  readonly templates: TemplatesApi;
  readonly settings: PoolSettingsApi;
  readonly routing: RoutingApi;
  readonly assets: AssetsApi;
  readonly work: WorkApi;
  readonly mirror: MirrorApi;
  readonly actions: ActionsApi;
  readonly sync: SyncApi;
  readonly storage: StorageApi;
  readonly maintenance: MaintenanceApi;

  /** Disposes the pool, releasing every port that holds something open. */
  close(): Promise<void>;
}
