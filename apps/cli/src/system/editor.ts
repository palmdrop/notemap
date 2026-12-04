import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Place } from "#config/paths";

import { MissingTool, type Running } from "./run";

/** `$VISUAL`, then `$EDITOR`, then `vi`, which every Unix has. */
export const editorOf = (place: Pick<Place, "env">): string =>
  [place.env["VISUAL"], place.env["EDITOR"]]
    .map((one) => one?.trim())
    .find((one) => one !== undefined && one !== "") ?? "vi";

/**
 * The text as the editor left it, or nothing where it exited failing, as
 * `:cq` does. Run through the shell, since an editor is often a command with
 * flags of its own; the file is passed apart from it, never spliced in. It is
 * given the terminal itself, so it draws there even where standard output is
 * being read, for the id `capture` prints.
 */
export async function edited(
  text: string,
  place: Pick<Place, "env">,
  run: Running,
): Promise<string | undefined> {
  const directory = await mkdtemp(join(tmpdir(), "notemap-note-"));
  const path = join(directory, "note.md");
  try {
    await writeFile(path, text);
    const editor = editorOf(place);
    const ran = await run(
      "sh",
      ["-c", `${editor} "$1" </dev/tty >/dev/tty`, "sh", path],
      { terminal: true },
    );
    // The shell's own codes for a command it could not find, or could not run.
    if (ran.code === 127) throw new MissingTool(editor);
    if (ran.code === 126) throw new Error(`${editor} could not be run`);
    if (ran.code !== 0) return undefined;
    return (await readFile(path, "utf8")).replace(/\n$/u, "");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
