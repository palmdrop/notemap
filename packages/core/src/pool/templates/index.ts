import { resolve, resolveWith, routeFrom } from "./apply";
import { create, edit, list, read, remove } from "./lifecycle";
import { report } from "./report";
import type {
  ResolvedTemplate,
  TemplateAsIsRefusal,
  TemplateResolveRefusal,
  TemplateRoutingRefusal,
} from "./apply";
import type {
  RoutingTemplateRefusal,
  TemplateCreationRefusal,
  TemplateDeletionRefusal,
} from "./lifecycle";
import type { RoutingTemplateReport } from "./report";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { ItemId, RoutingTemplateId } from "#types/domain/ids";
import type { RoutedRecord } from "#types/domain/routing";
import type {
  RoutingTemplate,
  RoutingTemplateChanges,
  RoutingTemplateDraft,
  SuppliedArguments,
} from "#types/domain/template";
import type { JsonObject } from "#types/json";
import type { PickKey, Result } from "#types/result";

export type {
  SuppliedArgumentsRefusal,
  TemplateAsIsRefusal,
  TemplateResolveRefusal,
  TemplateRoutingRefusal,
} from "./apply";
export type {
  RoutingTemplateRefusal,
  TemplateCreationRefusal,
  TemplateDeletionRefusal,
} from "./lifecycle";

export interface TemplatesApi {
  /** Instant and asking nothing: what the pool holds, by frecency unless asked by name. */
  list(by?: PickKey): Promise<readonly RoutingTemplate[]>;
  get(id: RoutingTemplateId): Promise<RoutingTemplate | undefined>;

  create(
    draft: RoutingTemplateDraft,
  ): Promise<Result<RoutingTemplate, TemplateCreationRefusal>>;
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
  delete(id: RoutingTemplateId): Promise<Result<void, TemplateDeletionRefusal>>;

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
  ): Promise<Result<ResolvedTemplate, TemplateAsIsRefusal>>;
  /** As `resolve`, with the asked arguments filled in as far as they are supplied. */
  resolveWith(
    item: ItemId,
    id: RoutingTemplateId,
    supplied: SuppliedArguments,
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

export function templatesApi(
  config: PoolConfig,
  ports: PoolPorts,
): TemplatesApi {
  return {
    list: (by) => list(ports, by),
    get: (id) => read(ports, id),
    create: (draft) => create(ports, draft),
    edit: (id, changes) => edit(ports, id, changes),
    delete: (id) => remove(ports, id),
    report: (id, signal) => report(ports, id, signal),
    resolve: (item, id) => resolve(config, ports, item, id),
    resolveWith: (item, id, supplied) =>
      resolveWith(config, ports, item, id, supplied),
    route: (item, id, options) => routeFrom(config, ports, item, id, options),
  };
}
