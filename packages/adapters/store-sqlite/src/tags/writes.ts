import type { ItemId, Tag, TagName } from "@notemap/core";

import type { PoolWrites, Statements, Writing } from "#sql/context";
import { agentColumns, toMillis } from "#sql/values";

import { readBack, touch } from "../items/upkeep";

export function insertTag(db: Statements, item: string, tag: Tag): void {
  db.query(
    `INSERT INTO item_tags (item_id, name, by_kind, by_ref, added_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(item, tag.name, ...agentColumns(tag.by), toMillis(tag.addedAt));
}

export function tagWrites(
  writing: Writing,
): Pick<PoolWrites, "addTag" | "removeTag"> {
  return {
    addTag: async (item: ItemId, added: Tag) => {
      insertTag(writing.db, item, added);
      touch(writing, item);
      return readBack(writing, item, "add a tag to");
    },

    removeTag: async (item: ItemId, name: TagName) => {
      writing.db
        .query<never, [string, string]>(
          `DELETE FROM item_tags WHERE item_id = ? AND name = ?`,
        )
        .run(item, name);
      touch(writing, item);
      return readBack(writing, item, "remove a tag from");
    },
  };
}
