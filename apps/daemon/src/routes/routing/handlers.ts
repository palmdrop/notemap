import type { z } from "zod";

import type {
  CapabilityName,
  DeliveryRequest,
  DestinationId,
  ItemId,
  JsonObject,
  ManualMark,
  Pool,
  PreviewReport,
  RoutingRecordId,
  RoutingTemplateId,
} from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import {
  AMEND_MARK_STATUS,
  CANCEL_STATUS,
  DELIVERY_STATUS,
  LOCATE_STATUS,
  OUTPUT_STATUS,
  REINSTATE_STATUS,
  WITHDRAW_STATUS,
  ROUTING_STATUS,
  TEMPLATE_ROUTING_STATUS,
} from "./statuses";
import { TEMPLATE_RESOLVE_STATUS } from "../templates/statuses";
import { markProcessedRequestSchema, routeRequestSchema } from "./schemas";
import { contentDisposition } from "../../assets/content-disposition";
import { MAX_PREVIEW_BYTES } from "../../constants";
import { dispositionFor, essence } from "../../assets/disposition";
import { readBody } from "../../utils/body";
import { readPickKey } from "../../utils/query";
import type {
  amendMarkRoute,
  cancelDeliveryRoute,
  deliveryPresenceRoute,
  markProcessedRoute,
  markWordsRoute,
  previewRouteRoute,
  reinstateDeliveryRoute,
  routeItemRoute,
  routingOutputRoute,
  routingRecordsRoute,
  withdrawDeliveryRoute,
} from "./routes";
import type { Answer } from "../shared/sending";
import { webStream } from "../../utils/stream";

/** An output has no filename of its own, and an unknown media type gets no extension rather than a guessed one. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  "text/markdown": ".md",
  "text/plain": ".txt",
  "application/json": ".json",
};

function outputFilename(record: RoutingRecordId, mediaType: string): string {
  return `${record}${EXTENSIONS[essence(mediaType)] ?? ""}`;
}

export function markProcessedHandler(
  pool: Pool,
): Answer<typeof markProcessedRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, markProcessedRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    const result = await pool.routing.markProcessed(
      id as ItemId,
      manualMark(body.value),
    );

    return result.kind === "refused"
      ? send(
          statusIn(ROUTING_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

export function amendMarkHandler(pool: Pool): Answer<typeof amendMarkRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, markProcessedRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const record = context.req.param("record") ?? "";
    const result = await pool.routing.amendMark(
      record as RoutingRecordId,
      manualMark(body.value),
    );

    return result.kind === "refused"
      ? send(
          statusIn(AMEND_MARK_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

export function markWordsHandler(pool: Pool): Answer<typeof markWordsRoute> {
  return async (context, { send, refuse }) => {
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);

    return send(200, await pool.routing.markWords(key.by));
  };
}

export function manualMark(
  body: z.infer<typeof markProcessedRequestSchema>,
): ManualMark {
  const { place, note } = body;
  return {
    ...(place === undefined
      ? {}
      : "destination" in place
        ? { place: { destination: place.destination as DestinationId } }
        : { place: { words: place.words } }),
    ...(note === undefined ? {} : { note }),
  };
}

export function routingRecordsHandler(
  pool: Pool,
): Answer<typeof routingRecordsRoute> {
  return async (context, { send, refuse }) => {
    const id = context.req.param("id") ?? "";

    // Unlike the action log, this is the item's own state and goes when it
    // does, so an empty list for an unknown id would be a claim about an item.
    if ((await pool.items.get(id as ItemId)) === undefined) {
      return refuse({ kind: "no-such-item", item: id });
    }

    return send(200, { values: await pool.routing.recordsFor(id as ItemId) });
  };
}

/** A decision, held for its undo window: the `200` is a pending record and when it comes due. */
export function routeHandler(pool: Pool): Answer<typeof routeItemRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, routeRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";

    const content = body.value.content as JsonObject | undefined;

    if ("template" in body.value) {
      const supplied = body.value.arguments;
      const applied = await pool.templates.route(
        id as ItemId,
        body.value.template as RoutingTemplateId,
        {
          ...(content === undefined ? {} : { content }),
          ...(supplied === undefined ? {} : { arguments: supplied }),
        },
      );

      return applied.kind === "refused"
        ? send(
            statusIn(TEMPLATE_ROUTING_STATUS, applied.refusal),
            errorBody(applied.refusal),
          )
        : send(200, applied.value);
    }

    const result = await pool.routing.route(id as ItemId, {
      destination: body.value.destination as DestinationId,
      capability: body.value.capability as CapabilityName,
      arguments: body.value.arguments as JsonObject,
      ...(content === undefined ? {} : { content }),
    });

    return result.kind === "refused"
      ? send(
          statusIn(DELIVERY_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

/** A `POST` that reserves nothing, appends nothing and writes nothing. */
export function previewHandler(pool: Pool): Answer<typeof previewRouteRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, routeRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";

    const content = body.value.content as JsonObject | undefined;

    // A template is resolved first and previewed as what it resolved to:
    // previewing one costs nothing the composer does not already ask for.
    let resolved: DeliveryRequest;
    if ("template" in body.value) {
      const from = await pool.templates.resolveWith(
        id as ItemId,
        body.value.template as RoutingTemplateId,
        body.value.arguments ?? {},
      );
      if (from.kind === "refused") {
        return send(
          statusIn(TEMPLATE_RESOLVE_STATUS, from.refusal),
          errorBody(from.refusal),
        );
      }
      resolved = from.value;
    } else {
      resolved = {
        destination: body.value.destination as DestinationId,
        capability: body.value.capability as CapabilityName,
        arguments: body.value.arguments as JsonObject,
      };
    }

    const request = content === undefined ? resolved : { ...resolved, content };

    const result = await pool.routing.preview(
      id as ItemId,
      request,
      context.req.raw.signal,
    );

    if (result.kind === "refused") {
      return send(
        statusIn(DELIVERY_STATUS, result.refusal),
        errorBody(result.refusal),
      );
    }

    const report = result.value;
    return send(
      200,
      report.kind === "previewed"
        ? await readable(report, context.req.raw.signal)
        : report,
    );
  };
}

/** Inline, because a preview is stored nowhere and there is no second fetch to point at. */
async function readable(
  report: PreviewReport & { kind: "previewed" },
  signal?: AbortSignal,
) {
  const { content, note } = report;
  const said = note === undefined ? {} : { note };

  if (content === undefined) return { kind: "previewed" as const, ...said };

  const read = TEXTUAL.test(essence(content.mediaType))
    ? await take(await content.open(signal), MAX_PREVIEW_BYTES)
    : undefined;

  return {
    kind: "previewed" as const,
    content: {
      mediaType: content.mediaType,
      ...(read === undefined ? {} : { text: read.text }),
      truncated: read?.truncated ?? false,
    },
    ...said,
  };
}

/** What can be put in a JSON string honestly. */
const TEXTUAL = /^text\/|^application\/(json|xml|yaml)$|\+(json|xml)$/;

/**
 * Decoded as it arrives and never flushed, so a character straddling the limit
 * is dropped rather than becoming a replacement one.
 */
async function take(
  bytes: AsyncIterable<Uint8Array>,
  limit: number,
): Promise<{ text: string; truncated: boolean }> {
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;

  for await (const chunk of bytes) {
    if (size + chunk.byteLength > limit) {
      text += decoder.decode(chunk.subarray(0, limit - size), { stream: true });
      return { text, truncated: true };
    }
    text += decoder.decode(chunk, { stream: true });
    size += chunk.byteLength;
  }

  return { text, truncated: false };
}

/** On the inert terms an asset's bytes are served: this is content from the daemon's own origin. */
export function routingOutputHandler(
  pool: Pool,
): Answer<typeof routingOutputRoute> {
  return async (context, { send }) => {
    const record = (context.req.param("record") ?? "") as RoutingRecordId;
    const opened = await pool.routing.openOutput(
      record,
      context.req.raw.signal,
    );

    if (opened.kind === "refused") {
      return send(
        statusIn(OUTPUT_STATUS, opened.refusal),
        errorBody(opened.refusal),
      );
    }

    const { blob, mediaType, bytes } = opened.value;

    // No `Content-Length`, on the asset read's own reasoning.
    return new Response(webStream(bytes), {
      status: 200,
      headers: {
        "content-type": mediaType,
        "content-disposition": contentDisposition(
          dispositionFor(mediaType),
          outputFilename(record, mediaType),
        ),
        // A delivered record never changes what it produced.
        etag: `"${blob}"`,
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  };
}

/** `204`: the reservation is gone and the item is back in the queue, so there is nothing to answer with. */
export function cancelDeliveryHandler(
  pool: Pool,
): Answer<typeof cancelDeliveryRoute> {
  return async (context, { send }) => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.cancelDelivery(record as RoutingRecordId);

    return result.kind === "refused"
      ? send(statusIn(CANCEL_STATUS, result.refusal), errorBody(result.refusal))
      : new Response(null, { status: 204 });
  };
}

export function withdrawHandler(
  pool: Pool,
): Answer<typeof withdrawDeliveryRoute> {
  return async (context, { send }) => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.withdraw(record as RoutingRecordId);

    return result.kind === "refused"
      ? send(
          statusIn(WITHDRAW_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

export function reinstateHandler(
  pool: Pool,
): Answer<typeof reinstateDeliveryRoute> {
  return async (context, { send }) => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.reinstate(record as RoutingRecordId);

    return result.kind === "refused"
      ? send(
          statusIn(REINSTATE_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : send(200, result.value);
  };
}

export function presenceHandler(
  pool: Pool,
): Answer<typeof deliveryPresenceRoute> {
  return async (context, { send }) => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.locate(
      record as RoutingRecordId,
      context.req.raw.signal,
    );

    return result.kind === "refused"
      ? send(statusIn(LOCATE_STATUS, result.refusal), errorBody(result.refusal))
      : send(200, result.value);
  };
}
