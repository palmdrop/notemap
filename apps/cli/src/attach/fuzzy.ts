import { resolve } from "node:path";

import type { Place } from "#config/paths";
import { MissingTool, type Running } from "#system/run";

const WALK = "fd --type file --hidden --follow --exclude .git";

/**
 * The files picked in fzf, which takes the terminal while it runs, walking the
 * home directory with fd where it is installed and with its own walker where
 * not. None where it was left with nothing picked.
 */
export async function fuzzyFiles(
  place: Place,
  run: Running,
  hasFd: () => Promise<boolean>,
): Promise<readonly string[]> {
  const env = { ...process.env, ...place.env };
  if (await hasFd()) env["FZF_DEFAULT_COMMAND"] = WALK;
  else delete env["FZF_DEFAULT_COMMAND"];

  const ran = await run(
    "fzf",
    ["--multi", "--scheme=path", "--prompt=attach> ", "--height=100%"],
    { tty: true, cwd: place.home, env },
  );
  // 1 is no match and 130 is Escape: neither is a failure, both pick nothing.
  if (ran.code !== 0) return [];
  return ran.stdout
    .toString("utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => resolve(place.home, line));
}

export const hasTool =
  (run: Running, tool: string) => async (): Promise<boolean> => {
    try {
      await run(tool, ["--version"]);
      return true;
    } catch (error) {
      if (error instanceof MissingTool) return false;
      throw error;
    }
  };
