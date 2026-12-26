import type { JsonValue } from "../json";
import type { Page, Result, Slice } from "../result";
import type { CaptureEnvelope, CaptureOutcome } from "../domain/capture";
import type { AssetsApi } from "#pool/assets/index";
import type { DestinationsApi } from "#pool/destinations/index";
import type { RoutingApi } from "#pool/routing/index";
import type { TemplatesApi } from "#pool/templates/index";
import type { CaptureRefusal, ItemsApi } from "#pool/items/index";
import type {
  ActionsApi,
  SourcesApi,
  TagsApi,
  ViewsApi,
} from "#pool/views/index";
import type {
  AssetId,
  Duration,
  LeaseId,
  PoolIdentity,
  PoolSettingName,
  Timestamp,
} from "../domain/ids";
import type { MirrorRecord, MirrorSubject } from "../domain/mirror";
import type { AbandonedPosition } from "../domain/position";
import type { PoolSetting } from "../domain/pool-setting";
import type {
  MeasuredStorage,
  ReclaimOutcome,
  RecordedStorage,
} from "../domain/storage";
import type {
  AbandonedWork,
  ClaimRequest,
  JobKind,
  Lease,
  WorkOutcome,
} from "../domain/work";
import type {
  CompletionRefusal,
  LeaseRefusal,
  PoolSettingRefusal,
} from "./refusal";

export interface PoolSettingsApi {
  /** Every known pool setting, with its effective value — unset reads as its default. */
  list(): Promise<readonly PoolSetting[]>;
  /** One at a time, so two callers changing two settings never clobber each other. */
  change(
    name: PoolSettingName,
    value: JsonValue,
  ): Promise<Result<PoolSetting, PoolSettingRefusal>>;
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

export interface MirrorApi {
  /** What the mirror would write for this now, or nothing if it has gone. */
  recordFor(subject: MirrorSubject): Promise<MirrorRecord | undefined>;
}

export interface MaintenanceApi {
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
  readonly destinations: DestinationsApi;
  readonly templates: TemplatesApi;
  readonly settings: PoolSettingsApi;
  readonly routing: RoutingApi;
  readonly assets: AssetsApi;
  readonly work: WorkApi;
  readonly mirror: MirrorApi;
  readonly actions: ActionsApi;
  readonly storage: StorageApi;
  readonly maintenance: MaintenanceApi;

  /** Disposes the pool, releasing every port that holds something open. */
  close(): Promise<void>;
}
