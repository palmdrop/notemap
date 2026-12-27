import { acknowledged, answered, type Api } from "#api/http";
import type { MintedToken, MintTokenRequest, Token } from "#api/types";

/**
 * The credentials handed to things that are not browsers. A session is required
 * to reach any of this: without that rule a leaked token would mint its own
 * replacement, and revoking the one you know about would leave the one you do
 * not.
 */
export interface TokensApi {
  /** Names, times and last use. No secret is ever listed. */
  list(): Promise<readonly Token[]>;
  /** The one answer carrying the token string, which is not stored anywhere. */
  mint(request: MintTokenRequest): Promise<MintedToken>;
  /** Takes effect on the next request. Revoking one already gone is not a failure. */
  revoke(id: string): Promise<void>;
}

export type TokensDeps = {
  readonly api: Api;
};

/**
 * Nothing here is cached and nothing is an outbox operation. A token is minted
 * rarely and read by one screen, and an offline mint would hand somebody a
 * credential the daemon has never heard of.
 */
export function createTokens({ api }: TokensDeps): TokensApi {
  return {
    async list(): Promise<readonly Token[]> {
      return (await answered(api.GET("/v1/tokens"))).values;
    },

    async mint(request: MintTokenRequest): Promise<MintedToken> {
      return answered(api.POST("/v1/tokens", { body: request }));
    },

    async revoke(id: string): Promise<void> {
      await acknowledged(
        api.DELETE("/v1/tokens/{id}", { params: { path: { id } } }),
      );
    },
  };
}
