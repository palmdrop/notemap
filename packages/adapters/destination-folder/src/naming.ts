import type { DeliveredAsset } from "@notemap/core";
import { assetName } from "@notemap/output-markdown";

import { Refused } from "./errors";

/**
 * Whether a derived name can take this delivery's note. A name derived from the
 * item is never appended to: two captures that begin alike would otherwise
 * share a note nobody chose. On a retry, a note holding exactly what this
 * delivery writes is its own last attempt landing after all; on a first
 * attempt it is another capture saying the same words.
 */
export function besideTaken(
  existing: string | undefined,
  file: string,
  attempt: number,
): "free" | "ours" | "taken" {
  if (existing === undefined) return "free";
  return attempt > 1 && existing === file ? "ours" : "taken";
}

/** A path inside the destination that names the destination itself is refused. */
export function insideTheDestination(relative: string, target: string): void {
  if (relative === "") {
    throw new Refused(`${target} names the destination itself`);
  }
}

/** Why a delivery that `require`s `folder` is refused, the root being the empty folder. */
export function missingFolder(folder: string): string {
  return folder === ""
    ? "the destination's own folder is missing"
    : `${folder}/ is missing`;
}

/** A name is arithmetic on the content and the filename, so a note can be rendered before anything is written. */
export function assetNames(
  assets: readonly DeliveredAsset[],
): ReadonlyMap<string, string> {
  return new Map(assets.map((each) => [each.slot, assetNameOf(each)]));
}

export function assetNameOf(asset: DeliveredAsset): string {
  return assetName(asset.asset.filename, asset.asset.blob, asset.asset.id);
}
