import type { PoolReads, Ranking, TagName, TagUse } from "@notemap/core";

import type { TagUseRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import { decay, decayed } from "#sql/frecency";

import { QUEUED } from "../items/clauses";

// The planner would seek the primary key instead, and read every tagged item's
// whole row for what the index holds.
const TAG_USE = `
  SELECT tag.name AS name, COUNT(*) AS items,
         SUM(CASE WHEN ${QUEUED} THEN 1 ELSE 0 END) AS unprocessed
  FROM item_tags AS tag
  JOIN items AS item INDEXED BY items_tag_use ON item.id = tag.item_id
  GROUP BY tag.name
`;

/**
 * A revision carries its tags over stamped as they were, so a tag the item it
 * revises holds from the same moment is that application again.
 */
export const TAGS_BY_FRECENCY = `
  ${TAG_USE}
  ORDER BY SUM(CASE WHEN EXISTS (
             SELECT 1 FROM item_tags AS carried
              WHERE carried.item_id = item.revision_of
                AND carried.name = tag.name
                AND carried.added_at = tag.added_at)
           THEN 0 ELSE ${decayed("tag.added_at")} END) DESC,
           notemap_fold(tag.name) ASC, tag.name ASC
`;

export const TAGS_BY_NAME = `
  ${TAG_USE}
  ORDER BY notemap_fold(tag.name) ASC, tag.name ASC
`;

export function tagReads(db: Statements): Pick<PoolReads, "tagsInUse"> {
  return {
    tagsInUse: async (ranking: Ranking): Promise<readonly TagUse[]> =>
      (ranking.by === "name"
        ? db.query<TagUseRow, []>(TAGS_BY_NAME).all()
        : db
            .query<TagUseRow, [number, number]>(TAGS_BY_FRECENCY)
            .all(...decay(ranking))
      ).map((row) => ({
        name: row.name as TagName,
        items: row.items,
        unprocessed: row.unprocessed,
      })),
  };
}
