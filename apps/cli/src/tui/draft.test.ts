import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { drafts, EMPTY } from "./draft";

let directory = "";

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "notemap-draft-"));
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

describe("the draft", () => {
  it("is kept and read back, beside a store not yet made", () => {
    const shelf = drafts(join(directory, "not-yet", "draft.json"));

    shelf.keep({ text: "half a thought", tags: ["later"] });

    expect(shelf.read()).toEqual({ text: "half a thought", tags: ["later"] });
  });

  it("is empty where none was kept, or one cannot be read", () => {
    const path = join(directory, "draft.json");
    expect(drafts(path).read()).toEqual(EMPTY);

    writeFileSync(path, "{ not json");
    expect(drafts(path).read()).toEqual(EMPTY);
  });

  it("is let go of once there is nothing in it", () => {
    const shelf = drafts(join(directory, "draft.json"));
    shelf.keep({ text: "x", tags: [] });

    shelf.keep({ text: "  ", tags: [] });

    expect(shelf.read()).toEqual(EMPTY);
  });
});
