import { answered, type Api } from "#api/http";
import type {
  Account,
  AccountKind,
  PutAccountRequest,
  RemovedAccount,
} from "#api/types";

/**
 * The accounts the daemon reaches other systems with. A session is required,
 * as for tokens: whoever writes one can aim the daemon at any address with a
 * password attached. No answer carries a secret.
 */
export interface AccountsApi {
  /** Each kind that holds an account, with the schema its form is built from. */
  kinds(): Promise<readonly AccountKind[]>;
  /** Config and stored alike, a shadowed config one among them. */
  list(): Promise<readonly Account[]>;
  /** Creates or replaces a stored account. No secret keeps the one already held. */
  put(kind: string, name: string, request: PutAccountRequest): Promise<Account>;
  /** Forgets a stored account, answering the config one now used in its place. */
  remove(kind: string, name: string): Promise<RemovedAccount>;
}

export type AccountsDeps = {
  readonly api: Api;
};

/**
 * Nothing here is cached and nothing is an outbox operation, for the reason
 * tokens are not: an account written offline would be a secret sitting in a
 * browser's storage until it drained.
 */
export function createAccounts({ api }: AccountsDeps): AccountsApi {
  const address = (kind: string, name: string) => ({
    params: { path: { kind, name } },
  });

  return {
    async kinds(): Promise<readonly AccountKind[]> {
      return (await answered(api.GET("/v1/account-kinds"))).values;
    },

    async list(): Promise<readonly Account[]> {
      return (await answered(api.GET("/v1/accounts"))).values;
    },

    async put(
      kind: string,
      name: string,
      request: PutAccountRequest,
    ): Promise<Account> {
      return answered(
        api.PUT("/v1/accounts/{kind}/{name}", {
          ...address(kind, name),
          body: request,
        }),
      );
    },

    async remove(kind: string, name: string): Promise<RemovedAccount> {
      return answered(
        api.DELETE("/v1/accounts/{kind}/{name}", address(kind, name)),
      );
    },
  };
}
