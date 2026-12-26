import type { DestinationId, PoolReads, Ranking } from "@notemap/core";

import type { DestinationRow } from "#schema/rows";
import type { Statements } from "#sql/statements";
import { decay, decayed } from "#sql/frecency";

import { COUNTS_AS_USE } from "../routing/sql";
import { toDestination } from "./mapping";
import { DESTINATION_COLUMNS } from "./sql";

type DestinationReads = Pick<
  PoolReads,
  "destinations" | "destination" | "destinationEverNamed"
>;

export function destinationReads(db: Statements): DestinationReads {
  return {
    destinations: async (ranking: Ranking) =>
      (ranking.by === "name"
        ? db
            .query<DestinationRow, []>(
              `SELECT ${DESTINATION_COLUMNS} FROM destinations
               ORDER BY notemap_fold(name), name, id`,
            )
            .all()
        : db
            .query<DestinationRow, [number, number]>(
              `SELECT ${DESTINATION_COLUMNS} FROM destinations
               ORDER BY (SELECT COALESCE(SUM(${decayed("r.at")}), 0)
                           FROM routing_records r
                          WHERE (r.destination = destinations.id
                                 OR r.place_destination = destinations.id)
                            AND ${COUNTS_AS_USE}) DESC,
                        notemap_fold(name), name, id`,
            )
            .all(...decay(ranking))
      ).map(toDestination),

    destination: async (id: DestinationId) => {
      const row = db
        .query<DestinationRow, [string]>(
          `SELECT ${DESTINATION_COLUMNS} FROM destinations WHERE id = ?`,
        )
        .get(id);
      return row === undefined ? undefined : toDestination(row);
    },

    /** A reservation counts as much as a delivered record, and a Manual mark naming it as much as either. */
    destinationEverNamed: async (id: DestinationId) =>
      db
        .query<{ one: number }, [string, string]>(
          `SELECT 1 AS one FROM routing_records WHERE destination = ?
           UNION ALL
           SELECT 1 AS one FROM routing_records WHERE place_destination = ?
           LIMIT 1`,
        )
        .get(id, id) !== undefined,
  };
}
