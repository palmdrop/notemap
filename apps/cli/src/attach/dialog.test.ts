import { describe, expect, it } from "vitest";

import type { Place } from "#config/paths";
import { MissingTool, type Running } from "#system/run";

import { dialogFiles } from "./dialog";

const linux = (env: Place["env"] = {}): Place => ({
  env,
  home: "/h",
  platform: "linux",
});

function having(tools: Record<string, { code: number; stdout: string }>) {
  const asked: string[] = [];
  const run: Running = (command) => {
    asked.push(command);
    const answer = tools[command];
    if (answer === undefined) return Promise.reject(new MissingTool(command));
    return Promise.resolve({
      code: answer.code,
      stdout: Buffer.from(answer.stdout),
    });
  };
  return { run, asked };
}

describe("the system's file dialog", () => {
  it("is GTK's where it is there, answering each file picked", async () => {
    const { run, asked } = having({
      zenity: { code: 0, stdout: "/h/a.png\n/h/b.pdf\n" },
    });

    expect(await dialogFiles(linux(), run)).toEqual(["/h/a.png", "/h/b.pdf"]);
    expect(asked).toEqual(["zenity"]);
  });

  it("is KDE's first on KDE", async () => {
    const { run, asked } = having({
      zenity: { code: 0, stdout: "" },
      kdialog: { code: 0, stdout: "/h/a.png\n" },
    });

    await dialogFiles(linux({ XDG_CURRENT_DESKTOP: "KDE" }), run);
    expect(asked).toEqual(["kdialog"]);
  });

  it("falls back to the other where one is missing", async () => {
    const { run } = having({ kdialog: { code: 0, stdout: "/h/a.png\n" } });

    expect(await dialogFiles(linux(), run)).toEqual(["/h/a.png"]);
  });

  it("picks nothing where it was cancelled", async () => {
    const { run } = having({ zenity: { code: 1, stdout: "" } });

    expect(await dialogFiles(linux(), run)).toEqual([]);
  });

  it("says neither is installed", async () => {
    await expect(dialogFiles(linux(), having({}).run)).rejects.toThrow(
      "zenity or kdialog",
    );
  });

  it("asks the Mac through osascript", async () => {
    const { run, asked } = having({
      osascript: { code: 0, stdout: "/Users/me/a.png\n" },
    });

    expect(await dialogFiles({ ...linux(), platform: "darwin" }, run)).toEqual([
      "/Users/me/a.png",
    ]);
    expect(asked).toEqual(["osascript"]);
  });
});
