import type {
  Destination,
  DestinationId,
  DestinationRecord,
} from "@notemap/core";

import type { PoolWrites, Writing } from "#sql/context";

import { destinationParams } from "./mapping";
import { DESTINATION_COLUMNS } from "./sql";

type DestinationWrites = Pick<
  PoolWrites,
  "insertDestination" | "updateDestination" | "deleteDestination"
>;

type Params = ReturnType<typeof destinationParams>;

export function destinationWrites(writing: Writing): DestinationWrites {
  const { db } = writing;

  async function readBack(id: DestinationId): Promise<Destination> {
    const stored = await writing.reads.destination(id);
    if (stored === undefined) {
      throw new Error(`no destination ${id} to read back`);
    }
    return stored;
  }

  return {
    insertDestination: async (record: DestinationRecord) => {
      db.query<never, Params>(
        `INSERT INTO destinations (${DESTINATION_COLUMNS})
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(...destinationParams(record, writing.modified()));
      return readBack(record.id);
    },

    updateDestination: async (record: DestinationRecord) => {
      const [id, ...rest] = destinationParams(record, writing.modified());
      db.query<never, [...typeof rest, string]>(
        `UPDATE destinations
         SET name = ?, kind = ?, settings = ?, retired_at = ?, created_at = ?,
             modified_at = ?
         WHERE id = ?`,
      ).run(...rest, id);
      return readBack(record.id);
    },

    /** The foreign key refuses one a record names, which is the rule itself. */
    deleteDestination: async (id: DestinationId) => {
      db.query<never, [string]>(`DELETE FROM destinations WHERE id = ?`).run(
        id,
      );
    },
  };
}
