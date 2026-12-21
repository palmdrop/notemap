import { createHash } from "node:crypto";

import {
  asPlaceAssetsArguments,
  attachedAssets,
  placements,
  type Occupant,
  type Placement,
  type Walking,
} from "@notemap/output-markdown";

import { Refused, Unreachable } from "../errors";
import { missingFolder } from "../naming";
import type { Located } from "./medium";
import type { Through } from "./notes";

/** Where a capture's attachments would land, worked out without writing any of them. */
export type Placing<Path extends Located> = {
  readonly folder: Path;
  readonly placed: readonly Placement[];
};

export async function composePlacing<Path extends Located, Version>(
  through: Through<Path, Version>,
  walking: Walking,
): Promise<Placing<Path> & { readonly there: boolean }> {
  const { medium, delivery, signal } = through;

  const args = asPlaceAssetsArguments(delivery.arguments);
  if (args === undefined) {
    throw new Refused("that is not a place-assets argument set");
  }

  const assets = attachedAssets(delivery);
  if (assets.length === 0) {
    throw new Refused("this capture has no attachments to place");
  }

  const folder = await medium.locate(args.directory);
  const found = await medium.look(folder, signal);
  if (found !== undefined && found.kind !== "folder") {
    throw new Refused(`${folder.relative} is not a folder`);
  }

  // A folder that is not there holds nothing, and asking after each name in it would be a request apiece.
  const placed = await placements(
    assets,
    (name) =>
      found === undefined
        ? Promise.resolve({ kind: "free" })
        : occupantOf(through, medium.child(folder, name)),
    walking,
  );
  return { folder, placed, there: found?.kind === "folder" };
}

export async function placeAlone<Path extends Located, Version>(
  through: Through<Path, Version>,
): Promise<Placing<Path>> {
  const { medium, delivery, signal } = through;

  const placing = await composePlacing(through, { exact: true });
  if (
    asPlaceAssetsArguments(delivery.arguments)?.folder === "require" &&
    !placing.there
  ) {
    throw new Refused(missingFolder(placing.folder.relative));
  }

  const written = new Set<string>();
  for (const each of placing.placed) {
    if (each.there || written.has(each.name)) continue;
    written.add(each.name);

    const created = await medium.create(
      medium.child(placing.folder, each.name),
      await each.asset.open(signal),
      signal,
    );
    // A later attempt walks past whatever took it, or finds its own copy there.
    if (created === "taken") {
      throw new Unreachable(
        `${each.name} appeared while the attachments were being placed`,
      );
    }
  }

  return placing;
}

async function occupantOf<Path extends Located, Version>(
  through: Through<Path, Version>,
  path: Path,
): Promise<Occupant> {
  const found = await through.medium.look(path, through.signal);
  if (found === undefined) return { kind: "free" };
  if (found.kind !== "file") return { kind: "other" };

  return {
    kind: "file",
    ...(found.bytes === undefined ? {} : { bytes: found.bytes }),
    digest: () => digestOf(through, path),
  };
}

async function digestOf<Path extends Located, Version>(
  through: Through<Path, Version>,
  path: Path,
): Promise<string | undefined> {
  const body = await through.medium.open(path, through.signal);
  if (body === undefined) return undefined;

  const digest = createHash("sha256");
  for await (const chunk of body) digest.update(chunk);
  return digest.digest("hex");
}
