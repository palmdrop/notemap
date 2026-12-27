import { abandoned, claim, complete, dueIn, extend, release } from "./work";
import type { CompletionRefusal } from "./work";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { LeaseRefusal } from "#types/api/refusal";
import type { Duration, LeaseId, Timestamp } from "#types/domain/ids";
import type { AbandonedPosition } from "#types/domain/position";
import type {
  AbandonedWork,
  ClaimRequest,
  JobKind,
  Lease,
  WorkOutcome,
} from "#types/domain/work";
import type { Page, Result, Slice } from "#types/result";

export type { CompletionRefusal } from "./work";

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

export function workApi(config: PoolConfig, ports: PoolPorts): WorkApi {
  return {
    claim: (request) => claim(ports, request),
    complete: (lease, outcome) => complete(config, ports, lease, outcome),
    extend: (lease, by) => extend(ports, lease, by),
    release: (lease) => release(ports, lease),
    abandoned: (page) => abandoned(ports, page),
    dueIn: (kinds, since) => dueIn(ports, kinds, since),
  };
}
