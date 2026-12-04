import { homedir } from "node:os";
import { text } from "node:stream/consumers";

import { createFilesystemStore } from "@notemap/client/filesystem";

import { clipboardPicture, clipboardText } from "#attach/clipboard";
import type { Context } from "#commands/context";
import { edited } from "#system/editor";
import { processIo, said, type Io } from "#system/io";
import { run } from "#system/run";

import { asking, opened } from "./client";
import { configured, pickerOf } from "./config";
import { dataDirectory, type Place } from "./paths";

export const here: Place = {
  env: process.env,
  home: homedir(),
  platform: process.platform,
};

/**
 * The context a command runs in on this machine. `loud` sends failures nobody
 * waits on to standard error, for a drain whose log is read; anything else
 * says them only under `NOTEMAP_DEBUG`.
 */
export function live(
  place: Place = here,
  loud = false,
  io: Io = processIo,
): Context {
  const report = (error: unknown) => {
    if (loud || place.env["NOTEMAP_DEBUG"] !== undefined) {
      io.err(`notemap: ${said(error)}`);
    }
  };
  const directory = dataDirectory(place);

  return {
    io,
    place,
    config: () => configured(place),
    picker: () => pickerOf(place),
    open: (config) => opened(config, directory, report),
    ask: (config) => asking(config, report),
    store: () => createFilesystemStore(directory, { onError: report }),
    stdin: {
      isTerminal: process.stdin.isTTY === true,
      read: () => text(process.stdin),
    },
    run,
    clipboard: () => clipboardPicture(place, run),
    clipboardText: () => clipboardText(place, run),
    edit: (text) => edited(text, place, run),
  };
}
