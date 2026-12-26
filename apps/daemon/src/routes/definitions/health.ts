import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { healthSchema } from "../../schemas/health";
import { OPEN } from "../shared/security";

export const healthRoute = createRoute({
  method: "get",
  path: "/v1/health",
  security: OPEN,
  summary:
    "Read that the daemon is up, which pool it is serving, and its version",
  description:
    "Liveness, the daemon's own version, and — to a caller the daemon knows — the pool identity. Open on purpose: the shell probes it to tell a closed door from a daemon that is down, and a `401` here would make the two look alike. `pool` is omitted where a password is set and nothing was presented, because which pool this is, is a fact about the pool; a daemon nobody has set a password on answers it to everyone, as it always did. The identity is opaque and stable for as long as that pool exists; a pool rebuilt from its mirror is a different pool and answers a different identity. This route has no refusals: a daemon that cannot answer is not answering.",
  responses: {
    200: {
      description:
        "The daemon is up, this is the pool it holds, and this is what it is.",
      content: { [JSON_MEDIA_TYPE]: { schema: healthSchema } },
    },
  },
});
