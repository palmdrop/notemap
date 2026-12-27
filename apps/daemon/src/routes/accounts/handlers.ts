import type { Pool } from "@notemap/core";

import type { Accounts, KnownAccount } from "../../accounts";
import { errorBody, statusIn } from "../shared/statuses";
import { ACCOUNT_STATUS } from "./statuses";
import { putAccountRequestSchema } from "./schemas";
import { readBody } from "../../utils/body";
import type {
  accountKindsRoute,
  accountsRoute,
  putAccountRoute,
  removeAccountRoute,
} from "./routes";
import type { Answer } from "../shared/sending";

export function accountKindsHandler(
  accounts: Accounts,
): Answer<typeof accountKindsRoute> {
  return (_, { send }) => send(200, { values: accounts.kinds() });
}

export function accountsHandler(
  accounts: Accounts,
): Answer<typeof accountsRoute> {
  return async (_, { send }) => {
    const listed = [
      ...accounts.list().map((each) => ({ each, shadowed: false })),
      ...accounts.shadowed().map((each) => ({ each, shadowed: true })),
    ];

    return send(200, {
      values: await Promise.all(
        listed.map(({ each, shadowed }) => view(accounts, each, shadowed)),
      ),
    });
  };
}

export function putAccountHandler(
  accounts: Accounts,
): Answer<typeof putAccountRoute> {
  return async (context, { send, refuse }) => {
    const body = await readBody(context, putAccountRequestSchema);
    if (!body.ok) return refuse(body.refusal);

    const put = await accounts.put({
      kind: context.req.param("kind") ?? "",
      name: context.req.param("name") ?? "",
      fields: body.value.fields as KnownAccount["fields"],
      ...(body.value.secret === undefined ? {} : { secret: body.value.secret }),
    });
    if (!put.ok) {
      return send(
        statusIn(ACCOUNT_STATUS, put.refusal),
        errorBody(put.refusal),
      );
    }

    return send(200, await view(accounts, put.value, false));
  };
}

/**
 * A destination naming the account would be left with nothing to resolve, so
 * removal waits for it to be retired — unless a config account of the same
 * kind and name takes over, in which case nothing is stranded.
 */
export function removeAccountHandler(
  accounts: Accounts,
  pool: Pool,
): Answer<typeof removeAccountRoute> {
  return async (context, { send }) => {
    const kind = context.req.param("kind") ?? "";
    const name = context.req.param("name") ?? "";

    const revealing = accounts
      .shadowed()
      .some((each) => each.kind === kind && each.name === name);

    if (!revealing) {
      const naming = (await pool.destinations.list()).filter(
        (each) =>
          each.kind === kind &&
          each.settings["account"] === name &&
          each.retiredAt === undefined,
      ).length;

      const stored = accounts
        .list()
        .some(
          (each) =>
            each.from === "stored" && each.kind === kind && each.name === name,
        );

      if (stored && naming > 0) {
        const refusal = {
          kind: "account-in-use",
          destinations: naming,
        } as const;
        return send(statusIn(ACCOUNT_STATUS, refusal), errorBody(refusal));
      }
    }

    const removed = await accounts.remove(kind, name);
    if (!removed.ok) {
      return send(
        statusIn(ACCOUNT_STATUS, removed.refusal),
        errorBody(removed.refusal),
      );
    }

    const { revealed } = removed.value;
    return send(
      200,
      revealed === undefined
        ? {}
        : { revealed: await view(accounts, revealed, false) },
    );
  };
}

async function view(
  accounts: Accounts,
  account: KnownAccount,
  shadowed: boolean,
) {
  return {
    ...account,
    shadowed,
    secretSet: await accounts.secretSet(account),
  };
}
