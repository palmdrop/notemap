import { join } from "node:path";

/** What the paths are read from, so a test can say where home is. */
export type Place = {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly home: string;
  readonly platform: NodeJS.Platform;
};

const set = (value: string | undefined) =>
  value === undefined || value === "" ? undefined : value;

/** `~/` is the home directory, as a shell would have read it. */
export function expanded(path: string, home: string): string {
  return path === "~"
    ? home
    : path.startsWith("~/")
      ? join(home, path.slice(2))
      : path;
}

export function configFile({ env, home }: Place): string {
  return join(
    set(env["XDG_CONFIG_HOME"]) ?? join(home, ".config"),
    "notemap",
    "cli.json",
  );
}

/** Under `notemap/cli`, apart from what a daemon run on the same machine keeps under `notemap`. */
export function dataDirectory({ env, home, platform }: Place): string {
  const named = set(env["NOTEMAP_DATA"]);
  if (named !== undefined) return expanded(named, home);
  if (platform === "darwin") {
    return join(home, "Library", "Application Support", "notemap", "cli");
  }
  return join(
    set(env["XDG_DATA_HOME"]) ?? join(home, ".local", "share"),
    "notemap",
    "cli",
  );
}
