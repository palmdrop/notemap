import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { parse as parseToml } from "smol-toml";
import { z } from "zod";

import {
  DEFAULT_LOG,
  LOG_FORMATS,
  LOG_LEVELS,
  levelFrom,
  type LogConfig,
} from "@notemap/log";

import { readSecretKeys, secretKeys, type Secret } from "./secret";

export const DEFAULT_POOL_URL = "http://127.0.0.1:4747";

/** What every relay is told about the pool it captures into. */
export type PoolConfig = {
  /** The daemon's base URL, without a trailing slash. */
  readonly url: string;
  readonly token: Secret;
};

/** The keys every relay's `[pool]` takes; a relay may add its own. */
export const poolKeys = {
  url: z.string().url().optional(),
  ...secretKeys,
};

export const logSection = z
  .strictObject({
    level: z.enum(LOG_LEVELS).optional(),
    format: z.enum(LOG_FORMATS).optional(),
  })
  .optional();

type PoolSection = z.infer<z.ZodObject<typeof poolKeys>>;

export function poolOf(
  pool: PoolSection | undefined,
  from: string,
): PoolConfig {
  return {
    url: (pool?.url ?? DEFAULT_POOL_URL).replace(/\/+$/, ""),
    token: readSecretKeys(pool ?? {}, `${from}: the pool token`),
  };
}

export function logOf(log: z.infer<typeof logSection>): LogConfig {
  return {
    level: log?.level ?? DEFAULT_LOG.level,
    format: log?.format ?? DEFAULT_LOG.format,
  };
}

/**
 * The file parsed as TOML and checked against `schema`, or an error naming the
 * file and every key that was wrong. `what` is what the file was meant to be.
 */
export function parseFile<Schema extends z.ZodType>(
  source: string,
  from: string,
  schema: Schema,
  what: string,
): z.infer<Schema> {
  let raw: unknown;
  try {
    raw = parseToml(source);
  } catch (cause) {
    throw new Error(`${from} is not valid TOML: ${String(cause)}`, { cause });
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const where = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`${from} is not ${what}: ${where}`);
  }
  return parsed.data;
}

/**
 * The one setting the environment may override: a container is easier to turn
 * up to `debug` from its compose file than by editing the config inside it.
 */
export function withLogLevel<Config extends { readonly log: LogConfig }>(
  config: Config,
  variable: string,
  env: NodeJS.ProcessEnv,
): Config {
  const level = levelFrom(variable, env);
  return level === undefined
    ? config
    : { ...config, log: { ...config.log, level } };
}

/** Where a relay's config is: the path it was given, then `variable`, then `filename` in the user's config. */
export function configPath(
  given: string | undefined,
  variable: string,
  filename: string,
): string {
  return given ?? (process.env[variable] || defaultConfigPath(filename));
}

function defaultConfigPath(filename: string): string {
  const configured = process.env["XDG_CONFIG_HOME"];
  return join(
    configured && configured.startsWith("/")
      ? configured
      : join(homedir(), ".config"),
    "notemap",
    filename,
  );
}

export function readConfigFile(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch (cause) {
    throw new Error(
      `no config at ${path}. Copy config.example.toml there, or pass --config <path>.`,
      { cause },
    );
  }
}
