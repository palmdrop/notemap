import type {
  DestinationId,
  PoolReads,
  Ranking,
  RoutingTemplateId,
  TagName,
} from "@notemap/core";

import type { RoutingTemplateRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import { decay, decayed } from "#sql/frecency";

import { COUNTS_AS_USE } from "../routing/sql";
import { toRoutingTemplate } from "./mapping";
import { TEMPLATE_READ } from "./sql";

type TemplateReads = Pick<
  PoolReads,
  | "routingTemplates"
  | "routingTemplate"
  | "routingTemplateByTriggerTag"
  | "routingTemplatesNaming"
>;

export function templateReads(db: Statements): TemplateReads {
  const oneWhere = (where: string, value: string) => {
    const row = db
      .query<RoutingTemplateRow, [string]>(
        `SELECT ${TEMPLATE_READ} FROM routing_templates WHERE ${where} = ?`,
      )
      .get(value);
    return row === undefined ? undefined : toRoutingTemplate(row);
  };

  return {
    routingTemplates: async (ranking: Ranking) =>
      (ranking.by === "name"
        ? db
            .query<RoutingTemplateRow, []>(
              `SELECT ${TEMPLATE_READ} FROM routing_templates
               ORDER BY notemap_fold(name), name, id`,
            )
            .all()
        : db
            .query<RoutingTemplateRow, [number, number]>(
              `SELECT ${TEMPLATE_READ} FROM routing_templates
               ORDER BY (SELECT COALESCE(SUM(${decayed("r.at")}), 0)
                           FROM routing_records r
                          WHERE r.template_id = routing_templates.id
                            AND ${COUNTS_AS_USE}) DESC,
                        notemap_fold(name), name, id`,
            )
            .all(...decay(ranking))
      ).map(toRoutingTemplate),

    routingTemplate: async (id: RoutingTemplateId) => oneWhere("id", id),

    routingTemplateByTriggerTag: async (tag: TagName) =>
      oneWhere("trigger_tag", tag),

    routingTemplatesNaming: async (destination: DestinationId) =>
      db
        .query<RoutingTemplateRow, [string]>(
          `SELECT ${TEMPLATE_READ} FROM routing_templates
           WHERE destination_id = ?
           ORDER BY created_at, id`,
        )
        .all(destination)
        .map(toRoutingTemplate),
  };
}
