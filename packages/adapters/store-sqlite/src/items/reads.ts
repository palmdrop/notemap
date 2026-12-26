import type {
  Counts,
  FeedFilter,
  FeedPage,
  Item,
  ItemId,
  OrderedPage,
  PoolReads,
  Slice,
  SourceId,
  SourceUse,
  SurfaceFilter,
  Timestamp,
} from "@notemap/core";
import { placeholders, type Bindable } from "@notemap/sqlite";

import type { ItemRow, SourceUseRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import { direction, keysetClause, pagedByKey } from "#sql/paging";
import { toMillis, toTimestamp } from "#sql/values";

import {
  ARCHIVED,
  CAPTURE_KEY,
  ITEM_COLUMNS,
  keyColumn,
  QUEUED,
} from "./clauses";
import { filtered } from "./filter";
import { hydrate } from "./hydrate";

type ItemReads = Pick<
  PoolReads,
  | "item"
  | "items"
  | "itemBySourceIdentity"
  | "continuationOf"
  | "feed"
  | "queue"
  | "archived"
  | "counts"
  | "sourcesInUse"
  | "artifacts"
>;

export function itemReads(db: Statements): ItemReads {
  const one = (row: ItemRow | undefined): Item | undefined =>
    row === undefined ? undefined : hydrate(db, [row])[0];

  function surface(
    page: OrderedPage,
    filter: FeedFilter | undefined,
    where?: string,
    key = CAPTURE_KEY,
  ): Slice<Item> {
    const way = direction(page.order);
    const within = filtered(filter);

    return pagedByKey(
      page,
      (after, limit) => {
        const keyset =
          after === undefined
            ? undefined
            : keysetClause(key, after, way.comparison);
        const clauses = [
          ...(where === undefined ? [] : [where]),
          ...within.sql,
          ...(keyset === undefined ? [] : [keyset.sql]),
        ];
        const params: Bindable[] = [
          ...within.params,
          ...(keyset?.params ?? []),
          limit,
        ];

        return db
          .query<ItemRow & { at: number }, Bindable[]>(
            `SELECT ${ITEM_COLUMNS}, ${key} AS at FROM items AS item
             ${clauses.length === 0 ? "" : `WHERE ${clauses.join(" AND ")}`}
             ORDER BY ${key} ${way.sql}, id ${way.sql} LIMIT ?`,
          )
          .all(...params);
      },
      (rows) => hydrate(db, rows),
    );
  }

  return {
    item: async (id: ItemId) =>
      one(
        db
          .query<ItemRow, [string]>(
            `SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`,
          )
          .get(id),
      ),

    items: async (ids: readonly ItemId[]) => {
      const asked = [...new Set(ids)];
      if (asked.length === 0) return [];

      const rows = db
        .query<ItemRow, Bindable[]>(
          `SELECT ${ITEM_COLUMNS} FROM items
           WHERE id IN (${placeholders(asked.length)})`,
        )
        .all(...asked);
      const byId = new Map(hydrate(db, rows).map((item) => [item.id, item]));

      return asked.flatMap((id) => {
        const item = byId.get(id);
        return item === undefined ? [] : [item];
      });
    },

    itemBySourceIdentity: async (sourceId: SourceId, sourceItemId: string) =>
      one(
        db
          .query<ItemRow, [string, string]>(
            `SELECT ${ITEM_COLUMNS} FROM items
             WHERE source_id = ? AND source_item_id = ?`,
          )
          .get(sourceId, sourceItemId),
      ),

    continuationOf: async (id: ItemId) =>
      one(
        db
          .query<ItemRow, [string]>(
            `SELECT ${ITEM_COLUMNS} FROM items WHERE continues = ?`,
          )
          .get(id),
      ),

    feed: async (page: FeedPage, filter?: FeedFilter) =>
      surface(page, filter, undefined, keyColumn(page.by ?? "capture")),

    queue: async (page: OrderedPage, filter?: SurfaceFilter) =>
      surface(page, filter, QUEUED),

    archived: async (page: OrderedPage, filter?: SurfaceFilter) =>
      surface(page, filter, ARCHIVED),

    counts: async (since?: Timestamp): Promise<Counts> => {
      const queue = db
        .query<{ count: number }, []>(
          `SELECT COUNT(*) AS count FROM items AS item WHERE ${QUEUED}`,
        )
        .get();
      if (since === undefined) return { queue: queue?.count ?? 0 };

      const captured = db
        .query<{ count: number }, [number]>(
          `SELECT COUNT(*) AS count FROM items
           WHERE created_at >= ? AND revision_of IS NULL`,
        )
        .get(toMillis(since));
      return { queue: queue?.count ?? 0, captured: captured?.count ?? 0 };
    },

    // No table yet, so empty is what an item genuinely has.
    artifacts: async () => [],

    /**
     * By capture time rather than by arrival: a relay posting a backlog would
     * otherwise put itself at the top for as long as the backlog reaches back.
     */
    sourcesInUse: async (): Promise<readonly SourceUse[]> =>
      db
        .query<SourceUseRow, []>(
          `SELECT source_id, COUNT(*) AS items, MAX(created_at) AS last_captured_at,
                  SUM(CASE WHEN ${QUEUED} THEN 1 ELSE 0 END) AS unprocessed
           FROM items AS item
           GROUP BY source_id
           ORDER BY last_captured_at DESC, source_id ASC`,
        )
        .all()
        .map((row) => ({
          id: row.source_id as SourceId,
          items: row.items,
          unprocessed: row.unprocessed,
          lastCapturedAt: toTimestamp(row.last_captured_at),
        })),
  };
}
