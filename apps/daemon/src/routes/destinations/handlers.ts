import type {
  CandidatesRequest,
  Capability,
  CapabilityName,
  Destination,
  DestinationId,
  DestinationKindName,
  JsonObject,
  JsonSchema,
  Pool,
} from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import {
  DESTINATION_DELETION_STATUS,
  DESTINATION_STATUS,
  RETIRE_STATUS,
} from "./statuses";
import {
  createDestinationRequestSchema,
  updateDestinationRequestSchema,
} from "./schemas";
import { readBody } from "../../utils/body";
import { readPickKey } from "../../utils/query";
import { givenOf, unmetGiven } from "../shared/given";
import type {
  createDestinationRoute,
  deleteDestinationRoute,
  destinationCandidatesRoute,
  destinationDescriptionRoute,
  destinationKindsRoute,
  destinationNamedRoute,
  destinationProbeRoute,
  destinationRememberedRoute,
  destinationsRoute,
  retireDestinationRoute,
  unretireDestinationRoute,
  updateDestinationRoute,
} from "./routes";
import type { Answer, Sending } from "../shared/sending";

/** What a destination is on the wire: when it was retired is not a client's business. */
function declared(destination: Destination) {
  return {
    id: destination.id,
    name: destination.name,
    kind: destination.kind,
    settings: destination.settings,
    retired: destination.retiredAt !== undefined,
  };
}

/**
 * How long a call that reaches the outside world is given. The delivery runner
 * bounds its own attempts; these three are asked by a person waiting on an
 * answer, and without a deadline an address that swallows packets holds the
 * request open for however long the runtime's own defaults happen to be.
 *
 * Generous rather than snappy: a vault on a slow mount is not a failure, and
 * what this is really for is the case that would never answer at all.
 */
const REACH_DEADLINE_MS = 20_000;

const reaching = (): AbortSignal => AbortSignal.timeout(REACH_DEADLINE_MS);

/** A read of pool state: it answers at once, cannot fail, and probes nothing. */
export function destinationsHandler(
  pool: Pool,
): Answer<typeof destinationsRoute> {
  return async (context, { send, refuse }) => {
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);
    return send(200, {
      values: (await pool.destinations.list(key.by)).map(declared),
    });
  };
}

export function destinationKindsHandler(
  pool: Pool,
): Answer<typeof destinationKindsRoute> {
  return (_, { send }) => send(200, { values: pool.destinations.kinds() });
}

/** Reaches the destination, so it is one of the three that can hang. */
export function destinationDescriptionHandler(
  pool: Pool,
): Answer<typeof destinationDescriptionRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as DestinationId;
    const report = await pool.destinations.describe(id, reaching());

    return report === undefined
      ? send(404, errorBody({ kind: "unknown-destination", destination: id }))
      : send(200, report);
  };
}

export function destinationProbeHandler(
  pool: Pool,
): Answer<typeof destinationProbeRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as DestinationId;
    const report = await pool.destinations.probe(id, reaching());

    return report === undefined
      ? send(404, errorBody({ kind: "unknown-destination", destination: id }))
      : send(200, report);
  };
}

/** What a field's own schema carries when a person may browse it rather than type it. */
const CANDIDATES_KEYWORD = "x-notemap-candidates";

function askable(schema: JsonSchema, field: string): boolean {
  const properties = schema["properties"];
  if (
    properties === null ||
    typeof properties !== "object" ||
    Array.isArray(properties)
  ) {
    return false;
  }

  const property = (properties as Record<string, unknown>)[field];
  if (property === null || typeof property !== "object") return false;

  return (property as Record<string, unknown>)[CANDIDATES_KEYWORD] === true;
}

/**
 * The same animal as `/description`: a question the destination answers,
 * slowly, and may refuse. The capability and the field are checked here,
 * before the destination is asked anything — the same shape `POST
 * /v1/items/{id}/route` refuses an undeclared capability with, on this
 * route's own terms rather than core's, since the port takes neither request
 * on faith.
 */
async function asking(
  pool: Pool,
  id: DestinationId,
  capability: CapabilityName,
  field: string,
  {
    send,
    refuse,
  }: Sending<typeof destinationCandidatesRoute | typeof destinationNamedRoute>,
): Promise<Response | Capability> {
  const description = await pool.destinations.describe(id, reaching());
  if (description === undefined) {
    return send(
      404,
      errorBody({ kind: "unknown-destination", destination: id }),
    );
  }
  if (description.kind === "undescribable") {
    return send(200, { kind: "unreachable", detail: description.detail });
  }
  if (description.kind === "unusable") {
    return send(200, description);
  }

  const declared = description.capabilities.find(
    (each) => each.name === capability,
  );
  if (declared === undefined) {
    return refuse({ kind: "capability-undeclared", capability });
  }
  if (!askable(declared.argumentsSchema, field)) {
    return refuse({ kind: "field-not-askable", capability, field });
  }

  return declared;
}

export function destinationCandidatesHandler(
  pool: Pool,
): Answer<typeof destinationCandidatesRoute> {
  return async (context, sending) => {
    const { send, refuse } = sending;
    const id = (context.req.param("id") ?? "") as DestinationId;
    const capability = (context.req.query("capability") ??
      "") as CapabilityName;
    const field = context.req.query("field") ?? "";
    const scope = context.req.query("scope");
    const given = givenOf(context.req.url);

    const declared = await asking(pool, id, capability, field, sending);
    if (declared instanceof Response) return declared;

    const unmet = unmetGiven(
      declared.argumentsSchema,
      capability,
      field,
      given,
    );
    if (unmet !== undefined) return refuse(unmet);

    const request: CandidatesRequest = {
      capability,
      field,
      ...(scope === undefined ? {} : { scope }),
      ...(Object.keys(given).length === 0 ? {} : { given }),
    };
    const report = await pool.destinations.candidates(id, request, reaching());

    return report === undefined
      ? send(404, errorBody({ kind: "unknown-destination", destination: id }))
      : send(200, report);
  };
}

/**
 * `/candidates` asks what a field could hold; this asks what one thing it
 * holds is called. The same checks first, and for the same reason: the port
 * takes neither request on faith.
 */
export function destinationNamedHandler(
  pool: Pool,
): Answer<typeof destinationNamedRoute> {
  return async (context, sending) => {
    const { send } = sending;
    const id = (context.req.param("id") ?? "") as DestinationId;
    const capability = (context.req.query("capability") ??
      "") as CapabilityName;
    const field = context.req.query("field") ?? "";
    const value = context.req.query("value") ?? "";

    const declared = await asking(pool, id, capability, field, sending);
    if (declared instanceof Response) return declared;

    const report = await pool.destinations.naming(
      id,
      { capability, field, value },
      reaching(),
    );

    return report === undefined
      ? send(404, errorBody({ kind: "unknown-destination", destination: id }))
      : send(200, report);
  };
}

/**
 * The other side of `/candidates`, and deliberately not its shape: nothing is
 * asked of the destination, so there is no describe to do first, no capability
 * to check against what it declares, and no `x-notemap-candidates` to require.
 * A capability nothing was routed with, or a field no record carries, has no
 * places — which is a true answer rather than a refusal, and answering it
 * without touching the destination is exactly what makes this usable when the
 * vault is not there.
 */
export function destinationRememberedHandler(
  pool: Pool,
): Answer<typeof destinationRememberedRoute> {
  return async (context, { send, refuse }) => {
    const id = (context.req.param("id") ?? "") as DestinationId;
    const capability = (context.req.query("capability") ??
      "") as CapabilityName;
    const field = context.req.query("field") ?? "";
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);
    const given = givenOf(context.req.url);

    const answer = await pool.destinations.remembered(
      id,
      {
        capability,
        field,
        ...(Object.keys(given).length === 0 ? {} : { given }),
      },
      key.by,
    );

    return answer === undefined
      ? send(404, errorBody({ kind: "unknown-destination", destination: id }))
      : send(200, answer);
  };
}

export function createDestinationHandler(
  pool: Pool,
): Answer<typeof createDestinationRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, createDestinationRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const created = await pool.destinations.create({
      name: body.value.name,
      kind: body.value.kind as DestinationKindName,
      settings: body.value.settings as JsonObject,
    });

    return created.kind === "refused"
      ? send(
          statusIn(DESTINATION_STATUS, created.refusal),
          errorBody(created.refusal),
        )
      : send(201, declared(created.value), {
          location: `/v1/destinations/${created.value.id}`,
        });
  };
}

export function updateDestinationHandler(
  pool: Pool,
): Answer<typeof updateDestinationRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, updateDestinationRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = (context.req.param("id") ?? "") as DestinationId;
    const { name, settings } = body.value;

    const edited = await pool.destinations.edit(id, {
      ...(name === undefined ? {} : { name }),
      ...(settings === undefined ? {} : { settings: settings as JsonObject }),
    });

    return edited.kind === "refused"
      ? send(
          statusIn(DESTINATION_STATUS, edited.refusal),
          errorBody(edited.refusal),
        )
      : send(200, declared(edited.value));
  };
}

export function retireDestinationHandler(
  pool: Pool,
  offer: boolean,
): Answer<typeof retireDestinationRoute | typeof unretireDestinationRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as DestinationId;
    const result = offer
      ? await pool.destinations.unretire(id)
      : await pool.destinations.retire(id);

    return result.kind === "refused"
      ? send(statusIn(RETIRE_STATUS, result.refusal), errorBody(result.refusal))
      : send(200, declared(result.value));
  };
}

/** `204`: the row is gone, so there is nothing to answer with. */
export function deleteDestinationHandler(
  pool: Pool,
): Answer<typeof deleteDestinationRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as DestinationId;
    const result = await pool.destinations.delete(id);

    return result.kind === "refused"
      ? send(
          statusIn(DESTINATION_DELETION_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : new Response(null, { status: 204 });
  };
}
