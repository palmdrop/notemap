import type {
  DestinationKindName,
  JsonObject,
  JsonSchema,
} from "@notemap/core";

export const KARAKEEP = "karakeep" as DestinationKindName;

/**
 * What a person fills in, and the whole of it: **a destination is the
 * account**, and the list is an argument, which is what lets it be browsed.
 *
 * Account names are `examples` rather than an `enum`: settings are re-validated
 * on every describe, so a constraining list would turn a destination `unusable`
 * the moment an account is renamed.
 */
export function karakeepSettings(accounts: readonly string[]): JsonSchema {
  return {
    type: "object",
    required: ["account"],
    additionalProperties: false,
    properties: {
      account: {
        type: "string",
        minLength: 1,
        title: "Account",
        description:
          "The name of an account, set in settings or declared under `[[accounts]]` in the daemon's config. The API key is the account's, not this destination's.",
        ...(accounts.length === 0 ? {} : { examples: [...accounts] }),
      },
    },
  };
}

export type KarakeepSettings = {
  readonly account: string;
};

/** Read rather than cast: a schema that passed once is not a type, and a row holds JSON. */
export function asKarakeepSettings(
  settings: JsonObject,
): KarakeepSettings | undefined {
  const account = settings["account"];
  if (typeof account !== "string" || account === "") return undefined;

  return { account };
}
