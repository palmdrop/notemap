import type { RoutingTemplateId, RoutingTemplateRecord } from "@notemap/core";

import { readBack, type PoolWrites, type Writing } from "../writing";

import { routingTemplateParams } from "./mapping";
import { TEMPLATE_COLUMNS } from "./sql";

type TemplateWrites = Pick<
  PoolWrites,
  "insertRoutingTemplate" | "updateRoutingTemplate" | "deleteRoutingTemplate"
>;

type Params = ReturnType<typeof routingTemplateParams>;

export function templateWrites(writing: Writing): TemplateWrites {
  const { db } = writing;

  return {
    insertRoutingTemplate: async (record: RoutingTemplateRecord) => {
      db.query<never, Params>(
        `INSERT INTO routing_templates (${TEMPLATE_COLUMNS})
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(...routingTemplateParams(record, writing.modified()));
      return readBack(
        writing.reads.routingTemplate(record.id),
        `no routing template ${record.id} to read back`,
      );
    },

    updateRoutingTemplate: async (record: RoutingTemplateRecord) => {
      const [id, ...rest] = routingTemplateParams(record, writing.modified());
      db.query<never, [...typeof rest, string]>(
        `UPDATE routing_templates
         SET name = ?, destination_id = ?, capability = ?, arguments = ?, folder = ?,
             trigger_tag = ?, established_at = ?, created_at = ?, modified_at = ?,
             asked = ?
         WHERE id = ?`,
      ).run(...rest, id);
      return readBack(
        writing.reads.routingTemplate(record.id),
        `no routing template ${record.id} to read back`,
      );
    },

    /** No foreign key stands in the way: a record keeps what it routed as. */
    deleteRoutingTemplate: async (id: RoutingTemplateId) => {
      db.query<never, [string]>(
        `DELETE FROM routing_templates WHERE id = ?`,
      ).run(id);
    },
  };
}
