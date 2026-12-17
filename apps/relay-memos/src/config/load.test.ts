import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadConfig, parseConfig } from "./load";

const MINIMAL = `
[memos]
url = "https://memos.example.com"
tokenFile = "/secrets/memos"

[pool]
tokenEnv = "POOL_TOKEN"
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
  it("defaults the pool, the source and the interval, and keeps both secrets", () => {
    const config = parseConfig(MINIMAL, "relay.toml");

    expect(config).toEqual({
      pool: {
        url: "http://127.0.0.1:4747",
        token: { env: "POOL_TOKEN" },
        source: "memos",
      },
      memos: {
        url: "https://memos.example.com",
        token: { file: "/secrets/memos" },
        hashtags: false,
      },
      poll: { intervalMs: 300_000 },
      log: { level: "info", format: "text" },
    });
  });

  it("reads a foot of tags only where it is asked to", () => {
    expect(parseConfig(MINIMAL, "relay.toml").memos.hashtags).toBe(false);
    expect(
      parseConfig(
        MINIMAL.replace("[memos]", "[memos]\nhashtags = true"),
        "relay.toml",
      ).memos.hashtags,
    ).toBe(true);
  });

  it("drops a trailing slash from both addresses, which every route adds back", () => {
    const config = parseConfig(
      `[memos]
url = "https://memos.example.com/"
tokenFile = "/secrets/memos"

[pool]
url = "http://box:4747/"
tokenEnv = "POOL_TOKEN"
`,
      "relay.toml",
    );

    expect(config.pool.url).toBe("http://box:4747");
    expect(config.memos.url).toBe("https://memos.example.com");
  });

  it("refuses a key it does not know, which in a file this size is a typo", () => {
    expect(() =>
      parseConfig(`${MINIMAL}\n[poll]\ninterval_ms = 1000\n`, "relay.toml"),
    ).toThrow(/is not a memos relay config/);
  });
});

describe("loading the config", () => {
  it("reads the file it is given, and lets the environment turn the level up", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-memos-"));
    const file = join(directory, "relay.toml");
    writeFileSync(file, MINIMAL, "utf8");

    expect(loadConfig(file).log.level).toBe("info");

    set("NOTEMAP_RELAY_MEMOS_LOG_LEVEL", "debug");
    expect(loadConfig(file).log.level).toBe("debug");
  });

  it("is told where the file is by the environment, where no path is given", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-memos-"));
    const file = join(directory, "elsewhere.toml");
    writeFileSync(file, MINIMAL, "utf8");
    set("NOTEMAP_RELAY_MEMOS_CONFIG", file);

    expect(loadConfig().memos.url).toBe("https://memos.example.com");
  });
});
