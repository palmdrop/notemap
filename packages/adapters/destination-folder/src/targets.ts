import type { Delivery } from "@notemap/core";
import {
  asAppendToFileArguments,
  asCreateFileArguments,
  asCreateOrAppendFileArguments,
  deriveFilename,
  placeOf,
  type Place,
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

export function appendTarget(delivery: Delivery): {
  path: string;
  heading?: string;
} {
  const args = asAppendToFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not an append argument set");
  }

  return {
    path: args.path,
    ...(args.heading === undefined ? {} : { heading: args.heading }),
  };
}

export function createOrAppendTarget(
  delivery: Delivery,
): Place & { heading?: string } {
  const args = asCreateOrAppendFileArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a create-or-append argument set");
  }

  return {
    ...placeOf(args.path),
    ...(args.heading === undefined ? {} : { heading: args.heading }),
  };
}
