import type {
  RoutingTemplate,
  RoutingTemplateId,
  RoutingTemplateRecord,
} from "@notemap/core";

import type { PoolWrites, Writing } from "#sql/context";

import { routingTemplateParams } from "./mapping";
import { TEMPLATE_COLUMNS } from "./sql";

type TemplateWrites = Pick<
  PoolWrites,
  "insertRoutingTemplate" | "updateRoutingTemplate" | "deleteRoutingTemplate"
>;

type Params = ReturnType<typeof routingTemplateParams>;

export function templateWrites(writing: Writing): TemplateWrites {
  const { db } = writing;

  async function readBack(id: RoutingTemplateId): Promise<RoutingTemplate> {
    const stored = await writing.reads.routingTemplate(id);
    if (stored === undefined) {
      throw new Error(`no routing template ${id} to read back`);
    }
    return stored;
  }

  return {
    insertRoutingTemplate: async (record: RoutingTemplateRecord) => {
      db.query<never, Params>(
        `INSERT INTO routing_templates (${TEMPLATE_COLUMNS})
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(...routingTemplateParams(record, writing.modified()));
      return readBack(record.id);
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
      return readBack(record.id);
    },

    /** No foreign key stands in the way: a record keeps what it routed as. */
    deleteRoutingTemplate: async (id: RoutingTemplateId) => {
      db.query<never, [string]>(
        `DELETE FROM routing_templates WHERE id = ?`,
      ).run(id);
    },
  };
}
