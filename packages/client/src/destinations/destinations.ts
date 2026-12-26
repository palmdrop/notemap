import { acknowledged, answered, type Api } from "#api/http";
import type {
  CandidatesRequest,
  CreateDestinationRequest,
  Destination,
  DestinationCandidates,
  DestinationDescription,
  DestinationId,
  DestinationKind,
  DestinationNamed,
  DestinationProbe,
  DestinationRemembered,
  NamingRequest,
  RememberedRequest,
  UpdateDestinationRequest,
} from "#api/types";
import type { Observable } from "rxjs";

export interface DestinationsApi {
  /** What was last read, for a screen to render while the pool is unreachable. */
  readonly all: Observable<readonly Destination[]>;
  /**
   * The same cache, read now. For the callers that are not a rendered screen
   * and have no subscription to hang on: naming a destination in a line of
   * text is a question with an answer, not a thing to redraw.
   */
  readonly held: readonly Destination[];

  /**
   * The kinds as last read, for a screen to draw a destination by while the
   * pool is unreachable. Absent until the daemon has answered once.
   */
  readonly allKinds: Observable<readonly DestinationKind[] | undefined>;

  /**
   * Fills the cache `all` answers from, and answers the same list. Refreshes
   * the kinds `allKinds` answers from too, where the daemon answers them.
   */
  load(): Promise<readonly Destination[]>;
  /**
   * Every kind the daemon has an adapter for, with the schema a form is built
   * from. Answered from the cache, and read from the daemon where it is empty.
   */
  kinds(): Promise<readonly DestinationKind[]>;
  /** What one can do, asked now. Answered from a declared shape, so it reaches nothing. */
  describe(id: DestinationId): Promise<DestinationDescription>;
  /**
   * Whether it is really there, asked now and kept by nothing: what a probe
   * found is true of a moment, and a cached one would say a vault is fine long
   * after somebody unplugged it.
   */
  probe(id: DestinationId): Promise<DestinationProbe>;
  /**
   * What one field of one capability's arguments could hold, asked now and
   * never cached: a vault's contents are somebody else's state, stale the
   * moment somebody else writes a file. Held only for as long as whoever
   * asked keeps the answer.
   */
  candidates(
    id: DestinationId,
    request: CandidatesRequest,
  ): Promise<DestinationCandidates>;
  /**
   * What one value that field holds is called. The other direction of
   * `candidates`, and asked separately because a browse is a capped sample:
   * the value a surface is already holding is exactly the one a truncated
   * answer may never mention. Asked now and kept by nothing, on the same
   * terms — a title is somebody else's state and changes without notice.
   */
  named(id: DestinationId, request: NamingRequest): Promise<DestinationNamed>;
  /**
   * The same question, answered from the pool rather than the destination:
   * what this field has already held here. Nothing goes and looks, so it
   * answers whether or not the destination can be reached — which is what
   * keeps a place typeable against a vault that is not there.
   */
  remembered(
    id: DestinationId,
    request: RememberedRequest,
  ): Promise<DestinationRemembered>;

  create(request: CreateDestinationRequest): Promise<Destination>;
  update(
    id: DestinationId,
    changes: UpdateDestinationRequest,
  ): Promise<Destination>;
  retire(id: DestinationId): Promise<Destination>;
  unretire(id: DestinationId): Promise<Destination>;
  /** Refused by the pool where a routing record has ever named it. */
  delete(id: DestinationId): Promise<void>;
}

export type DestinationsDeps = {
  readonly api: Api;
  /** The cache a screen renders from, which every call here keeps current. */
  readonly all: Observable<readonly Destination[]>;
  /** The same cache, read now rather than subscribed to. */
  readonly held: () => readonly Destination[];
  readonly cached: (destinations: readonly Destination[]) => Promise<void>;
  readonly allKinds: Observable<readonly DestinationKind[] | undefined>;
  readonly heldKinds: () => readonly DestinationKind[] | undefined;
  readonly cachedKinds: (kinds: readonly DestinationKind[]) => Promise<void>;
  /** Replaces or drops one, so a mutation does not cost a second read. */
  readonly settled: (id: DestinationId, held?: Destination) => Promise<void>;
};

/** None of this is an outbox operation: an offline edit would accept what the pool may refuse. */
export function createDestinations(deps: DestinationsDeps): DestinationsApi {
  const { api } = deps;

  let readingKinds: Promise<readonly DestinationKind[]> | undefined;

  function readKinds(): Promise<readonly DestinationKind[]> {
    readingKinds ??= (async () => {
      const answer = await answered(api.GET("/v1/destination-kinds"));
      await deps.cachedKinds(answer.values);
      return answer.values;
    })().finally(() => {
      readingKinds = undefined;
    });
    return readingKinds;
  }

  return {
    all: deps.all,
    allKinds: deps.allKinds,

    get held() {
      return deps.held();
    },

    async load(): Promise<readonly Destination[]> {
      // Not waited for: a kinds read that fails keeps the kinds last read, and
      // costs nobody the destinations, which are what this answers.
      void readKinds().catch(() => undefined);
      const answer = await answered(api.GET("/v1/destinations"));
      await deps.cached(answer.values);
      return answer.values;
    },

    kinds(): Promise<readonly DestinationKind[]> {
      const held = deps.heldKinds();
      return held === undefined ? readKinds() : Promise.resolve(held);
    },

    describe(id: DestinationId): Promise<DestinationDescription> {
      return answered(
        api.GET("/v1/destinations/{id}/description", {
          params: { path: { id } },
        }),
      );
    },

    /** Whether it is really there, which describing never asks. Kept by nothing here. */
    probe(id: DestinationId): Promise<DestinationProbe> {
      return answered(
        api.GET("/v1/destinations/{id}/probe", {
          params: { path: { id } },
        }),
      );
    },

    /** A passthrough on `describe()`'s own terms: asked now, kept by nothing here. */
    candidates(
      id: DestinationId,
      request: CandidatesRequest,
    ): Promise<DestinationCandidates> {
      return answered(
        api.GET("/v1/destinations/{id}/candidates", {
          params: { path: { id }, query: request },
        }),
      );
    },

    /** The other direction of `candidates`: one value, and what it is called. */
    named(
      id: DestinationId,
      request: NamingRequest,
    ): Promise<DestinationNamed> {
      return answered(
        api.GET("/v1/destinations/{id}/named", {
          params: { path: { id }, query: request },
        }),
      );
    },

    /** The pool's own answer, and so the one that survives an unreachable destination. */
    remembered(
      id: DestinationId,
      request: RememberedRequest,
    ): Promise<DestinationRemembered> {
      return answered(
        api.GET("/v1/destinations/{id}/remembered", {
          params: { path: { id }, query: request },
        }),
      );
    },

    async create(request: CreateDestinationRequest): Promise<Destination> {
      const created = await answered(
        api.POST("/v1/destinations", { body: request }),
      );
      await deps.settled(created.id, created);
      return created;
    },

    async update(
      id: DestinationId,
      changes: UpdateDestinationRequest,
    ): Promise<Destination> {
      const edited = await answered(
        api.PATCH("/v1/destinations/{id}", {
          params: { path: { id } },
          body: changes,
        }),
      );
      await deps.settled(id, edited);
      return edited;
    },

    retire: (id) => retirement(deps, id, "retire"),
    unretire: (id) => retirement(deps, id, "unretire"),

    async delete(id: DestinationId): Promise<void> {
      await acknowledged(
        api.DELETE("/v1/destinations/{id}", { params: { path: { id } } }),
      );
      await deps.settled(id);
    },
  };
}

async function retirement(
  deps: DestinationsDeps,
  id: DestinationId,
  which: "retire" | "unretire",
): Promise<Destination> {
  const answer = await (which === "retire"
    ? answered(
        deps.api.POST("/v1/destinations/{id}/retire", {
          params: { path: { id } },
        }),
      )
    : answered(
        deps.api.POST("/v1/destinations/{id}/unretire", {
          params: { path: { id } },
        }),
      ));

  await deps.settled(id, answer);
  return answer;
}
