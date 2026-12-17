import { z } from "zod";

import type { LogConfig } from "@notemap/log";
import {
  configPath,
  logOf,
  logSection,
  parseFile,
  poolKeys,
  poolOf,
  readConfigFile,
  readSecretKeys,
  secretKeys,
  withLogLevel,
  type PoolConfig,
  type Secret,
} from "@notemap/relay";

import {
  DEFAULT_POLL_MS,
  DEFAULT_SOURCE,
  LOG_LEVEL_VARIABLE,
} from "../constants";

export type RelayConfig = {
  readonly pool: PoolConfig & {
    /** How the pool sees this relay: one source per Memos server. */
    readonly source: string;
  };
  readonly memos: {
    /** The Memos server's base URL, without a trailing slash. */
    readonly url: string;
    readonly token: Secret;
    /** Whether a foot of `#tags` on a memo is read as tags and taken off the prose. */
    readonly hashtags: boolean;
  };
  readonly poll: {
    readonly intervalMs: number;
  };
  readonly log: LogConfig;
};

/**
 * Strict where the daemon's loader is tolerant: this file has a dozen keys and
 * one job, so an unrecognised one is a typo worth refusing rather than a key
 * from a newer version worth ignoring.
 */
const fileSchema = z.strictObject({
  pool: z
    .strictObject({
      ...poolKeys,
      source: z.string().min(1).optional(),
    })
    .optional(),
  memos: z.strictObject({
    url: z.string().url(),
    hashtags: z.boolean().optional(),
    ...secretKeys,
  }),
  poll: z
    .strictObject({
      interval: z.number().int().positive().optional(),
    })
    .optional(),
  log: logSection,
});

export function parseConfig(source: string, from: string): RelayConfig {
  const file = parseFile(source, from, fileSchema, "a memos relay config");

  return {
    pool: {
      ...poolOf(file.pool, from),
      source: file.pool?.source ?? DEFAULT_SOURCE,
    },
    memos: {
      url: file.memos.url.replace(/\/+$/, ""),
      token: readSecretKeys(file.memos, `${from}: the memos token`),
      hashtags: file.memos.hashtags ?? false,
    },
    poll: { intervalMs: file.poll?.interval ?? DEFAULT_POLL_MS },
    log: logOf(file.log),
  };
}

export function loadConfig(given?: string): RelayConfig {
  const path = configPath(
    given,
    "NOTEMAP_RELAY_MEMOS_CONFIG",
    "relay-memos.toml",
  );
  return withLogLevel(
    parseConfig(readConfigFile(path), path),
    LOG_LEVEL_VARIABLE,
    process.env,
  );
}
