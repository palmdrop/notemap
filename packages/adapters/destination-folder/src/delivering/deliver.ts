import {
  Rejected,
  type DeliveredOutput,
  type Delivery,
  type DeliveryOutcome,
} from "@notemap/core";
import {
  APPEND,
  CREATE,
  CREATE_OR_APPEND,
  folderPointer,
  markdownOutput,
  placedOutput,
  PLACE_ASSETS,
} from "@notemap/output-markdown";

import { Unreachable } from "../errors";
import type { Wiring } from "../note";
import type { Located, Medium } from "./medium";
import {
  appendToNote,
  createNote,
  createOrAppendToNote,
  noSuchCapability,
  previewNote,
  type Landed,
  type Through,
} from "./notes";
import { composePlacing, placeAlone } from "./placing";

/** A kind's delivery, once it has reached its medium. */
export async function deliverThrough<Path extends Located, Version>(
  medium: Medium<Path, Version>,
  wiring: Wiring,
  delivery: Delivery,
  signal?: AbortSignal,
): Promise<DeliveryOutcome> {
  const through = { medium, wiring, delivery, signal };

  try {
    if (delivery.capability === PLACE_ASSETS) {
      const placing = await placeAlone(through);
      const pointer = folderPointer(placing.folder.relative);
      return {
        kind: "delivered",
        ...(pointer === undefined ? {} : { pointer }),
        output: placedOutput(placing.placed, placing.folder.relative),
      };
    }

    // No url: a path in a vault is nowhere a phone can follow.
    const landed = await carryOut(through);
    return {
      kind: "delivered",
      pointer: landed.pointer,
      output: markdownOutput(landed.written, landed.dropped),
    };
  } catch (cause) {
    return failure(cause);
  }
}

/** What `deliverThrough` would write, from its reads alone. A refusal throws `Rejected`. */
export async function previewThrough<Path extends Located, Version>(
  medium: Medium<Path, Version>,
  wiring: Wiring,
  delivery: Delivery,
  signal?: AbortSignal,
): Promise<DeliveredOutput> {
  const through = { medium, wiring, delivery, signal };

  try {
    if (delivery.capability === PLACE_ASSETS) {
      const placing = await composePlacing(through, { exact: false });
      return placedOutput(placing.placed, placing.folder.relative);
    }

    const previewed = await previewNote(through);
    return markdownOutput(previewed.text, previewed.dropped);
  } catch (cause) {
    const failed = failure(cause);
    if (failed.kind === "rejected") throw new Rejected(failed.detail);
    throw cause;
  }
}

function carryOut<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<Landed> {
  switch (through.delivery.capability) {
    case CREATE:
      return createNote(through);
    case APPEND:
      return appendToNote(through);
    case CREATE_OR_APPEND:
      return createOrAppendToNote(through);
    default:
      return Promise.reject(noSuchCapability(through.delivery));
  }
}

/**
 * Anything about the target — a path out of the vault, a note already there —
 * is `rejected`, which is abandoned on the first attempt, because retrying
 * cannot change it.
 */
function failure(cause: unknown): DeliveryOutcome {
  const detail = cause instanceof Error ? cause.message : String(cause);
  return cause instanceof Unreachable
    ? { kind: "unreachable", detail }
    : { kind: "rejected", detail };
}
