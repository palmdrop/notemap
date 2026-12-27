import type { z } from "zod";

import type { DestinationId, ManualMark } from "@notemap/core";

import type { manualPlaceSchema } from "./schemas/manual-place";

export function manualMark(body: {
  readonly place?: z.infer<typeof manualPlaceSchema> | undefined;
  readonly note?: string | undefined;
}): ManualMark {
  const { place, note } = body;
  return {
    ...(place === undefined
      ? {}
      : "destination" in place
        ? { place: { destination: place.destination as DestinationId } }
        : { place: { words: place.words } }),
    ...(note === undefined ? {} : { note }),
  };
}
