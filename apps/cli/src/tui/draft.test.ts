import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { drafts, EMPTY } from "./draft";

let directory = "";
let shelfAt = "";

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "notemap-draft-"));
  shelfAt = join(directory, "store", "draft");
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

const nothingGone = { ...EMPTY, gone: [] };

describe("the draft", () => {
  it("is kept and read back, beside a store not yet made", () => {
    const shelf = drafts(shelfAt);
    const file = join(directory, "a.pdf");
    writeFileSync(file, "pdf");

    shelf.keep({ text: "half a thought", tags: ["later"], files: [file] });

    expect(shelf.read()).toEqual({
      text: "half a thought",
      tags: ["later"],
      files: [file],
      gone: [],
    });
  });

  it("is empty where none was kept, or one cannot be read", () => {
    expect(drafts(shelfAt).read()).toEqual(nothingGone);

    mkdirSync(shelfAt, { recursive: true });
    writeFileSync(join(shelfAt, "draft.json"), "{ not json");
    expect(drafts(shelfAt).read()).toEqual(nothingGone);
  });

  it("reads one kept before it held files", () => {
    mkdirSync(shelfAt, { recursive: true });
    writeFileSync(
      join(shelfAt, "draft.json"),
      JSON.stringify({ text: "x", tags: [] }),
    );

    expect(drafts(shelfAt).read()).toEqual({ ...nothingGone, text: "x" });
  });

  it("opens without the files that have gone since, and names them", () => {
    const shelf = drafts(shelfAt);
    const here = join(directory, "here.png");
    const gone = join(directory, "gone.png");
    writeFileSync(here, "png");
    shelf.keep({ text: "", tags: [], files: [here, gone] });

    expect(shelf.read()).toMatchObject({ files: [here], gone: [gone] });
  });

  it("is let go of once there is nothing in it", () => {
    const shelf = drafts(shelfAt);
    shelf.keep({ text: "x", tags: [], files: [] });

    shelf.keep({ text: "  ", tags: [], files: [] });

    expect(shelf.read()).toEqual(nothingGone);
    expect(existsSync(shelfAt)).toBe(false);
  });

  describe("a picture from the clipboard", () => {
    const picture = () =>
      new File(["png"], "clipboard-1.png", { type: "image/png" });

    it("is held beside it, and opened again as a file", async () => {
      const shelf = drafts(shelfAt);

      const held = await shelf.hold(picture());
      shelf.keep({ text: "", tags: [], files: [held] });

      expect(shelf.read().files).toEqual([held]);
    });

    it("is let go of once the draft no longer names it", async () => {
      const shelf = drafts(shelfAt);
      const held = await shelf.hold(picture());
      shelf.keep({ text: "", tags: [], files: [held] });

      shelf.keep({ text: "words", tags: [], files: [] });

      expect(readdirSync(shelfAt)).toEqual(["draft.json"]);
    });

    it("is let go of by the box that opens the draft again", async () => {
      const held = await drafts(shelfAt).hold(picture());
      drafts(shelfAt).keep({ text: "", tags: [], files: [held] });

      const reopened = drafts(shelfAt);
      reopened.read();
      reopened.keep({ text: "words", tags: [], files: [] });

      expect(existsSync(held)).toBe(false);
    });

    it("is left alone by another box, whose draft never named it", async () => {
      const mine = drafts(shelfAt);
      const other = drafts(shelfAt);
      other.read();
      const held = await mine.hold(picture());
      mine.keep({ text: "", tags: [], files: [held] });

      other.keep({ text: "theirs", tags: [], files: [] });
      other.drop();

      expect(existsSync(held)).toBe(true);
    });

    it("is let go of with the draft", async () => {
      const shelf = drafts(shelfAt);
      const held = await shelf.hold(picture());
      shelf.keep({ text: "", tags: [], files: [held] });

      shelf.drop();

      expect(existsSync(held)).toBe(false);
    });
  });
});
