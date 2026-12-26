import type { Context } from "hono";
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

import {
  amendMarkStatus,
  cancelStatus,
  deliveryStatus,
  errorBody,
  locateStatus,
  outputStatus,
  reinstateStatus,
  withdrawStatus,
  routingStatus,
  templateResolveStatus,
  templateRoutingStatus,
} from "../errors/refusals";
import {
  markProcessedRequestSchema,
  routeRequestSchema,
} from "../schemas/routing";
import { contentDisposition } from "../assets/content-disposition";
import { MAX_PREVIEW_BYTES } from "../constants";
import { dispositionFor, essence } from "../assets/disposition";
import { readBody } from "../utils/body";
import { readPickKey } from "../utils/query";
import { json, refuse } from "../utils/responses";
import { webStream } from "../utils/stream";

/** An output has no filename of its own, and an unknown media type gets no extension rather than a guessed one. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  "text/markdown": ".md",
  "text/plain": ".txt",
  "application/json": ".json",
};

function outputFilename(record: RoutingRecordId, mediaType: string): string {
  return `${record}${EXTENSIONS[essence(mediaType)] ?? ""}`;
}

export function markProcessedHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const body = await readBody(context, markProcessedRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";
    const result = await pool.routing.markProcessed(
      id as ItemId,
      manualMark(body.value),
    );

    return result.kind === "refused"
      ? json(errorBody(result.refusal), routingStatus(result.refusal))
      : json(result.value, 200);
  };
}

export function amendMarkHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const body = await readBody(context, markProcessedRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const record = context.req.param("record") ?? "";
    const result = await pool.routing.amendMark(
      record as RoutingRecordId,
      manualMark(body.value),
    );

    return result.kind === "refused"
      ? json(errorBody(result.refusal), amendMarkStatus(result.refusal))
      : json(result.value, 200);
  };
}

export function markWordsHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);

    return json(await pool.routing.markWords(key.by), 200);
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

export function routingRecordsHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const id = context.req.param("id") ?? "";

    // Unlike the action log, this is the item's own state and goes when it
    // does, so an empty list for an unknown id would be a claim about an item.
    if ((await pool.items.get(id as ItemId)) === undefined) {
      return refuse({ kind: "no-such-item", item: id });
    }

    return json({ values: await pool.routing.recordsFor(id as ItemId) }, 200);
  };
}

/** A decision, held for its undo window: the `200` is a pending record and when it comes due. */
export function routeHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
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
        ? json(
            errorBody(applied.refusal),
            templateRoutingStatus(applied.refusal),
          )
        : json(applied.value, 200);
    }

    const result = await pool.routing.route(id as ItemId, {
      destination: body.value.destination as DestinationId,
      capability: body.value.capability as CapabilityName,
      arguments: body.value.arguments as JsonObject,
      ...(content === undefined ? {} : { content }),
    });

    return result.kind === "refused"
      ? json(errorBody(result.refusal), deliveryStatus(result.refusal))
      : json(result.value, 200);
  };
}

/** A `POST` that reserves nothing, appends nothing and writes nothing. */
export function previewHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const body = await readBody(context, routeRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = context.req.param("id") ?? "";

    const content = body.value.content as JsonObject | undefined;

    // A template is resolved first and previewed as what it resolved to:
    // previewing one costs nothing the composer does not already ask for.
    let resolved: DeliveryRequest;
    if ("template" in body.value) {
      const from = await pool.templates.resolve(
        id as ItemId,
        body.value.template as RoutingTemplateId,
        body.value.arguments,
      );
      if (from.kind === "refused") {
        return json(
          errorBody(from.refusal),
          templateResolveStatus(from.refusal),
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
      return json(errorBody(result.refusal), deliveryStatus(result.refusal));
    }

    const report = result.value;
    return json(
      report.kind === "previewed"
        ? await readable(report, context.req.raw.signal)
        : report,
      200,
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
export function routingOutputHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const record = (context.req.param("record") ?? "") as RoutingRecordId;
    const opened = await pool.routing.openOutput(
      record,
      context.req.raw.signal,
    );

    if (opened.kind === "refused") {
      return json(errorBody(opened.refusal), outputStatus(opened.refusal));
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
export function cancelDeliveryHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.cancelDelivery(record as RoutingRecordId);

    return result.kind === "refused"
      ? json(errorBody(result.refusal), cancelStatus(result.refusal))
      : new Response(null, { status: 204 });
  };
}

export function withdrawHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.withdraw(record as RoutingRecordId);

    return result.kind === "refused"
      ? json(errorBody(result.refusal), withdrawStatus(result.refusal))
      : json(result.value, 200);
  };
}

export function reinstateHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.reinstate(record as RoutingRecordId);

    return result.kind === "refused"
      ? json(errorBody(result.refusal), reinstateStatus(result.refusal))
      : json(result.value, 200);
  };
}

export function presenceHandler(pool: Pool) {
  return async (context: Context): Promise<Response> => {
    const record = context.req.param("record") ?? "";
    const result = await pool.routing.locate(
      record as RoutingRecordId,
      context.req.raw.signal,
    );

    return result.kind === "refused"
      ? json(errorBody(result.refusal), locateStatus(result.refusal))
      : json(result.value, 200);
  };
}
