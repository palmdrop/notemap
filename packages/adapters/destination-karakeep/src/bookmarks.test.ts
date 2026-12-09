import { describe, expect, it } from "vitest";

import {
  appendedNote,
  droppedBy,
  renderAssets,
  renderNote,
  SEAM,
  type Rendered,
} from "./bookmarks";
import { delivery, deliveredAsset } from "./testing";

const said = (text: string) => renderNote(delivery({ text }));

const PNG = deliveredAsset("a", "photo.png", "image/png");
const PDF = deliveredAsset("b", "paper.pdf", "application/pdf");
const ZIP = deliveredAsset("c", "archive.zip", "application/zip");

/** What each bookmark is, read down to the parts a test is about. */
function shapes(rendered: Rendered) {
  if ("refused" in rendered) return rendered;
  return {
    bookmarks: rendered.bookmarks.map((each) =>
      each.type === "asset"
        ? { file: each.asset.asset.filename, words: each.words }
        : each,
    ),
    left: rendered.left,
  };
}

describe("a capture's links", () => {
  it("are a link bookmark, the words under it its note", () => {
    expect(said("https://a.test/1\n\nwhy it matters")).toEqual({
      bookmarks: [
        { type: "link", url: "https://a.test/1", words: "why it matters" },
      ],
      left: [],
    });
  });

  it("take the words above the first link as the first link's", () => {
    expect(said("I liked this\n\nhttps://a.test/1\nmostly the end")).toEqual({
      bookmarks: [
        {
          type: "link",
          url: "https://a.test/1",
          words: "I liked this\n\nmostly the end",
        },
      ],
      left: [],
    });
  });

  it("are one bookmark each, each with the words under it", () => {
    expect(
      said(
        "two reads\nhttps://a.test/1\nfirst\nhttps://a.test/2\nhttps://a.test/3\nsee https://a.test/4 too",
      ),
    ).toEqual({
      bookmarks: [
        { type: "link", url: "https://a.test/1", words: "two reads\n\nfirst" },
        { type: "link", url: "https://a.test/2", words: "" },
        {
          type: "link",
          url: "https://a.test/3",
          words: "see https://a.test/4 too",
        },
      ],
      left: [],
    });
  });

  it("are none where a URL shares its line, and the words are text", () => {
    expect(said("a thought about https://a.test/1")).toEqual({
      bookmarks: [{ type: "text", text: "a thought about https://a.test/1" }],
      left: [],
    });
  });
});

describe("a capture's files", () => {
  it("are a file bookmark each, after the links and without words", () => {
    expect(
      shapes(
        renderNote(
          delivery({ text: "https://a.test/1\nwhy", assets: [PNG, PDF] }),
        ),
      ),
    ).toEqual({
      bookmarks: [
        { type: "link", url: "https://a.test/1", words: "why" },
        { file: "photo.png", words: "" },
        { file: "paper.pdf", words: "" },
      ],
      left: [],
    });
  });

  it("take the words where there is no link, the first of them", () => {
    expect(
      shapes(renderNote(delivery({ text: "mum, 1994", assets: [PNG, PDF] }))),
    ).toEqual({
      bookmarks: [
        { file: "photo.png", words: "mum, 1994" },
        { file: "paper.pdf", words: "" },
      ],
      left: [],
    });
  });

  it("leave behind a file Karakeep cannot hold, and say which", () => {
    expect(
      shapes(renderNote(delivery({ text: "notes", assets: [ZIP] }))),
    ).toEqual({
      bookmarks: [{ type: "text", text: "notes" }],
      left: ["archive.zip"],
    });
  });

  it("refuse a capture of nothing but files Karakeep cannot hold", () => {
    expect(renderNote(delivery({ text: "", assets: [ZIP] }))).toEqual({
      refused:
        "Karakeep keeps images and PDFs, and this capture carries only archive.zip",
    });
  });
});

describe("the attachments alone", () => {
  it("are a file bookmark each, wordless, the links and words left behind", () => {
    expect(
      shapes(
        renderAssets(
          delivery({ text: "https://a.test/1\nwhy", assets: [PNG, ZIP] }),
        ),
      ),
    ).toEqual({
      bookmarks: [{ file: "photo.png", words: "" }],
      left: ["archive.zip"],
    });
  });

  it("refuse a capture with nothing Karakeep can hold", () => {
    expect(renderAssets(delivery())).toEqual({
      refused: "this capture carries no attachment to keep",
    });
    expect(renderAssets(delivery({ assets: [ZIP] }))).toEqual({
      refused:
        "Karakeep keeps images and PDFs, and this capture carries only archive.zip",
    });
  });
});

describe("a capture holding nothing", () => {
  it("is refused", () => {
    expect(said("   ")).toEqual({
      refused: "this capture holds nothing to keep",
    });
    const wordless = delivery();
    expect(
      renderNote({
        ...wordless,
        payload: { ...wordless.payload, content: { text: 3 } },
      }),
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

  it("read a rule as a line of three dashes, spaced or last", () => {
    expect(appendedNote("mine\n  ---  \ntheirs", "theirs")).toBeUndefined();
    expect(appendedNote("theirs\n---", "theirs")).toBeUndefined();
    expect(appendedNote("a --- b", "b")).toBe(`a --- b\n\n${SEAM}\n\nb`);
  });

  it("write nothing where there are none", () => {
    expect(appendedNote("mine", "")).toBeUndefined();
    expect(appendedNote(null, "")).toBeUndefined();
  });
});

describe("what the bookmarks cannot carry", () => {
  it("names the files left behind, and the artifacts", () => {
    expect(droppedBy(delivery({ artifacts: 1 }), ["a.zip", "b.mp4"])).toBe(
      "a.zip, b.mp4 left out: Karakeep keeps images and PDFs as files; artifacts are left out",
    );
    expect(droppedBy(delivery(), [])).toBeUndefined();
  });

  it("does not confess the artifacts a delivery of files alone never asked for", () => {
    expect(droppedBy(delivery({ artifacts: 1 }), [], "assets")).toBeUndefined();
  });
});
