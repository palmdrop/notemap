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

import { DEFAULT_POLL_MS, LOG_LEVEL_VARIABLE, MIN_POLL_MS } from "../constants";

export type WatchedChannel = {
  /** The channel's numeric id or its slug, sent to are.na verbatim. */
  readonly handle: string;
  /** How the pool sees this channel. One per channel, never one per relay. */
  readonly source: string;
  readonly tags: readonly string[];
};

export type RelayConfig = {
  readonly pool: PoolConfig;
  readonly arena: {
    readonly token: Secret;
    /** Whether a foot of `#tags` on a block is read as tags and taken off the prose. */
    readonly hashtags: boolean;
  };
  /** At least one, each with a source found on no other channel. */
  readonly channels: readonly WatchedChannel[];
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
  pool: z.strictObject(poolKeys).optional(),
  arena: z.strictObject({
    hashtags: z.boolean().optional(),
    ...secretKeys,
  }),
  channel: z
    .array(
      z.strictObject({
        handle: z.string().min(1),
        source: z.string().min(1),
        tags: z.array(z.string().min(1)).optional(),
      }),
    )
    .optional(),
  poll: z
    .strictObject({
      interval: z
        .number()
        .int()
        .min(
          MIN_POLL_MS,
          `must be at least ${String(MIN_POLL_MS)} milliseconds: are.na asks not to be polled hard`,
        )
        .optional(),
    })
    .optional(),
  log: logSection,
});

export function parseConfig(source: string, from: string): RelayConfig {
  const file = parseFile(source, from, fileSchema, "an arena relay config");
  const channels = file.channel ?? [];
  if (channels.length === 0) {
    throw new Error(`${from} configures no [[channel]] to watch`);
  }

  const sources = new Set<string>();
  const handles = new Set<string>();
  for (const channel of channels) {
    // Two channels under one source would merge two channels' blocks into
    // one identity.
    if (sources.has(channel.source)) {
      throw new Error(
        `${from}: source "${channel.source}" is configured for more than one channel`,
      );
    }
    sources.add(channel.source);

    if (handles.has(channel.handle)) {
      throw new Error(
        `${from}: channel "${channel.handle}" is configured more than once`,
      );
    }
    handles.add(channel.handle);
  }

  return {
    pool: poolOf(file.pool, from),
    arena: {
      token: readSecretKeys(file.arena, `${from}: the arena token`),
      hashtags: file.arena.hashtags ?? false,
    },
    channels: channels.map((channel) => ({
      handle: channel.handle,
      source: channel.source,
      tags: channel.tags ?? [],
    })),
    poll: { intervalMs: file.poll?.interval ?? DEFAULT_POLL_MS },
    log: logOf(file.log),
  };
}

export function loadConfig(given?: string): RelayConfig {
  const path = configPath(
    given,
    "NOTEMAP_RELAY_ARENA_CONFIG",
    "relay-arena.toml",
  );
  return withLogLevel(
    parseConfig(readConfigFile(path), path),
    LOG_LEVEL_VARIABLE,
    process.env,
  );
}
