import type { Delivery } from "@notemap/core";
import {
  asAppendToFileArguments,
  asCreateFileArguments,
  asCreateOrAppendFileArguments,
  deriveFilename,
  placeOf,
  type Place,
  type FirstOrLast,
} from "@notemap/output-markdown";

import { Refused } from "./errors";

/** The folder a create names, and the note's name, derived where it names none. */
export function createTarget(delivery: Delivery): {
  directory: string;
  filename: string;
} {
  const args = asCreateFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a create argument set");
  }

  return {
    directory: args.directory,
    filename: args.filename ?? deriveFilename(delivery),
  };
}

/** Where in a note an append lands: under a heading, or the whole note, first or last. */
export type Within = { heading?: string; at: FirstOrLast };

export function appendTarget(delivery: Delivery): { path: string } & Within {
  const args = asAppendToFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not an append argument set");
  }

  return {
    path: args.path,
    ...(args.heading === undefined ? {} : { heading: args.heading }),
    at: args.at,
  };
}

export function createOrAppendTarget(delivery: Delivery): Place & Within {
  const args = asCreateOrAppendFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a create-or-append argument set");
  }

  return {
    ...placeOf(args.path),
    ...(args.heading === undefined ? {} : { heading: args.heading }),
    at: args.at,
  };
}
