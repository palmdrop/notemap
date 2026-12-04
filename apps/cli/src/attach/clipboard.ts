import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Place } from "#config/paths";
import { firstOf, type Running } from "#system/run";

const SUFFIXES: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/tiff": "tiff",
};

/** The picture a clipboard offering these types holds, in the order it is best taken. */
export function pictureType(types: readonly string[]): string | undefined {
  return (
    Object.keys(SUFFIXES).find((type) => types.includes(type)) ??
    types.find((type) => type.startsWith("image/"))
  );
}

const named = (type: string, at: Date) =>
  `clipboard-${at.toISOString().replace(/[:.]/gu, "-")}.${SUFFIXES[type] ?? "img"}`;

const typesIn = (stdout: Buffer) =>
  stdout
    .toString("utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

async function fromSelection(
  run: Running,
  list: readonly [string, readonly string[]],
  read: (type: string) => readonly [string, readonly string[]],
  at: Date,
): Promise<File | undefined> {
  const listed = await run(...list);
  if (listed.code !== 0) return undefined;
  const type = pictureType(typesIn(listed.stdout));
  if (type === undefined) return undefined;
  const bytes = await run(...read(type));
  if (bytes.code !== 0 || bytes.stdout.length === 0) return undefined;
  return new File([new Uint8Array(bytes.stdout)], named(type, at), { type });
}

async function fromMac(run: Running, at: Date): Promise<File | undefined> {
  const directory = await mkdtemp(join(tmpdir(), "notemap-clipboard-"));
  const path = join(directory, "clipboard.png");
  try {
    const wrote = await run("osascript", [
      "-e",
      `set target to open for access (POSIX file ${JSON.stringify(path)}) with write permission`,
      "-e",
      "try",
      "-e",
      "write (the clipboard as «class PNGf») to target",
      "-e",
      "on error",
      "-e",
      "close access target",
      "-e",
      "error number 1",
      "-e",
      "end try",
      "-e",
      "close access target",
    ]);
    if (wrote.code !== 0) return undefined;
    const bytes = await readFile(path);
    if (bytes.length === 0) return undefined;
    return new File([new Uint8Array(bytes)], named("image/png", at), {
      type: "image/png",
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const said = (ran: { code: number; stdout: Buffer }) =>
  ran.code === 0 && ran.stdout.length > 0
    ? ran.stdout.toString("utf8")
    : undefined;

/** The clipboard's words, or nothing where it holds none, through the same tools as its picture. */
export async function clipboardText(
  place: Pick<Place, "env" | "platform">,
  run: Running,
): Promise<string | undefined> {
  if (place.platform === "darwin") return said(await run("pbpaste", []));
  const x = async () =>
    said(await run("xclip", ["-selection", "clipboard", "-out"]));
  if (place.env["WAYLAND_DISPLAY"] === undefined) return x();
  return firstOf(
    [
      async () =>
        said(await run("wl-paste", ["--no-newline", "--type", "text"])),
      x,
    ],
    "wl-paste or xclip",
  );
}

const fromX = (run: Running, at: Date) =>
  fromSelection(
    run,
    ["xclip", ["-selection", "clipboard", "-target", "TARGETS", "-out"]],
    (type) => ["xclip", ["-selection", "clipboard", "-target", type, "-out"]],
    at,
  );

/**
 * The picture on the clipboard, or nothing where it holds none. Wayland's,
 * X11's or the Mac's, through the tool each has; on Wayland without
 * `wl-paste`, X11's through XWayland. One that is missing throws `MissingTool`.
 */
export async function clipboardPicture(
  place: Pick<Place, "env" | "platform">,
  run: Running,
  at = new Date(),
): Promise<File | undefined> {
  if (place.platform === "darwin") return fromMac(run, at);
  if (place.env["WAYLAND_DISPLAY"] !== undefined) {
    return firstOf(
      [
        () =>
          fromSelection(
            run,
            ["wl-paste", ["--list-types"]],
            (type) => ["wl-paste", ["--no-newline", "--type", type]],
            at,
          ),
        () => fromX(run, at),
      ],
      "wl-paste or xclip",
    );
  }
  return fromX(run, at);
}
