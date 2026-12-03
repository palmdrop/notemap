import { describe, expect, it } from "vitest";

import { UsageError } from "#system/exit";

import { configured } from "./config";
import type { Place } from "./paths";

const place = (env: Place["env"] = {}): Place => ({
  env,
  home: "/h",
  platform: "linux",
});

const files =
  (held: Record<string, string>) =>
  (path: string): Promise<string | undefined> =>
    Promise.resolve(held[path]);

const CONFIG = "/h/.config/notemap/cli.json";

describe("the configuration", () => {
  it("is empty where there is no file and no environment", async () => {
    expect(await configured(place(), files({}))).toEqual({});
  });

  it("reads the url and the token file, ~/ and all", async () => {
    const read = files({
      [CONFIG]: JSON.stringify({
        url: "https://pool.example/",
        tokenFile: "~/token",
      }),
      "/h/token": "secret\n",
    });

    expect(await configured(place(), read)).toEqual({
      url: "https://pool.example",
      token: "secret",
    });
  });

  it("takes the environment over the file, without reading the token file", async () => {
    const read = files({
      [CONFIG]: JSON.stringify({ url: "https://file", tokenFile: "/missing" }),
    });

    expect(
      await configured(
        place({ NOTEMAP_URL: "https://env", NOTEMAP_TOKEN: "t" }),
        read,
      ),
    ).toEqual({ url: "https://env", token: "t" });
  });

  it("reads the picker, and says one it does not know", async () => {
    const picking = (picker: string) =>
      configured(place(), files({ [CONFIG]: JSON.stringify({ picker }) }));

    expect(await picking("ranger")).toEqual({ picker: "ranger" });
    await expect(picking("mc")).rejects.toThrow(
      "is one of dialog, ranger, yazi, lf, nnn",
    );
  });

  it("says a token file that is not there", async () => {
    const read = files({ [CONFIG]: JSON.stringify({ tokenFile: "/missing" }) });

    await expect(configured(place(), read)).rejects.toThrow(UsageError);
  });

  it("says a file that is not a JSON object, naming it", async () => {
    await expect(
      configured(place(), files({ [CONFIG]: "[1]" })),
    ).rejects.toThrow(CONFIG);
    await expect(configured(place(), files({ [CONFIG]: "{" }))).rejects.toThrow(
      UsageError,
    );
  });
});
