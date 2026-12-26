import { route } from "../routing/route";
import { ok, refused } from "#utils/result";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { DeliveryRefusal } from "#types/api/refusal";
import type { ItemId, RoutingTemplateId } from "#types/domain/ids";
import type { Item } from "#types/domain/item";
import type { DeliveryRequest, RoutedRecord } from "#types/domain/routing";
import type {
  RoutingTemplate,
  SuppliedArguments,
} from "#types/domain/template";
import type { JsonObject } from "#types/json";
import type { Result } from "#types/result";
import { FOLDER_ARGUMENT } from "../destinations/vocabulary";
import { expandPatterns } from "./patterns";
import type { TemplateRouting } from ".";

/** What a template would route as, without reserving anything. */
export type ResolvedTemplate = DeliveryRequest;

/**
 * What a template is refused for when it is applied with arguments of its own.
 * Whether the values fit the capability is the schema's to say, as it is for any
 * route.
 */
export type SuppliedArgumentsRefusal =
  /** A value for a field the template fixes, which applying it cannot change. */
  | { readonly kind: "argument-not-asked"; readonly field: string }
  /** An asked field with no value given and no default to fall back on. */
  | { readonly kind: "argument-missing"; readonly field: string };

/** What resolving a template refuses: never a value missing, since it answers as far as it was given. */
export type TemplateResolveRefusal =
  | { readonly kind: "no-such-item"; readonly item: ItemId }
  | { readonly kind: "unknown-template"; readonly template: RoutingTemplateId }
  | Extract<SuppliedArgumentsRefusal, { readonly kind: "argument-not-asked" }>;

export type TemplateAsIsRefusal = Exclude<
  TemplateResolveRefusal,
  { readonly kind: "argument-not-asked" }
>;

/**
 * Routing from a template is routing, plus what only a template can be refused
 * for. Nothing about the patterns is here: what saved expands.
 */
export type TemplateRoutingRefusal =
  | DeliveryRefusal
  | SuppliedArgumentsRefusal
  | { readonly kind: "unknown-template"; readonly template: RoutingTemplateId };

/**
 * The expansion, and nothing else. What the composer draws before the commit
 * and what `route/resolve` answers: one expander, drawn rather than
 * reimplemented on the other side of the wire.
 */
export async function resolve(
  config: PoolConfig,
  ports: PoolPorts,
  item: ItemId,
  id: RoutingTemplateId,
): Promise<Result<ResolvedTemplate, TemplateAsIsRefusal>> {
  const found = await lookUp(ports, item, id);
  if (found.kind === "refused") return found;

  return ok(requestFor(config, found.value.item, found.value.template));
}

/**
 * Asked arguments are taken as far as they are supplied, and a missing one is
 * not refused: the question is what the decision says so far, not whether it
 * is complete.
 */
export async function resolveWith(
  config: PoolConfig,
  ports: PoolPorts,
  item: ItemId,
  id: RoutingTemplateId,
  supplied: SuppliedArguments,
): Promise<Result<ResolvedTemplate, TemplateResolveRefusal>> {
  const found = await lookUp(ports, item, id);
  if (found.kind === "refused") return found;
  const { template } = found.value;

  const fixed = notAsked(template, supplied);
  if (fixed !== undefined) return refused(fixed);

  const request = requestFor(config, found.value.item, template);
  return ok({
    ...request,
    arguments: merged(template, request.arguments, supplied),
  });
}

async function lookUp(
  ports: PoolPorts,
  item: ItemId,
  id: RoutingTemplateId,
): Promise<
  Result<
    { readonly item: Item; readonly template: RoutingTemplate },
    TemplateAsIsRefusal
  >
> {
  const [held, template] = await Promise.all([
    ports.store.item(item),
    ports.store.routingTemplate(id),
  ]);
  if (held === undefined) return refused({ kind: "no-such-item", item });
  if (template === undefined) {
    return refused({ kind: "unknown-template", template: id });
  }

  return ok({ item: held, template });
}

/**
 * Applying a template is the decision, so this lands in the same `route` path a
 * hand-made one takes. The patterns are expanded here, at the moment the
 * decision is made, and the record stores what they came out as: everything
 * that reads records keeps working with no knowledge that a template exists.
 */
export async function routeFrom(
  config: PoolConfig,
  ports: PoolPorts,
  item: ItemId,
  id: RoutingTemplateId,
  options: TemplateRouting = {},
): Promise<Result<RoutedRecord, TemplateRoutingRefusal>> {
  const [held, template] = await Promise.all([
    ports.store.item(item),
    ports.store.routingTemplate(id),
  ]);
  if (held === undefined) {
    return refused<RoutedRecord, TemplateRoutingRefusal>({
      kind: "no-such-item",
      item,
    });
  }
  if (template === undefined) {
    return refused<RoutedRecord, TemplateRoutingRefusal>({
      kind: "unknown-template",
      template: id,
    });
  }

  const request = withSupplied(
    template,
    requestFor(config, held, template),
    options.arguments,
  );
  if (request.kind === "refused") {
    return refused<RoutedRecord, TemplateRoutingRefusal>(request.refusal);
  }
  // Not the template's — a template says where an item goes and never what it
  // says — so it rides beside the expansion rather than being part of it.
  const { content } = options;

  return route(
    config,
    ports,
    item,
    content === undefined ? request.value : { ...request.value, content },
    options.signal,
    { template: template.id, firedByTag: options.firedByTag ?? false },
  );
}

/** The expansion a decision from this template makes, however it was reached. */
export function requestFor(
  config: PoolConfig,
  item: Item,
  template: RoutingTemplate,
): DeliveryRequest {
  return {
    destination: template.destination,
    capability: template.capability,
    arguments: withFolder(
      template,
      expandPatterns(template.arguments, {
        capturedAt: item.createdAt,
        ...(item.utcOffset === undefined ? {} : { utcOffset: item.utcOffset }),
        zone: config.zone,
        item: item.id,
        source: item.source,
      }),
    ),
  };
}

/**
 * The expansion with the asked arguments filled in, refused where a value names
 * a field the template fixes or an asked field is left with no value and no
 * default. What the values say is left to the capability's schema, which checks
 * the whole set as it checks a hand-made route's.
 */
export function withSupplied(
  template: RoutingTemplate,
  request: DeliveryRequest,
  supplied: SuppliedArguments = {},
): Result<DeliveryRequest, SuppliedArgumentsRefusal> {
  const asked = template.asked ?? {};

  const fixed = notAsked(template, supplied);
  if (fixed !== undefined) {
    return refused<DeliveryRequest, SuppliedArgumentsRefusal>(fixed);
  }

  const args = merged(template, request.arguments, supplied);
  const missing = Object.keys(asked).find((field) => blank(args[field]));
  if (missing !== undefined) {
    return refused<DeliveryRequest, SuppliedArgumentsRefusal>({
      kind: "argument-missing",
      field: missing,
    });
  }

  return ok<DeliveryRequest, SuppliedArgumentsRefusal>({
    ...request,
    arguments: args,
  });
}

/** A value for a field the template fixes, which no application of it may change. */
function notAsked(
  template: RoutingTemplate,
  supplied: SuppliedArguments = {},
): { readonly kind: "argument-not-asked"; readonly field: string } | undefined {
  const asked = template.asked ?? {};
  const field = Object.keys(supplied).find(
    (name) => !Object.hasOwn(asked, name),
  );
  return field === undefined
    ? undefined
    : { kind: "argument-not-asked", field };
}

/** A blank default is none, as a blank supplied value is no value. */
function blank(value: unknown): boolean {
  return (
    value === undefined || (typeof value === "string" && value.trim() === "")
  );
}

/**
 * Supplied values over the expanded ones, for asked fields only. Never expanded
 * themselves: a value a person gives is the argument, not a pattern. A blank one
 * is no value, so it falls back to the default rather than replacing it.
 */
function merged(
  template: RoutingTemplate,
  args: JsonObject,
  supplied: SuppliedArguments,
): JsonObject {
  const asked = template.asked ?? {};
  const given = Object.entries(supplied).filter(
    ([field, value]) => Object.hasOwn(asked, field) && !blank(value),
  );
  return given.length === 0 ? args : { ...args, ...Object.fromEntries(given) };
}

/**
 * `establish` never leaves the template: unestablished it asks for the folder to
 * be made, established it asks for the folder to be there. So the arguments on
 * a record are always the two-valued thing, and the record is honest about what
 * it asked for.
 *
 * `create` is written as absence rather than as a value, because it is what
 * every capability already does with a folder that is not there — and one that
 * declares no such field would refuse an argument set carrying it.
 */
function withFolder(template: RoutingTemplate, args: JsonObject): JsonObject {
  const folder =
    template.folder === "establish"
      ? template.establishedAt === undefined
        ? "create"
        : "require"
      : template.folder;

  return folder === "create" ? args : { ...args, [FOLDER_ARGUMENT]: folder };
}
