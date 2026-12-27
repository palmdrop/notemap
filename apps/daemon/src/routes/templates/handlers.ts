import type {
  CapabilityName,
  DestinationId,
  ItemId,
  JsonObject,
  Pool,
  RoutingTemplate,
  RoutingTemplateId,
  TagName,
} from "@notemap/core";

import { errorBody, statusIn } from "../shared/statuses";
import { TEMPLATE_RESOLVE_STATUS, TEMPLATE_STATUS } from "./statuses";
import {
  createTemplateRequestSchema,
  toAsked,
  updateTemplateRequestSchema,
} from "./schemas";
import { readBody } from "../../utils/body";
import { readPickKey } from "../../utils/query";
import type {
  createTemplateRoute,
  deleteTemplateRoute,
  resolveTemplateRoute,
  templateReportRoute,
  templatesRoute,
  updateTemplateRoute,
} from "./routes";
import type { Answer } from "../shared/sending";

/** What a template is on the wire, which is what it is in the pool. */
function declared(template: RoutingTemplate) {
  return {
    id: template.id,
    name: template.name,
    destination: template.destination,
    capability: template.capability,
    arguments: template.arguments,
    ...(template.asked === undefined ? {} : { asked: template.asked }),
    folder: template.folder,
    ...(template.triggerTag === undefined
      ? {}
      : { triggerTag: template.triggerTag }),
    ...(template.establishedAt === undefined
      ? {}
      : { establishedAt: template.establishedAt }),
    fired: template.fired,
  };
}

/** A read of pool state: it answers at once, cannot fail, and asks nothing. */
export function templatesHandler(pool: Pool): Answer<typeof templatesRoute> {
  return async (context, { send, refuse }) => {
    const key = readPickKey(new URL(context.req.url));
    if (!key.ok) return refuse(key.refusal);
    return send(200, {
      values: (await pool.templates.list(key.by)).map(declared),
    });
  };
}

export function createTemplateHandler(
  pool: Pool,
): Answer<typeof createTemplateRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, createTemplateRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const { name, destination, capability, asked, folder, triggerTag } =
      body.value;
    const created = await pool.templates.create({
      name,
      destination: destination as DestinationId,
      capability: capability as CapabilityName,
      arguments: body.value.arguments as JsonObject,
      ...(asked === undefined ? {} : { asked: toAsked(asked) }),
      ...(folder === undefined ? {} : { folder }),
      ...(triggerTag === undefined
        ? {}
        : { triggerTag: triggerTag as TagName }),
    });

    return created.kind === "refused"
      ? send(
          statusIn(TEMPLATE_STATUS, created.refusal),
          errorBody(created.refusal),
        )
      : send(201, declared(created.value), {
          location: `/v1/templates/${created.value.id}`,
        });
  };
}

export function updateTemplateHandler(
  pool: Pool,
): Answer<typeof updateTemplateRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, updateTemplateRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const id = (context.req.param("id") ?? "") as RoutingTemplateId;
    const { name, destination, capability, asked, folder, triggerTag } =
      body.value;

    const edited = await pool.templates.edit(id, {
      ...(name === undefined ? {} : { name }),
      ...(destination === undefined
        ? {}
        : { destination: destination as DestinationId }),
      ...(capability === undefined
        ? {}
        : { capability: capability as CapabilityName }),
      ...(body.value.arguments === undefined
        ? {}
        : { arguments: body.value.arguments as JsonObject }),
      ...(asked === undefined ? {} : { asked: toAsked(asked) }),
      ...(folder === undefined ? {} : { folder }),
      // `null` is the one thing absence cannot say: take the tag off.
      ...(triggerTag === undefined
        ? {}
        : { triggerTag: triggerTag === null ? null : (triggerTag as TagName) }),
    });

    return edited.kind === "refused"
      ? send(
          statusIn(TEMPLATE_STATUS, edited.refusal),
          errorBody(edited.refusal),
        )
      : send(200, declared(edited.value));
  };
}

/** `204`: the row is gone, so there is nothing to answer with. */
export function deleteTemplateHandler(
  pool: Pool,
): Answer<typeof deleteTemplateRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as RoutingTemplateId;
    const result = await pool.templates.delete(id);

    return result.kind === "refused"
      ? send(
          statusIn(TEMPLATE_STATUS, result.refusal),
          errorBody(result.refusal),
        )
      : new Response(null, { status: 204 });
  };
}

/** The one call here that reaches the outside world, and so the one that can hang. */
export function templateReportHandler(
  pool: Pool,
): Answer<typeof templateReportRoute> {
  return async (context, { send }) => {
    const id = (context.req.param("id") ?? "") as RoutingTemplateId;
    const report = await pool.templates.report(id, context.req.raw.signal);

    return report === undefined
      ? send(404, errorBody({ kind: "unknown-template", template: id }))
      : send(200, report);
  };
}

/**
 * What a template would route this item as, reserving nothing. A different
 * question from a preview, which answers bytes.
 */
export function resolveTemplateHandler(
  pool: Pool,
): Answer<typeof resolveTemplateRoute> {
  return async (context, { send }) => {
    const item = (context.req.param("id") ?? "") as ItemId;
    const template = (context.req.query("template") ?? "") as RoutingTemplateId;

    const resolved = await pool.templates.resolve(item, template);
    return resolved.kind === "refused"
      ? send(
          statusIn(TEMPLATE_RESOLVE_STATUS, resolved.refusal),
          errorBody(resolved.refusal),
        )
      : send(200, resolved.value);
  };
}
