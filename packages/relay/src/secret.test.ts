import { mkdtempSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { readSecret, readSecretKeys } from "./secret";

const held = new Set<string>();

afterEach(() => {
  for (const name of held) delete process.env[name];
  held.clear();
});

function set(name: string, value: string): void {
  process.env[name] = value;
  held.add(name);
}

describe("where a section says its token is", () => {
  it("takes a file, with `~` as the shell has it, or an environment variable", () => {
    expect(readSecretKeys({ tokenFile: "~/token" }, "the pool token")).toEqual({
      file: join(homedir(), "token"),
    });
    expect(
      readSecretKeys({ tokenEnv: "POOL_TOKEN" }, "the pool token"),
    ).toEqual({ env: "POOL_TOKEN" });
  });

  it("refuses a token written into the file itself", () => {
    expect(() =>
      readSecretKeys({ token: "abc", tokenEnv: "P" }, "relay.toml: the token"),
    ).toThrow(/relay.toml: the token sets token inline/);
  });

  it("refuses both a file and an environment variable, and neither", () => {
    expect(() =>
      readSecretKeys({ tokenFile: "/a", tokenEnv: "B" }, "the token"),
    ).toThrow(/exactly one of tokenFile and tokenEnv/);
    expect(() => readSecretKeys({}, "the token")).toThrow(
      /exactly one of tokenFile and tokenEnv/,
    );
  });
});

describe("reading a secret", () => {
  it("takes the file's contents, without the newline an editor leaves", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-"));
    const file = join(directory, "token");
    writeFileSync(file, "sekrit\n", "utf8");

    expect(readSecret({ file }, "the pool token")).toBe("sekrit");
  });

  it("says which file it could not read, rather than what fs calls it", () => {
    expect(() =>
      readSecret({ file: "/nowhere/token" }, "the pool token"),
    ).toThrow(/the pool token cannot be read from \/nowhere\/token/);
  });

  it("refuses an empty file", () => {
    const directory = mkdtempSync(join(tmpdir(), "relay-"));
    const file = join(directory, "token");
    writeFileSync(file, "\n", "utf8");

    expect(() => readSecret({ file }, "the pool token")).toThrow(
      /which is empty/,
    );
  });

  it("takes an environment variable, and says so when it is not set", () => {
    set("POOL_TOKEN", "from-the-env");
    expect(readSecret({ env: "POOL_TOKEN" }, "the pool token")).toBe(
      "from-the-env",
    );

    expect(() => readSecret({ env: "NOT_SET" }, "the pool token")).toThrow(
      /read from NOT_SET, which is not set/,
    );
  });
});
