import { readFile } from "node:fs/promises";

import { MANAGERS, type Manager } from "#attach/manager";
import { UsageError } from "#system/exit";

import { configFile, expanded, type Place } from "./paths";

/** What attaches files on `Ctrl+O`: the system's dialog, or a file manager in the terminal. */
export type Picker = "dialog" | Manager;
export const PICKERS: readonly Picker[] = ["dialog", ...MANAGERS];

export type Config = {
  readonly url?: string;
  readonly token?: string;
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

async function fileOf(place: Place, read: Reading) {
  const path = configFile(place);
  const text = await read(path);
  return { path, file: text === undefined ? {} : parsed(path, text) };
}

/** The picker `cli.json` names, read apart from the token, which it does not need. */
export async function pickerOf(
  place: Place,
  read: Reading = reading,
): Promise<Picker> {
  const { path, file } = await fileOf(place, read);
  const value = file["picker"];
  if (value === undefined) return "dialog";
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
  const { file } = await fileOf(place, read);

  const url = set(place.env["NOTEMAP_URL"]) ?? set(file["url"]);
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
  };
}
