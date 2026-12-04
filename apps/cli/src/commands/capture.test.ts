import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { json, mockTransport, routeOf } from "@notemap/client/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EXIT, UsageError } from "#system/exit";

import { capture } from "./capture";
import { CAPTURE, standIn, taking, UPLOAD } from "./stand-in";

let directory = "";

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "notemap-cli-"));
});

afterEach(() => rm(directory, { recursive: true, force: true }));

function unreachable() {
  const transport = taking();
  transport.unreachable(true);
  return transport;
}

describe("capture", () => {
  it("holds the words, the tags and the file in one operation, says the id and exits", async () => {
    const path = join(directory, "shot.png");
    await writeFile(path, "bytes");
    const { context, out, err, store, opened } = standIn(unreachable());

    const code = await capture(
      ["buy", "milk", "-t", "a,b", "-f", path],
      context,
    );

    expect(code).toBe(EXIT.done);
    const [held] = await store.readOutbox();
    expect(held?.operation).toMatchObject({
      kind: "capture",
      envelope: {
        source: "cli",
        tags: ["a", "b"],
        payload: { content: { text: "buy milk" } },
      },
    });
    expect(out).toEqual([
      held?.operation.kind === "capture" ? held.operation.envelope.id : "",
    ]);
    expect(err).toEqual(["Held — buy milk"]);
    // Opened with nowhere to send to: a capture waits on nothing.
    expect(opened).toEqual([{}]);
  });

  it("reads the words from standard input where it was given none down a pipe", async () => {
    const { context, store } = standIn(unreachable(), {
      stdin: { isTerminal: false, read: () => Promise.resolve("piped\n") },
    });

    await capture([], context);

    const [held] = await store.readOutbox();
    expect(held?.operation).toMatchObject({
      envelope: { payload: { content: { text: "piped" } } },
    });
  });

  it("attaches the clipboard's picture", async () => {
    const picture = new File(["png"], "clipboard.png", { type: "image/png" });
    const { context, err, store } = standIn(unreachable(), {
      clipboard: () => Promise.resolve(picture),
    });

    expect(await capture(["-c"], context)).toBe(EXIT.done);
    expect(err).toEqual(["Held — clipboard.png"]);
    expect(await store.blobs()).toHaveLength(1);
  });

  it("holds nothing where the clipboard holds no picture", async () => {
    const { context, err, store } = standIn();

    expect(await capture(["words", "-c"], context)).toBe(EXIT.nothing);
    expect(err).toEqual(["There is no picture on the clipboard."]);
    expect(await store.readOutbox()).toEqual([]);
  });

  describe("with -e", () => {
    it("holds what was written in the editor, starting from the words given", async () => {
      const started: string[] = [];
      const { context, err, store } = standIn(unreachable(), {
        edit: (text) => {
          started.push(text);
          return Promise.resolve(`${text}, and then some`);
        },
      });

      expect(await capture(["-e", "half"], context)).toBe(EXIT.done);
      expect(started).toEqual(["half"]);
      expect(err).toEqual(["Held — half, and then some"]);
      expect(await store.readOutbox()).toHaveLength(1);
    });

    it("holds nothing where the editor exited failing", async () => {
      const { context, err, store } = standIn(unreachable(), {
        edit: () => Promise.resolve(undefined),
      });

      expect(await capture(["-e", "half"], context)).toBe(EXIT.nothing);
      expect(err).toEqual([
        "Nothing was captured: the editor exited with an error.",
      ]);
      expect(await store.readOutbox()).toEqual([]);
    });

    it("holds nothing where the editor was left empty", async () => {
      const { context, store } = standIn(unreachable(), {
        edit: () => Promise.resolve("\n"),
      });

      expect(await capture(["-e"], context)).toBe(EXIT.nothing);
      expect(await store.readOutbox()).toEqual([]);
    });
  });

  it("holds nothing where it was given nothing", async () => {
    const { context, out } = standIn();

    expect(await capture(["  "], context)).toBe(EXIT.nothing);
    expect(out).toEqual([]);
  });

  it("holds nothing where a file cannot be read, and says why", async () => {
    const { context, err, store } = standIn();

    const code = await capture(
      ["x", "-f", join(directory, "gone.png")],
      context,
    );

    expect(code).toBe(EXIT.nothing);
    expect(err[0]).toMatch(/^Nothing was captured: .*gone\.png/u);
    expect(await store.readOutbox()).toEqual([]);
  });

  describe("with --wait", () => {
    it("exits once the pool has it", async () => {
      const { context, err, store } = standIn(taking());

      expect(await capture(["x", "--wait"], context)).toBe(EXIT.done);
      expect(err).toEqual(["Sent — x"]);
      expect(await store.readOutbox()).toEqual([]);
    });

    it("says it waits, and exits 3, where the pool does not answer in time", async () => {
      const { context, err } = standIn(unreachable());

      expect(await capture(["x", "--wait"], context, 50)).toBe(EXIT.waiting);
      expect(err).toEqual(["Waiting to send — x"]);
    });

    it("needs somewhere to send to, and holds nothing without it", async () => {
      const { context, store } = standIn(taking(), {
        config: () => Promise.resolve({}),
      });

      await expect(capture(["x", "--wait"], context)).rejects.toThrow(
        UsageError,
      );
      expect(await store.readOutbox()).toEqual([]);
    });

    it("says why the pool refused it", async () => {
      const transport = mockTransport((request) =>
        routeOf(request) === CAPTURE
          ? json(422, { error: { code: "payload-invalid" } })
          : routeOf(request).startsWith(UPLOAD)
            ? json(201, {})
            : json(200, { values: [] }),
      );
      const { context, err } = standIn(transport);

      expect(await capture(["x", "--wait"], context)).toBe(EXIT.nothing);
      expect(err[0]).toMatch(/^Refused — /u);
    });
  });
});
