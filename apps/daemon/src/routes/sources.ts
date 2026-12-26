import type { Pool } from "@notemap/core";

import type { sourcesInUseRoute } from "./definitions";
import type { Answer } from "./sending";

export function sourcesInUseHandler(
  pool: Pool,
): Answer<typeof sourcesInUseRoute> {
  return async (_, { send }) =>
    send(200, { values: await pool.sources.inUse() });
}
