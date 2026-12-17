import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadConfig, parseConfig } from "./load";

const MINIMAL = `
[arena]
tokenFile = "/secrets/arena"

[pool]
tokenEnv = "POOL_TOKEN"

[[channel]]
handle = "influences"
source = "arena/influences"
`;

const held = new Set<string>();

afterEach(() => {
  for (const name of held) delete process.env[name];
  held.clear();
});

function set(name: string, value: string): void {
  process.env[name] = value;
  held.add(name);
}

describe("the config a relay is pointed with", () => {
  it("defaults the pool url and the interval, and keeps both secrets", () => {
    const config = parseConfig(MINIMAL, "relay.toml");

    expect(config).toEqual({
      pool: { url: "http://127.0.0.1:4747", token: { env: "POOL_TOKEN" } },
      arena: { token: { file: "/secrets/arena" }, hashtags: false },
      channels: [
        { handle: "influences", source: "arena/influences", tags: [] },
      ],
      poll: { intervalMs: 900_000 },
      log: { level: "info", format: "text" },
    });
  });

  it("reads a foot of tags only where it is asked to", () => {
    expect(parseConfig(MINIMAL, "relay.toml").arena.hashtags).toBe(false);
    expect(
      parseConfig(
        MINIMAL.replace("[arena]", "[arena]\nhashtags = true"),
        "relay.toml",
      ).arena.hashtags,
    ).toBe(true);
  });

  it("reads one or more channels, each with its own handle, source and tags", () => {
    const config = parseConfig(
      `${MINIMAL}
[[channel]]
handle = "9530"
source = "arena/adam-curtis"
tags = ["kind/reference"]
`,
      "relay.toml",
    );

    expect(config.channels).toEqual([
      { handle: "influences", source: "arena/influences", tags: [] },
      {
        handle: "9530",
        source: "arena/adam-curtis",
        tags: ["kind/reference"],
      },
    ]);
  });

  it("drops a trailing slash from the pool address, which every route adds back", () => {
    const config = parseConfig(
      `[arena]
tokenFile = "/secrets/arena"

[pool]
url = "http://box:4747/"
tokenEnv = "POOL_TOKEN"

[[channel]]
handle = "influences"
source = "arena/influences"
`,
      "relay.toml",
    );

    expect(config.pool.url).toBe("http://box:4747");
  });

  it("refuses a config with no [[channel]] at all", () => {
    expect(() =>
      parseConfig(
        `[arena]\ntokenFile = "/secrets/arena"\n[pool]\ntokenEnv = "P"\n`,
        "relay.toml",
      ),
    ).toThrow(/configures no \[\[channel\]\] to watch/);
  });

  it("refuses two channels under one source: it would merge their blocks into one identity", () => {
    expect(() =>
      parseConfig(
        `${MINIMAL}
[[channel]]
handle = "another-channel"
source = "arena/influences"
`,
        "relay.toml",
      ),
    ).toThrow(
      /source "arena\/influences" is configured for more than one channel/,
    );
  });

  it("refuses the same handle configured twice", () => {
    expect(() =>
      parseConfig(
        `${MINIMAL}
[[channel]]
handle = "influences"
source = "arena/influences-2"
`,
        "relay.toml",
      ),
    ).toThrow(/channel "influences" is configured more than once/);
  });

  it("refuses both a file and an environment variable, and neither, for the arena token", () => {
    expect(() =>
      parseConfig(
        `[arena]\ntokenFile = "/a"\ntokenEnv = "B"\n[pool]\ntokenEnv = "P"\n[[channel]]\nhandle = "a"\nsource = "s"\n`,
        "relay.toml",
      ),
    ).toThrow(/exactly one of tokenFile and tokenEnv/);

    expect(() =>
      parseConfig(
        `[arena]\n[pool]\ntokenEnv = "P"\n[[channel]]\nhandle = "a"\nsource = "s"\n`,
        "relay.toml",
      ),
    ).toThrow(/exactly one of tokenFile and tokenEnv/);
  });

  it("refuses an interval shorter than five minutes", () => {
    expect(() =>
      parseConfig(`${MINIMAL}\n[poll]\ninterval = 299999\n`, "relay.toml"),
    ).toThrow(/poll.interval: must be at least 300000 milliseconds/);
    expect(
      parseConfig(`${MINIMAL}\n[poll]\ninterval = 300000\n`, "relay.toml").poll,
    ).toEqual({ intervalMs: 300_000 });
  });

  it("refuses a key it does not know, which in a file this size is a typo", () => {
    expect(() =>
      parseConfig(`${MINIMAL}\n[poll]\ninterval_ms = 1000\n`, "relay.toml"),
    ).toThrow(/is not an arena relay config/);
  });

  it("refuses an [arena] url: are.na's address is a constant of the service", () => {
    expect(() =>
      parseConfig(
        `[arena]\nurl = "https://api.are.na"\ntokenFile = "/a"\n[pool]\ntokenEnv = "P"\n[[channel]]\nhandle = "a"\nsource = "s"\n`,
        "relay.toml",
      ),
    ).toThrow(/is not an arena relay config/);
  });
});

describe("loading the config", () => {
  it("reads the file it is given, and lets the environment turn the level up", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-arena-"));
    const file = join(directory, "relay.toml");
    writeFileSync(file, MINIMAL, "utf8");

    expect(loadConfig(file).log.level).toBe("info");

    set("NOTEMAP_RELAY_ARENA_LOG_LEVEL", "debug");
    expect(loadConfig(file).log.level).toBe("debug");
  });

  it("is told where the file is by the environment, where no path is given", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-arena-"));
    const file = join(directory, "elsewhere.toml");
    writeFileSync(file, MINIMAL, "utf8");
    set("NOTEMAP_RELAY_ARENA_CONFIG", file);

    expect(loadConfig().channels).toHaveLength(1);
  });
});
