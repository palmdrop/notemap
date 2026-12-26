import { candidates } from "./candidates";
import { create, edit, remove, retire, unretire } from "./lifecycle";
import { naming } from "./naming";
import { probe } from "./probe";
import { remembered } from "./remembered";
import { describe, list } from "./reports";
import type {
  DestinationCreationRefusal,
  DestinationDeletionRefusal,
  DestinationRefusal,
  RetireRefusal,
} from "./lifecycle";
import type { PoolPorts } from "#types/api/ports";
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
} from "#types/domain/destination";
import type { DestinationId } from "#types/domain/ids";
import type {
  RememberedAnswer,
  RememberedRequest,
} from "#types/domain/routing";
import type { PickKey, Result } from "#types/result";

export * from "./candidates";
export * from "./naming";
export * from "./lifecycle";
export * from "./probe";
export * from "./registry";
export * from "./remembered";
export * from "./reports";
export * from "./usability";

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
  ): Promise<Result<Destination, DestinationCreationRefusal>>;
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

export function destinationsApi(ports: PoolPorts): DestinationsApi {
  return {
    list: (by) => list(ports, by),
    describe: (id, signal) => describe(ports, id, signal),
    candidates: (id, request, signal) => candidates(ports, id, request, signal),
    naming: (id, request, signal) => naming(ports, id, request, signal),
    probe: (id, signal) => probe(ports, id, signal),
    remembered: (id, request, by) => remembered(ports, id, request, by),
    kinds: () => ports.destinations.kinds(),
    create: (draft) => create(ports, draft),
    edit: (id, changes) => edit(ports, id, changes),
    retire: (id) => retire(ports, id),
    unretire: (id) => unretire(ports, id),
    delete: (id) => remove(ports, id),
  };
}
