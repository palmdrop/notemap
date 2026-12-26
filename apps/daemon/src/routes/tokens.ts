import type { Timestamp } from "@notemap/core";

import type { Auth, TokenId } from "../auth/types";
import { mintTokenRequestSchema } from "../schemas/token";
import { toTimestamp } from "./shared/schemas/timestamp";
import { readBody } from "../utils/body";
import type {
  mintTokenRoute,
  revokeTokenRoute,
  tokensRoute,
} from "./shared/routes";
import type { Answer } from "./shared/sending";

export function tokensHandler(auth: Auth): Answer<typeof tokensRoute> {
  return async (_, { send }) => send(200, { values: await auth.listTokens() });
}

export function mintTokenHandler(auth: Auth): Answer<typeof mintTokenRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, mintTokenRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const expiresAt: Timestamp | undefined =
      body.value.expiresAt === undefined
        ? undefined
        : toTimestamp(body.value.expiresAt);

    const minted = await auth.mintToken(body.value.name, expiresAt);

    return send(201, minted);
  };
}

export function revokeTokenHandler(
  auth: Auth,
): Answer<typeof revokeTokenRoute> {
  return async (context) => {
    await auth.revokeToken((context.req.param("id") ?? "") as TokenId);

    return new Response(null, { status: 204 });
  };
}
