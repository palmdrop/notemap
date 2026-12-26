import type { Pool } from "@notemap/core";

import type { Auth } from "../auth/types";
import type { healthRoute } from "./shared/routes";
import type { Answer } from "./shared/sending";
import { VERSION } from "../version";

/**
 * Open, because the shell probes it to tell a closed door from a dead daemon
 * and a `401` here would make the two look alike. Which pool this is, is a fact
 * about the pool, so it waits behind the door — but only where there is one: a
 * daemon nobody has set a password on answers everything, as it always did.
 */
export function healthHandler(
  pool: Pool,
  auth: Auth,
): Answer<typeof healthRoute> {
  return async (context, { send }) => {
    const known =
      context.get("identity") !== undefined ||
      !(await auth.requiresCredentials());

    return send(
      200,
      known
        ? { pool: await pool.identity(), version: VERSION }
        : { version: VERSION },
    );
  };
}
