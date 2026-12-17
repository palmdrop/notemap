import { homedir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import {
  configPath,
  logOf,
  logSection,
  parseFile,
  poolKeys,
  poolOf,
  readConfigFile,
  withLogLevel,
} from "./config";

const held = new Map<string, string | undefined>();

afterEach(() => {
  for (const [name, value] of held) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  held.clear();
});

function set(name: string, value: string | undefined): void {
  if (!held.has(name)) held.set(name, process.env[name]);
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

const schema = z.strictObject({
  pool: z.strictObject(poolKeys).optional(),
  log: logSection,
});

const parse = (source: string) =>
  parseFile(source, "relay.toml", schema, "a test relay config");

describe("a relay's config file", () => {
  it("names the file when it is not TOML at all", () => {
    expect(() => parse("not = = toml")).toThrow(/relay.toml is not valid TOML/);
  });

  it("names the file, what it was meant to be and every key that was wrong", () => {
    expect(() => parse(`[log]\nlevel = "loud"\n[poll]\nx = 1\n`)).toThrow(
      /^relay.toml is not a test relay config: log.level: .*; \(root\): /,
    );
  });

  it("says there is no file where there is none, and how to give one", () => {
    expect(() => readConfigFile("/nowhere/relay.toml")).toThrow(
      "no config at /nowhere/relay.toml. Copy config.example.toml there, or pass --config <path>.",
    );
  });
});

describe("the pool a relay captures into", () => {
  it("defaults the address, and keeps the token's place", () => {
    expect(
      poolOf(parse(`[pool]\ntokenEnv = "P"\n`).pool, "relay.toml"),
    ).toEqual({ url: "http://127.0.0.1:4747", token: { env: "P" } });
  });

  it("drops a trailing slash, which every route adds back", () => {
    const { pool } = parse(
      `[pool]\nurl = "http://box:4747/"\ntokenEnv = "P"\n`,
    );
    expect(poolOf(pool, "relay.toml").url).toBe("http://box:4747");
  });

  it("says which file has no pool token", () => {
    expect(() => poolOf(undefined, "relay.toml")).toThrow(
      "relay.toml: the pool token must set exactly one of tokenFile and tokenEnv",
    );
  });
});

describe("the log a relay writes", () => {
  it("takes a level and a format, and defaults the one that is missing", () => {
    expect(logOf(parse(`[log]\nlevel = "debug"\n`).log)).toEqual({
      level: "debug",
      format: "text",
    });
    expect(logOf(parse(`[log]\nformat = "json"\n`).log)).toEqual({
      level: "info",
      format: "json",
    });
    expect(logOf(undefined)).toEqual({ level: "info", format: "text" });
  });

  it("refuses a level that is not one", () => {
    expect(() => parse(`[log]\nlevel = "loud"\n`)).toThrow(
      /is not a test relay config/,
    );
  });

  it("lets the environment turn the level up, and refuses one it cannot read", () => {
    const config = { log: logOf(undefined), other: 1 };

    expect(withLogLevel(config, "THE_LEVEL", { THE_LEVEL: "debug" })).toEqual({
      log: { level: "debug", format: "text" },
      other: 1,
    });
    expect(withLogLevel(config, "THE_LEVEL", {})).toBe(config);
    expect(() =>
      withLogLevel(config, "THE_LEVEL", { THE_LEVEL: "loud" }),
    ).toThrow(/THE_LEVEL/);
  });
});

describe("where a relay's config is", () => {
  it("is the path given, then the environment's, then the user's config", () => {
    set("THE_CONFIG", "/from/the/env.toml");
    expect(configPath("/given.toml", "THE_CONFIG", "relay.toml")).toBe(
      "/given.toml",
    );
    expect(configPath(undefined, "THE_CONFIG", "relay.toml")).toBe(
      "/from/the/env.toml",
    );

    set("THE_CONFIG", undefined);
    set("XDG_CONFIG_HOME", "/xdg");
    expect(configPath(undefined, "THE_CONFIG", "relay.toml")).toBe(
      "/xdg/notemap/relay.toml",
    );

    set("XDG_CONFIG_HOME", "relative");
    expect(configPath(undefined, "THE_CONFIG", "relay.toml")).toBe(
      join(homedir(), ".config", "notemap", "relay.toml"),
    );
  });
});
