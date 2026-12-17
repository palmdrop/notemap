import { mkdtempSync, rmSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Destination, DestinationKindName } from "@notemap/core";
import { at, VAULT } from "@notemap/destination-folder/testing";

export {
  bytes,
  deliveredAsset,
  delivery,
  meanwhile,
  TEXT,
} from "@notemap/destination-folder/testing";

/** A destination row of this kind, which is what every call is handed. */
export function destinationRow(settings: {
  root: string;
  frontmatter?: string;
  hashtags?: boolean;
}): Destination {
  return {
    id: VAULT,
    name: "Vault",
    kind: "filesystem" as DestinationKindName,
    settings: {
      root: settings.root,
      ...(settings.frontmatter === undefined
        ? {}
        : { frontmatter: settings.frontmatter }),
      ...(settings.hashtags === undefined
        ? {}
        : { hashtags: settings.hashtags }),
    },
    createdAt: at("2026-08-11T09:00:00.000Z"),
    modifiedAt: at("2026-08-11T09:00:00.000Z"),
  };
}

export function root(): { path: string; cleanup: () => void } {
  const directory = mkdtempSync(join(tmpdir(), "notemap-destination-"));
  return {
    path: join(directory, "vault"),
    cleanup: () => rmSync(directory, { recursive: true, force: true }),
  };
}

/** Every file under the root, path relative to it, so debris is as visible as a note. */
export async function filesUnder(path: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(path, { recursive: true, withFileTypes: true });
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw cause;
  }

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(path.length + 1))
    .sort();
}
