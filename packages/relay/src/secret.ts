import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { z } from "zod";

/** Where a token is read from. Never the config file itself. */
export type Secret = { readonly file: string } | { readonly env: string };

/** The keys a section naming a token takes. */
export const secretKeys = {
  tokenFile: z.string().min(1).optional(),
  tokenEnv: z.string().min(1).optional(),
  // Known so it can be refused by name rather than dropped as a key nobody
  // recognises, which would leave the secret in the file and the relay running.
  token: z.string().optional(),
};

type SecretKeys = {
  tokenFile?: string | undefined;
  tokenEnv?: string | undefined;
  token?: string | undefined;
};

export function readSecretKeys(keys: SecretKeys, at: string): Secret {
  if (keys.token !== undefined) {
    throw new Error(
      `${at} sets token inline, which puts a secret in a file that is backed up and pasted into issues. Use tokenFile or tokenEnv.`,
    );
  }
  if ((keys.tokenFile === undefined) === (keys.tokenEnv === undefined)) {
    throw new Error(`${at} must set exactly one of tokenFile and tokenEnv`);
  }

  return keys.tokenFile === undefined
    ? { env: keys.tokenEnv as string }
    : { file: resolve(expandHome(keys.tokenFile)) };
}

/** `~` is the shell's, not the filesystem's. */
function expandHome(path: string): string {
  return path === "~" || path.startsWith("~/")
    ? join(homedir(), path.slice(1))
    : path;
}

/**
 * Read where it is used rather than held from startup, so rotating a token is
 * writing the file it lives in and never restarting the relay.
 */
export function readSecret(secret: Secret, what: string): string {
  if ("env" in secret) {
    const held = process.env[secret.env];
    if (held === undefined || held.trim() === "") {
      throw new Error(`${what} is read from ${secret.env}, which is not set`);
    }
    return held.trim();
  }

  let held: string;
  try {
    held = readFileSync(secret.file, "utf8");
  } catch (cause) {
    throw new Error(`${what} cannot be read from ${secret.file}`, { cause });
  }
  if (held.trim() === "") {
    throw new Error(`${what} is read from ${secret.file}, which is empty`);
  }
  return held.trim();
}
