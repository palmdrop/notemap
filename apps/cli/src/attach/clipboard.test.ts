import { describe, expect, it } from "vitest";

import type { Running } from "#system/run";

import { clipboardPicture, pictureType } from "./clipboard";

const AT = new Date("2026-12-03T10:00:00.000Z");

/** Answers each command line from a table, and records what was run. */
function running(answers: Record<string, { code?: number; stdout: string }>) {
  const ran: string[] = [];
  const run: Running = (command, args) => {
    const line = [command, ...args].join(" ");
    ran.push(line);
    const answer = answers[line];
    return Promise.resolve({
      code: answer?.code ?? (answer === undefined ? 1 : 0),
      stdout: Buffer.from(answer?.stdout ?? ""),
    });
  };
  return { run, ran };
}

describe("the picture a clipboard offers", () => {
  it("is PNG before any other, then any image at all", () => {
    expect(pictureType(["text/plain", "image/jpeg", "image/png"])).toBe(
      "image/png",
    );
    expect(pictureType(["image/avif"])).toBe("image/avif");
    expect(pictureType(["text/plain"])).toBeUndefined();
  });
});

describe("the clipboard's picture", () => {
  it("is read through wl-paste on Wayland, named for when it was taken", async () => {
    const { run } = running({
      "wl-paste --list-types": { stdout: "text/plain\nimage/png\n" },
      "wl-paste --no-newline --type image/png": { stdout: "PNGBYTES" },
    });

    const picture = await clipboardPicture(
      { env: { WAYLAND_DISPLAY: "wayland-1" }, platform: "linux" },
      run,
      AT,
    );

    expect(picture?.type).toBe("image/png");
    expect(picture?.name).toBe("clipboard-2026-12-03T10-00-00-000Z.png");
    expect(await picture?.text()).toBe("PNGBYTES");
  });

  it("is read through xclip without Wayland", async () => {
    const { run } = running({
      "xclip -selection clipboard -target TARGETS -out": {
        stdout: "image/jpeg\n",
      },
      "xclip -selection clipboard -target image/jpeg -out": { stdout: "JPG" },
    });

    const picture = await clipboardPicture(
      { env: {}, platform: "linux" },
      run,
      AT,
    );

    expect(picture?.name).toMatch(/\.jpg$/u);
  });

  it("is nothing where the clipboard holds only words", async () => {
    const { run, ran } = running({
      "wl-paste --list-types": { stdout: "text/plain\n" },
    });

    expect(
      await clipboardPicture(
        { env: { WAYLAND_DISPLAY: "w" }, platform: "linux" },
        run,
      ),
    ).toBeUndefined();
    expect(ran).toEqual(["wl-paste --list-types"]);
  });

  it("is nothing where the Mac's clipboard holds no picture", async () => {
    const { run } = running({});

    expect(
      await clipboardPicture({ env: {}, platform: "darwin" }, run),
    ).toBeUndefined();
  });
});
