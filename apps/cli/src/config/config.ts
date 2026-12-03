import { readFile } from "node:fs/promises";

import { MANAGERS, type Manager } from "#attach/manager";
import { UsageError } from "#system/exit";

import { configFile, expanded, type Place } from "./paths";

/** What attaches files on `Ctrl+O`: the system's dialog, or a file manager in the terminal. */
export type Picker = "dialog" | Manager;
const PICKERS: readonly Picker[] = ["dialog", ...MANAGERS];

export type Config = {
  readonly url?: string;
  readonly token?: string;
  readonly picker?: Picker;
};

/** A file's text, or nothing where there is no file. */
export type Reading = (path: string) => Promise<string | undefined>;

export const reading: Reading = async (path) => {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
};

const set = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

function parsed(path: string, text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // Said below, with the file it was.
  }
  throw new UsageError(`${path} is not a JSON object`);
}

function pickerIn(path: string, value: unknown): Picker | undefined {
  if (value === undefined) return undefined;
  const found = PICKERS.find((one) => one === value);
  if (found === undefined) {
    throw new UsageError(`picker in ${path} is one of ${PICKERS.join(", ")}`);
  }
  return found;
}

/** The environment first, then `cli.json`. */
export async function configured(
  place: Place,
  read: Reading = reading,
): Promise<Config> {
  const path = configFile(place);
  const text = await read(path);
  const file = text === undefined ? {} : parsed(path, text);

  const url = set(place.env["NOTEMAP_URL"]) ?? set(file["url"]);
  const picker = pickerIn(path, file["picker"]);
  let token = set(place.env["NOTEMAP_TOKEN"]);
  const tokenFile = set(file["tokenFile"]);
  if (token === undefined && tokenFile !== undefined) {
    const held = await read(expanded(tokenFile, place.home));
    if (held === undefined) {
      throw new UsageError(`the token file ${tokenFile} does not exist`);
    }
    token = set(held);
  }

  return {
    ...(url === undefined ? {} : { url: url.replace(/\/+$/u, "") }),
    ...(token === undefined ? {} : { token }),
    ...(picker === undefined ? {} : { picker }),
  };
}
