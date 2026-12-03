import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { capture, drain, live } from "@notemap/cli/commands";
import { afterEach, describe, expect, it } from "vitest";

import { daemons } from "./harness/index.ts";

const daemon = daemons();

type Slice = {
  values: {
    id: string;
    source: string;
    tags: { name: string }[];
    payload: { assets: unknown[] };
  }[];
};

const directories: string[] = [];

afterEach(() => {
  for (const one of directories.splice(0))
    rmSync(one, { recursive: true, force: true });
});

/** The command line as it runs on a machine, over its own store and config, saying nothing. */
function commandLine(url: string) {
  const home = mkdtempSync(join(tmpdir(), "notemap-cli-home-"));
  directories.push(home);
  const err: string[] = [];
  const context = live(
    {
      env: {
        NOTEMAP_DATA: join(home, "data"),
        NOTEMAP_URL: url,
        XDG_CONFIG_HOME: join(home, "config"),
      },
      home,
      platform: process.platform,
    },
    false,
    { out: () => undefined, err: (line) => err.push(line) },
  );
  return { context, home, err };
}

async function feed(url: string): Promise<Slice["values"]> {
  return ((await (await fetch(`${url}/v1/feed`)).json()) as Slice).values;
}

describe("the command line", () => {
  it("holds a capture while the daemon is gone, and a drain lands it whole once it is back", async () => {
    const running = await daemon();
    const { url, world } = running;
    await running.stop();
    const { context, home } = commandLine(url);
    const picture = join(home, "shot.png");
    writeFileSync(picture, new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

    expect(
      await capture(["offline", "-t", "a,b", "-f", picture], context),
    ).toBe(0);
    expect(await drain([], context)).toBe(3);

    const again = await daemon(world);
    expect(await drain([], context)).toBe(0);

    const [item] = await feed(again.url);
    expect(item?.source).toBe("cli");
    expect(item?.tags.map((tag) => tag.name).sort()).toEqual(["a", "b"]);
    expect(item?.payload.assets).toHaveLength(1);
  });

  it("waits for the daemon to have a capture when asked to", async () => {
    const { url } = await daemon();
    const { context, err } = commandLine(url);

    expect(await capture(["waited", "for", "--wait"], context)).toBe(0);

    expect(err).toEqual(["Sent — waited for"]);
    expect(await feed(url)).toHaveLength(1);
  });
});
