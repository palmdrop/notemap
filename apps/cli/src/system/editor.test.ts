import { readFile, writeFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { edited, editorOf } from "./editor";
import type { Running } from "./run";

/** An editor that finds the text it was given and leaves `next` behind. */
function writing(next: string, code = 0) {
  const seen: { args: readonly string[]; text: string }[] = [];
  const run: Running = async (_command, args, options) => {
    expect(options?.terminal).toBe(true);
    const path = args.at(-1) ?? "";
    seen.push({ args, text: await readFile(path, "utf8") });
    await writeFile(path, next);
    return { code, stdout: Buffer.alloc(0) };
  };
  return { run, seen };
}

describe("the editor", () => {
  it("is $VISUAL, then $EDITOR, then vi", () => {
    expect(editorOf({ env: { VISUAL: "nvim", EDITOR: "nano" } })).toBe("nvim");
    expect(editorOf({ env: { VISUAL: " ", EDITOR: "nano" } })).toBe("nano");
    expect(editorOf({ env: {} })).toBe("vi");
  });

  it("is given the text and answers it as left, without the newline it ends a file with", async () => {
    const { run, seen } = writing("half\na thought\n");

    const text = await edited("half", { env: { EDITOR: "nvim -u x" } }, run);

    expect(text).toBe("half\na thought");
    expect(seen[0]?.text).toBe("half");
    expect(seen[0]?.args.slice(0, 2)).toEqual([
      "-c",
      'nvim -u x "$1" </dev/tty >/dev/tty',
    ]);
  });

  it("says an editor that is not there, or cannot be run", async () => {
    await expect(
      edited("x", { env: { EDITOR: "nvim" } }, writing("", 127).run),
    ).rejects.toThrow("nvim is not installed");
    await expect(
      edited("x", { env: { EDITOR: "nvim" } }, writing("", 126).run),
    ).rejects.toThrow("nvim could not be run");
  });

  it("answers nothing where it exited failing", async () => {
    const { run } = writing("discarded", 1);

    expect(await edited("kept", { env: {} }, run)).toBeUndefined();
  });
});
