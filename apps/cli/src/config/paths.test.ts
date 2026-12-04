import { describe, expect, it } from "vitest";

import { configFile, dataDirectory, expanded, type Place } from "./paths";

const linux = (env: Place["env"] = {}): Place => ({
  env,
  home: "/home/someone",
  platform: "linux",
});

describe("where the command line keeps things", () => {
  it("reads its config from the XDG config directory, or ~/.config", () => {
    expect(configFile(linux())).toBe("/home/someone/.config/notemap/cli.json");
    expect(configFile(linux({ XDG_CONFIG_HOME: "/x" }))).toBe(
      "/x/notemap/cli.json",
    );
  });

  it("keeps its store in the XDG data directory, or ~/.local/share, apart from a daemon's", () => {
    expect(dataDirectory(linux())).toBe(
      "/home/someone/.local/share/notemap/cli",
    );
    expect(dataDirectory(linux({ XDG_DATA_HOME: "/d" }))).toBe(
      "/d/notemap/cli",
    );
  });

  it("keeps it in Application Support on a Mac", () => {
    expect(dataDirectory({ ...linux(), platform: "darwin" })).toBe(
      "/home/someone/Library/Application Support/notemap/cli",
    );
  });

  it("keeps it where NOTEMAP_DATA says, before anything else", () => {
    expect(
      dataDirectory(linux({ NOTEMAP_DATA: "~/pool", XDG_DATA_HOME: "/d" })),
    ).toBe("/home/someone/pool");
  });

  it("takes an empty variable as unset", () => {
    expect(dataDirectory(linux({ XDG_DATA_HOME: "" }))).toBe(
      "/home/someone/.local/share/notemap/cli",
    );
  });

  it("reads ~/ as home and leaves any other path alone", () => {
    expect(expanded("~/a", "/h")).toBe("/h/a");
    expect(expanded("~", "/h")).toBe("/h");
    expect(expanded("/abs/~/a", "/h")).toBe("/abs/~/a");
    expect(expanded("~other/a", "/h")).toBe("~other/a");
  });
});
