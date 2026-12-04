import { writeFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { MissingTool, type Running } from "#system/run";

import { managedFiles } from "./manager";

/** A file manager that writes `chosen` to where it was told to, if anything. */
function choosing(chosen?: string) {
  const asked: { command: string; args: readonly string[] }[] = [];
  const run: Running = async (command, args, options) => {
    expect(options).toEqual({ terminal: true });
    asked.push({ command, args });
    const path = args.at(-1)?.replace(/^-[-\w]+=/u, "") ?? "";
    if (chosen !== undefined) await writeFile(path, chosen);
    return { code: 0, stdout: Buffer.alloc(0) };
  };
  return { run, asked };
}

describe("a terminal file manager", () => {
  it("answers each file chosen in ranger", async () => {
    const { run, asked } = choosing("/h/a.png\n/h/b c.pdf\n");

    expect(await managedFiles("ranger", run)).toEqual([
      "/h/a.png",
      "/h/b c.pdf",
    ]);
    expect(asked[0]?.args[0]).toMatch(/^--choosefiles=\//u);
  });

  it("reads a choice separated by NULs", async () => {
    const { run, asked } = choosing("/h/a.png\0/h/b.pdf\0");

    expect(await managedFiles("nnn", run)).toEqual(["/h/a.png", "/h/b.pdf"]);
    expect(asked[0]?.args[0]).toBe("-p");
  });

  it("answers nothing where it was left without a choice", async () => {
    const { run } = choosing();

    expect(await managedFiles("yazi", run)).toEqual([]);
  });

  it("says it is missing", async () => {
    const run: Running = (command) => Promise.reject(new MissingTool(command));

    await expect(managedFiles("lf", run)).rejects.toThrow(
      "lf is not installed",
    );
  });
});
