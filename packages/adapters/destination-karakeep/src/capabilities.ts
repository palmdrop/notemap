import {
  ASKABLE_FIELD,
  CARRIES,
  CARRIES_ASSETS,
  OFFERED_ONLY_FIELD,
} from "@notemap/core";
import type {
  Capability,
  JsonObject,
  JsonSchema,
  PayloadTypeName,
} from "@notemap/core";
import { CREATE, PLACE_ASSETS } from "@notemap/output-markdown";

export const LIST_FIELD = "list";

/**
 * `create` keeps the capture, and `place-assets` its images and PDFs alone,
 * saying so at the root of its arguments. Both take the list and nothing else:
 * a bookmark is always new or, for a link already kept, the one that is there —
 * which the adapter finds for itself — so there is nothing for `append` to name.
 */
export function karakeepCapabilities(
  accepts: readonly PayloadTypeName[],
): readonly Capability[] {
  return [
    { name: CREATE, accepts, argumentsSchema: listArguments() },
    {
      name: PLACE_ASSETS,
      accepts,
      argumentsSchema: { ...listArguments(), [CARRIES]: CARRIES_ASSETS },
    },
  ];
}

function listArguments(): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      [LIST_FIELD]: {
        type: "string",
        minLength: 1,
        title: "List",
        description:
          "The list the bookmark is added to, by its ID. Absent keeps it in no list.",
        [ASKABLE_FIELD]: true,
        // Nothing a delivery does makes a list, so a pattern expanded into
        // this field could only ever name one that is not there.
        [OFFERED_ONLY_FIELD]: true,
      },
    },
  };
}

export type KarakeepArguments = {
  readonly list?: string;
};

/** Read rather than cast: a schema that passed once is not a type. */
export function asKarakeepArguments(
  args: JsonObject,
): KarakeepArguments | undefined {
  const list = args[LIST_FIELD];
  if (list === undefined) return {};
  if (typeof list !== "string" || list === "") return undefined;

  return { list };
}
