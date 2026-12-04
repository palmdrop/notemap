import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Running } from "#system/run";

/** A file manager that runs in the terminal and can write out the files chosen in it. */
export const MANAGERS = ["ranger", "yazi", "lf", "nnn"] as const;
export type Manager = (typeof MANAGERS)[number];

const choosing: Readonly<Record<Manager, (path: string) => readonly string[]>> =
  {
    ranger: (path) => [`--choosefiles=${path}`],
    yazi: (path) => [`--chooser-file=${path}`],
    lf: (path) => [`-selection-path=${path}`],
    nnn: (path) => ["-p", path],
  };

/**
 * The files chosen in a terminal file manager, which takes the whole terminal
 * while it runs and starts where the box was opened. None where it was left
 * choosing nothing.
 */
export async function managedFiles(
  manager: Manager,
  run: Running,
): Promise<readonly string[]> {
  const directory = await mkdtemp(join(tmpdir(), "notemap-chosen-"));
  const path = join(directory, "chosen");
  try {
    await run(manager, choosing[manager](path), { terminal: true });
    const chosen = await readFile(path, "utf8").catch(() => "");
    // On NULs too, which no path can hold and which nnn may separate with.
    return chosen.split(/[\n\0]/u).filter((line) => line !== "");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
