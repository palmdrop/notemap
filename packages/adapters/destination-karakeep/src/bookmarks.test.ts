import { describe, expect, it } from "vitest";

import type { DeliveredAsset } from "@notemap/core";

import { appendedNote, droppedBy, renderNote, SEAM } from "./bookmarks";
import { delivery } from "./testing";

const said = (text: string) => renderNote(delivery({ text }));

describe("what a capture becomes", () => {
  it("is a link where it opens with one, the rest its words", () => {
    expect(said("https://example.com/a\n\nwhy it matters")).toEqual({
      type: "link",
      url: "https://example.com/a",
      words: "why it matters",
    });
  });

  it("is a link with no words where the URL is all there is", () => {
    expect(said("https://example.com/a")).toEqual({
      type: "link",
      url: "https://example.com/a",
      words: "",
    });
  });

  it("is text where it does not open with a link", () => {
    expect(said("a thought about https://example.com/a")).toEqual({
      type: "text",
      text: "a thought about https://example.com/a",
    });
  });

  it("refuses a capture holding nothing", () => {
    expect(said("   ")).toHaveProperty("refused");
    const wordless = delivery();
    expect(
      renderNote({
        ...wordless,
        payload: { ...wordless.payload, content: { text: 3 } },
      }),
    ).toHaveProperty("refused");
  });

  it("refuses a capture carrying attachments, rather than leaving them behind", () => {
    const asset = { slot: "main", asset: { id: "a" } } as DeliveredAsset;
    expect(
      renderNote(delivery({ text: "https://example.com/a", assets: [asset] })),
    ).toHaveProperty("refused");
  });
});

describe("words added to a note already there", () => {
  it("go below it, under a rule", () => {
    expect(appendedNote("mine", "theirs")).toBe(`mine\n\n${SEAM}\n\ntheirs`);
  });

  it("are the whole note where there was none", () => {
    expect(appendedNote(null, "theirs")).toBe("theirs");
    expect(appendedNote(undefined, "theirs")).toBe("theirs");
    expect(appendedNote("  \n", "theirs")).toBe("theirs");
  });

  it("drop the trailing space of what was there, and nothing else of it", () => {
    expect(appendedNote("  mine\n\n", "theirs")).toBe(
      `  mine\n\n${SEAM}\n\ntheirs`,
    );
  });

  /** What lets a retried delivery land on its own earlier write. */
  it("are not added again where the note holds them", () => {
    expect(appendedNote(`mine\n\n${SEAM}\n\ntheirs`, "theirs")).toBeUndefined();
  });

  it("write nothing where there are none", () => {
    expect(appendedNote("mine", "")).toBeUndefined();
    expect(appendedNote(null, "")).toBeUndefined();
  });
});

describe("what a bookmark cannot carry", () => {
  it("confesses artifacts", () => {
    expect(droppedBy(delivery({ artifacts: 1 }))).toBe(
      "artifacts are left out",
    );
    expect(droppedBy(delivery())).toBeUndefined();
  });
});
