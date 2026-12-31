import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYLOAD_TYPES, POOL_SETTINGS } from "@notemap/core";

import {
  cookieOptionsFor,
  reachedElsewhere,
  defaultAssetRoot,
  defaultAuthPath,
  defaultConfigPath,
  defaultPoolPath,
  loadConfig,
  parseConfig,
  withEnvironment,
} from "./load";

const EXAMPLE = fileURLToPath(
  new URL("../../config.example.toml", import.meta.url),
);

/** The file the compose files mount, which is a deployment rather than an example. */
const CONTAINER = fileURLToPath(
  new URL("../../../../docker/compose/config.toml", import.meta.url),
);

const parse = (source: string) => parseConfig(source, "test.toml").config;

/** What the daemon ignored, which is a warning rather than a refusal. */
const ignored = (source: string) => parseConfig(source, "test.toml").warnings;

describe("the example config", () => {
  it("is a config this daemon can load", () => {
    const config = parse(readFileSync(EXAMPLE, "utf8"));

    expect(config.port).toBe(4747);
    expect(config.pool).toBe(
      join(homedir(), ".local/share/notemap/state/notemap.db"),
    );
    expect(config.auth).toBe(
      join(homedir(), ".local/share/notemap/state/auth.db"),
    );
    expect(config.mirror).toEqual({
      root: join(homedir(), ".local/share/notemap/pool-mirror"),
      pollIntervalMs: 1000,
      leaseForMs: 60_000,
      batch: 16,
    });
    expect(config.assets).toEqual({
      root: join(homedir(), ".local/share/notemap/assets"),
      maxUploadBytes: 268_435_456,
    });
    expect(config.sweep).toEqual({
      intervalMs: 3_600_000,
      reclaimIntervalMs: 86_400_000,
    });
    expect(config.delivery).toEqual({
      pollIntervalMs: 5_000,
      leaseForMs: 300_000,
      batch: 4,
    });
    expect(config.poolConfig.sweep).toEqual({ grace: 86_400_000 });
    expect(config.poolConfig.payloadTypes).toBe(PAYLOAD_TYPES);
  });
});

describe("the container config", () => {
  it("is a config this daemon can load", () => {
    const { config, warnings } = parseConfig(
      readFileSync(CONTAINER, "utf8"),
      "container.toml",
    );

    expect(warnings).toEqual([]);
    expect(config.port).toBe(4747);
    // Every interface: a container that binds loopback is reachable from nothing.
    expect(config.host).toBe("0.0.0.0");
    expect(config.pool).toBe("/var/lib/notemap/state/notemap.db");
    expect(config.auth).toBe("/var/lib/notemap/state/auth.db");
    expect(config.mirror?.root).toBe("/var/lib/notemap/pool-mirror");
    expect(config.assets.root).toBe("/var/lib/notemap/assets");
    expect(config.delivery).toEqual({
      pollIntervalMs: 5_000,
      leaseForMs: 300_000,
      batch: 4,
    });
    expect(config.poolConfig.payloadTypes).toBe(PAYLOAD_TYPES);
  });

  /**
   * The pool, the mirror and the assets are one backup unit, so one volume holds
   * all three. The auth database is not part of that unit and is here for a
   * different reason: off the volume, every restart is a daemon nobody has a
   * password for.
   */
  it("keeps every path it writes under the volume", () => {
    const { config } = parseConfig(
      readFileSync(CONTAINER, "utf8"),
      "container.toml",
    );

    for (const path of [
      config.pool,
      config.auth,
      config.mirror?.root,
      config.assets.root,
    ]) {
      expect(path).toMatch(/^\/var\/lib\/notemap\//);
    }
  });

  it("declares no destinations, which are pool state rather than config", () => {
    expect(readFileSync(CONTAINER, "utf8")).not.toMatch(
      /^\[\[destinations\]\]/m,
    );
  });
});

describe("what a config may leave out", () => {
  it("defaults the pool path, the port and every list", () => {
    const config = parse("");

    expect(config.port).toBe(4747);
    expect(config.pool).toBe(defaultPoolPath());
    expect(config.auth).toBe(defaultAuthPath());
    // No mirror table is the mirror off, rather than one at a guessed path.
    expect(config.mirror).toBeUndefined();
    // Assets are not optional, so their absence is a default rather than an off switch.
    expect(config.assets.root).toBe(defaultAssetRoot());
    expect(config.poolConfig).toMatchObject({
      payloadTypes: PAYLOAD_TYPES,
      retry: { maxAttempts: 5 },
    });
  });

  it("fsyncs every commit where the file says nothing about it", () => {
    expect(parse("").synchronous).toBe("full");
  });

  it("takes the payload types from core rather than from the file", () => {
    expect(parse("").poolConfig.payloadTypes).toBe(PAYLOAD_TYPES);
    expect(PAYLOAD_TYPES.map((type) => type.name)).toEqual(["note"]);
  });

  it("takes the pool settings from core rather than from the file", () => {
    expect(parse("").poolConfig.poolSettings).toBe(POOL_SETTINGS);
    expect(POOL_SETTINGS.map((setting) => setting.name)).toEqual([
      "unfurl",
      "keys",
    ]);
  });
});

describe("how hard a commit is written down", () => {
  it("takes the word from the file", () => {
    expect(parse('[daemon]\nsynchronous = "normal"').synchronous).toBe(
      "normal",
    );
  });

  it("refuses a word the pragma has no meaning for", () => {
    expect(() => parse('[daemon]\nsynchronous = "sometimes"')).toThrow(
      /daemon\.synchronous/,
    );
  });
});

describe("how often the sweep and the reclaim run", () => {
  it("takes each interval from the file", () => {
    expect(parse("[sweep]\ninterval = 60000\nreclaim = 600000").sweep).toEqual({
      intervalMs: 60_000,
      reclaimIntervalMs: 600_000,
    });
  });

  it("refuses a reclaim interval that is not a positive whole number", () => {
    expect(() => parse("[sweep]\nreclaim = 0")).toThrow(/sweep\.reclaim/);
  });
});

describe("how long a decision waits before its delivery", () => {
  it("waits ten seconds for a trigger tag and five for a decision by hand", () => {
    const { poolConfig } = parse("");
    expect(poolConfig.triggerWindow).toBe(10_000);
    expect(poolConfig.undoWindow).toBe(5_000);
  });

  it("takes each window from the file", () => {
    const { poolConfig } = parse(
      "[routing]\ntriggerWindow = 30000\nundoWindow = 0",
    );
    expect(poolConfig.triggerWindow).toBe(30_000);
    expect(poolConfig.undoWindow).toBe(0);
  });

  it("refuses a window that is not a whole number of milliseconds", () => {
    expect(() => parse("[routing]\nundoWindow = -1")).toThrow(
      /routing\.undoWindow/,
    );
  });
});

describe("how the daemon logs", () => {
  it("says what happened, as text, unless told otherwise", () => {
    expect(parse("").log).toEqual({ level: "info", format: "text" });
  });

  it("takes a level and a format from the file", () => {
    expect(parse('[log]\nlevel = "debug"\nformat = "json"').log).toEqual({
      level: "debug",
      format: "json",
    });
  });

  it("refuses a level or a format it has no name for", () => {
    expect(() => parse('[log]\nlevel = "verbose"')).toThrow(/log\.level/);
    expect(() => parse('[log]\nformat = "xml"')).toThrow(/log\.format/);
  });

  it("lets the environment turn the level up or down, and nothing else", () => {
    const loaded = parseConfig('[log]\nformat = "json"', "test.toml");

    expect(
      withEnvironment(loaded, { NOTEMAP_LOG_LEVEL: "debug" }).config.log,
    ).toEqual({
      level: "debug",
      format: "json",
    });
    expect(withEnvironment(loaded, {})).toBe(loaded);
    expect(withEnvironment(loaded, { NOTEMAP_LOG_LEVEL: "" })).toBe(loaded);
  });

  it("refuses an environment level it has no name for, like a file value", () => {
    const loaded = parseConfig("", "test.toml");

    expect(() =>
      withEnvironment(loaded, { NOTEMAP_LOG_LEVEL: "loud" }),
    ).toThrow(/NOTEMAP_LOG_LEVEL/);
  });
});

describe("the zone a capture with no offset is read in", () => {
  it("is the one the config names", () => {
    const config = parse(`[capture]\nzone = "Pacific/Auckland"`);

    expect(config.poolConfig.zone).toBe("Pacific/Auckland");
  });

  it("falls back to this host's own, and never to a silent UTC", () => {
    const config = parse("");

    expect(config.poolConfig.zone).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });

  it("refuses a zone no one has heard of, rather than a date read wrong weeks later", () => {
    expect(() => parse(`[capture]\nzone = "Europe/Nowhere"`)).toThrow(
      /not an IANA time zone/,
    );
  });
});

/**
 * An upgrade or a downgrade must never leave the daemon unable to start over a
 * block it does not know, and a stale `[[destinations]]` is now exactly that:
 * destinations moved into the pool, and this file no longer describes them.
 */
describe("a key this daemon does not know", () => {
  it("is ignored, and named so a person can find it", () => {
    const source = `
      [[destinations]]
      id = "vault"
      kind = "filesystem"
      root = "~/notes"
    `;

    expect(ignored(source)).toEqual(["destinations"]);
    expect(parse(source).port).toBe(4747);
  });

  it("names it by its whole path, table and all", () => {
    expect(ignored(`[daemon]\nprot = 4747`)).toEqual(["daemon.prot"]);
    expect(ignored(`[mirror]\nroot = "/tmp/m"\nsweep = 1`)).toEqual([
      "mirror.sweep",
    ]);
  });

  /**
   * Nothing inside an account is this file's to know: what a kind needs beyond
   * a kind and a name is checked against that kind's schema, which never sees a
   * key stripped here.
   */
  it("keeps what it does not know inside an account, which is all of it", () => {
    expect(
      ignored(
        `[[accounts]]\nkind = "webdav"\nname = "n"\nbaseUrl = "http://x"\nusername = "u"\npasswordEnv = "P"`,
      ),
    ).toEqual([]);
  });

  it("names every one of them, rather than stopping at the first", () => {
    expect(ignored(`[daemon]\nprot = 1\nhostname = "x"`)).toEqual([
      "daemon.prot",
      "daemon.hostname",
    ]);
  });

  it("names a whole block it does not hold, rather than each key in one", () => {
    expect(ignored(`[[sources]]\nid = "web"\nautoRequest = []`)).toEqual([
      "sources",
    ]);
    expect(ignored(`[[payloadTypes]]\nname = "note"`)).toEqual([
      "payloadTypes",
    ]);
    expect(ignored(`[[enrichments]]\nname = "transcribe"`)).toEqual([
      "enrichments",
    ]);
  });

  it("says nothing about a file it understood entirely", () => {
    expect(ignored(readFileSync(EXAMPLE, "utf8"))).toEqual([]);
  });
});

describe("a config the daemon will not run on", () => {
  it("names the file when it is not TOML", () => {
    expect(() => parse("[daemon")).toThrow(/test\.toml is not valid TOML/);
  });

  /** Dropping it silently would leave a daemon that does not match the file. */
  it("still refuses a key it knows whose value it cannot honour", () => {
    expect(() => parse(`[daemon]\nport = "4747"`)).toThrow(/port/);
  });

  it("refuses that value even where an unknown key sits beside it", () => {
    expect(() => parse(`[daemon]\nprot = 1\nport = 70000`)).toThrow(/port/);
  });

  it("refuses a port that is not one", () => {
    expect(() => parse(`[daemon]\nport = 70000`)).toThrow(/port/);
  });
});

describe("where the daemon looks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults the mirror's cadence but never its root", () => {
    const config = parse('[mirror]\nroot = "/tmp/pool-mirror"\n');

    expect(config.mirror).toEqual({
      root: "/tmp/pool-mirror",
      pollIntervalMs: 1000,
      leaseForMs: 60_000,
      batch: 16,
    });
  });

  it("refuses a mirror table with no root, rather than guessing one", () => {
    expect(() => parse("[mirror]\npollInterval = 500\n")).toThrow(/root/);
  });

  /**
   * `docker compose exec` inherits the image's environment but not its `CMD`,
   * so the variable is what lets a command find the config the daemon is on.
   */
  it("takes the config path from NOTEMAP_CONFIG", () => {
    const directory = mkdtempSync(join(tmpdir(), "notemap-env-"));
    const path = join(directory, "config.toml");
    writeFileSync(path, "[daemon]\nport = 4848\n", "utf8");

    try {
      vi.stubEnv("NOTEMAP_CONFIG", path);

      expect(loadConfig().config.port).toBe(4848);
      // An explicit path outranks it, so a command may name another daemon's.
      expect(() => loadConfig("/nowhere/config.toml")).toThrow(/no config at/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("ignores an empty NOTEMAP_CONFIG, which names nothing", () => {
    vi.stubEnv("XDG_CONFIG_HOME", "/xdg/config");
    vi.stubEnv("NOTEMAP_CONFIG", "");

    // The default, rather than an attempt to read a file called "".
    expect(() => loadConfig()).toThrow(/\/xdg\/config\/notemap\/config.toml/);
  });

  it("follows the XDG variables when they are set", () => {
    vi.stubEnv("XDG_CONFIG_HOME", "/xdg/config");
    vi.stubEnv("XDG_DATA_HOME", "/xdg/data");

    expect(defaultConfigPath()).toBe("/xdg/config/notemap/config.toml");
    expect(defaultPoolPath()).toBe("/xdg/data/notemap/state/notemap.db");
    expect(defaultAuthPath()).toBe("/xdg/data/notemap/state/auth.db");
  });

  it("falls back to the standard directories when they are not", () => {
    vi.stubEnv("XDG_CONFIG_HOME", "");
    vi.stubEnv("XDG_DATA_HOME", "");

    expect(defaultConfigPath()).toBe(
      join(homedir(), ".config/notemap/config.toml"),
    );
    expect(defaultPoolPath()).toBe(
      join(homedir(), ".local/share/notemap/state/notemap.db"),
    );
    expect(defaultAuthPath()).toBe(
      join(homedir(), ".local/share/notemap/state/auth.db"),
    );
  });

  it("ignores an XDG variable that is not an absolute path, as the spec says to", () => {
    vi.stubEnv("XDG_CONFIG_HOME", "relative/config");

    expect(defaultConfigPath()).toBe(
      join(homedir(), ".config/notemap/config.toml"),
    );
  });
});

describe("where the daemon says it is reachable", () => {
  it("takes a loopback daemon without an origin, as it always has", () => {
    expect(parse(`[daemon]\nhost = "127.0.0.1"`).origin).toBeUndefined();
    expect(parse("").origin).toBeUndefined();
  });

  it("refuses to bind beyond loopback without one", () => {
    // Every interface is the accidental exposure: nothing else in the file says
    // whether a session cookie may cross the network in the clear.
    for (const host of ["0.0.0.0", "::", "192.168.1.10"]) {
      expect(() => parse(`[daemon]\nhost = "${host}"`), host).toThrow(
        "daemon.origin",
      );
    }
  });

  it("takes the same daemon once it says where it is", () => {
    expect(
      parse(`[daemon]\nhost = "0.0.0.0"\norigin = "https://notes.example.com"`)
        .origin,
    ).toBe("https://notes.example.com");
  });

  it("refuses an origin that is not a URL", () => {
    expect(() => parse(`[daemon]\norigin = "notes.example.com"`)).toThrow();
  });
});

describe("whether a request arrived where the cookie rules were decided", () => {
  it("says nothing of loopback where no origin was configured", () => {
    expect(reachedElsewhere("127.0.0.1:4747", undefined)).toBe(false);
    expect(reachedElsewhere("localhost:4747", undefined)).toBe(false);
    expect(reachedElsewhere("[::1]:4747", undefined)).toBe(false);
  });

  /**
   * The bind address cannot answer this: a tunnel puts a name in front of a
   * daemon on `127.0.0.1`, and nothing else notices the browser is elsewhere.
   */
  it("notices a name in front of a daemon that configured no origin", () => {
    expect(reachedElsewhere("notemap.internal:4747", undefined)).toBe(true);
    expect(reachedElsewhere("192.168.1.10:4747", undefined)).toBe(true);
  });

  it("holds a configured origin against what arrived, port and scheme aside", () => {
    const origin = "http://notemap.internal:4747";

    expect(reachedElsewhere("notemap.internal:4747", origin)).toBe(false);
    expect(reachedElsewhere("notemap.internal:9999", origin)).toBe(false);
    expect(reachedElsewhere("localhost:4747", origin)).toBe(true);
  });

  it("says nothing about a request that carried no host at all", () => {
    expect(reachedElsewhere(undefined, undefined)).toBe(false);
  });
});

describe("what an origin decides about the session cookie", () => {
  it("asks for both of an origin reached over TLS", () => {
    expect(cookieOptionsFor("https://notes.example.com")).toEqual({
      secure: true,
      prefixed: true,
    });
  });

  it("keeps Secure on loopback, which a browser trusts whatever the scheme", () => {
    expect(cookieOptionsFor("http://localhost:4747").secure).toBe(true);
    expect(cookieOptionsFor("http://127.0.0.1:4747").secure).toBe(true);
    expect(cookieOptionsFor(undefined).secure).toBe(true);
  });

  /**
   * The prefix is Chromium's to reject, and it rejects it over `http:` whatever
   * the host — so a loopback daemon that took it would sign nobody in at all.
   */
  it("drops the prefix everywhere but TLS, loopback included", () => {
    expect(cookieOptionsFor("http://localhost:4747").prefixed).toBe(false);
    expect(cookieOptionsFor("http://127.0.0.1:4747").prefixed).toBe(false);
    expect(cookieOptionsFor(undefined).prefixed).toBe(false);
  });

  it("gives Secure up only where plain HTTP crosses a network", () => {
    expect(cookieOptionsFor("http://notes.example.com").secure).toBe(false);
    expect(cookieOptionsFor("http://192.168.1.10:4747").secure).toBe(false);
  });
});
