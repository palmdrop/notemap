import { PLACEHOLDER_FIELD } from "@notemap/core";
import type { JsonObject, JsonSchema } from "@notemap/core";

/**
 * What an account of this kind carries besides its secret: where the server
 * is. Karakeep is self-hosted, so there is no address to default to. The key is
 * sent there, so it is as trusted as the key.
 */
export const KARAKEEP_ACCOUNT: JsonSchema = {
  type: "object",
  required: ["baseUrl"],
  additionalProperties: false,
  properties: {
    baseUrl: {
      type: "string",
      pattern: "^https?://",
      description:
        "The address Karakeep is opened at in a browser, without `/api`.",
      [PLACEHOLDER_FIELD]: "https://karakeep.example.com",
    },
  },
};

/** The whole of what this adapter is handed, and it never learns where it came from. */
export type KarakeepCredential = {
  readonly key: string;
  /** Without a trailing slash. */
  readonly baseUrl: string;
};

export function asKarakeepCredential(
  held: JsonObject & { readonly secret: string },
): KarakeepCredential {
  const baseUrl = held["baseUrl"];
  if (typeof baseUrl !== "string" || baseUrl === "") {
    throw new Error(
      `the karakeep account ${String(held["name"])} carries no address`,
    );
  }

  return { key: held.secret, baseUrl: baseUrl.replace(/\/+$/, "") };
}

/**
 * Rejects where the account is not declared or its secret cannot be read.
 * Neither is the destination being wrong, so a delivery reports it unreachable.
 */
export type CredentialResolver = (
  account: string,
) => Promise<KarakeepCredential>;
