import { describe, expect, it } from "vitest";

import type { Place } from "#config/paths";
import type { Running } from "#system/run";

import { fuzzyFiles } from "./fuzzy";

const PLACE: Place = { env: {}, home: "/h", platform: "linux" };

function fzf(code: number, stdout: string) {
  const seen: { env?: NodeJS.ProcessEnv; cwd?: string; tty?: boolean }[] = [];
  const run: Running = (_command, _args, options = {}) => {
    seen.push(options);
    return Promise.resolve({ code, stdout: Buffer.from(stdout) });
  };
  return { run, seen };
}

describe("files picked in fzf", () => {
  it("are what it printed, under home, with the terminal its own", async () => {
    const { run, seen } = fzf(0, "pictures/a.png\n/abs/b.pdf\n");

    expect(await fuzzyFiles(PLACE, run, () => Promise.resolve(false))).toEqual([
      "/h/pictures/a.png",
      "/abs/b.pdf",
    ]);
    expect(seen[0]).toMatchObject({ cwd: "/h", tty: true });
  });

  it("walk with fd where it is installed, and with fzf's own walker where not", async () => {
    const withFd = fzf(0, "");
    await fuzzyFiles(PLACE, withFd.run, () => Promise.resolve(true));
    expect(withFd.seen[0]?.env?.["FZF_DEFAULT_COMMAND"]).toMatch(/^fd /u);

    const without = fzf(0, "");
    await fuzzyFiles(
      { ...PLACE, env: { FZF_DEFAULT_COMMAND: "find ." } },
      without.run,
      () => Promise.resolve(false),
    );
    expect(without.seen[0]?.env?.["FZF_DEFAULT_COMMAND"]).toBeUndefined();
  });

  it("are none where it was left with Escape", async () => {
    expect(
      await fuzzyFiles(PLACE, fzf(130, "").run, () => Promise.resolve(false)),
    ).toEqual([]);
  });
});
