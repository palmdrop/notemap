import type {
  Action,
  ActionQuery,
  OrderedPage,
  PoolReads,
} from "@notemap/core";
import { placeholders, type Bindable } from "@notemap/sqlite";

import type { ActionRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import type { PoolWrites, Writing } from "../writing";
import { direction, keysetClause, pagedByKey } from "#sql/paging";
import { agentColumns, toMillis } from "#sql/values";

import { toAction } from "./mapping";

const ACTION_COLUMNS = `id, kind, subject, batch, by_kind, by_ref, at, detail`;

export function logReads(db: Statements): Pick<PoolReads, "actions"> {
  return {
    actions: async (query: ActionQuery, page: OrderedPage) => {
      const way = direction(page.order);

      return pagedByKey(
        page,
        (after, limit) => {
          const clauses: string[] = [];
          const params: Bindable[] = [];

          if (query.item !== undefined) {
            clauses.push("subject = ?");
            params.push(query.item);
          }
          if (query.batch !== undefined) {
            clauses.push("batch = ?");
            params.push(query.batch);
          }
          if (query.kinds !== undefined && query.kinds.length > 0) {
            clauses.push(`kind IN (${placeholders(query.kinds.length)})`);
            params.push(...query.kinds);
          }
          if (after !== undefined) {
            const keyset = keysetClause("at", after, way.comparison);
            clauses.push(keyset.sql);
            params.push(...keyset.params);
          }

          const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
          params.push(limit);

          return db
            .query<ActionRow, Bindable[]>(
              `SELECT ${ACTION_COLUMNS} FROM actions
               ${where} ORDER BY at ${way.sql}, id ${way.sql} LIMIT ?`,
            )
            .all(...params);
        },
        (rows) => rows.map(toAction),
      );
    },
  };
}

export function logWrites(writing: Writing): Pick<PoolWrites, "appendAction"> {
  return {
    appendAction: async (action: Action) => {
      writing.db
        .query(
          `INSERT INTO actions (${ACTION_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          action.id,
          action.kind,
          action.subject ?? null,
          action.batch ?? null,
          ...agentColumns(action.by),
          toMillis(action.at),
          JSON.stringify(action.detail),
        );
    },
  };
}
