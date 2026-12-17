import type { Renderer } from "@notemap/output-markdown";
import { describe, expect, it } from "vitest";

import { folderOf, fresh, renderInto, said, whole, wiringOf } from "./note";
import { delivery, TEXT } from "./testing/builders";

const renderText: Renderer = (each, where) => ({
  body: `${String(each.payload.content["text"] ?? "")} in ${where.directory || "the root"}\n`,
});

const plain = wiringOf({ [TEXT]: renderText }, {});

describe("the settings a note is rendered with", () => {
  it("carries the destination's own, and leaves out what it never set", () => {
    expect(wiringOf({}, { frontmatter: "full", hashtags: true })).toStrictEqual(
      {
        renderers: {},
        frontmatter: "full",
        hashtags: true,
      },
    );
    expect(
      wiringOf({}, { frontmatter: undefined, hashtags: undefined }),
    ).toStrictEqual({ renderers: {} });
  });
});

describe("a note rendered for a folder", () => {
  it("is told the folder as the vault names it", () => {
    const note = renderInto(plain, delivery(), "inbox/2026", new Map());

    expect(note.body).toBe("a thought in inbox/2026\n");
  });

  it("takes the destination's frontmatter, and a delivery's own over it", () => {
    const full = wiringOf({ [TEXT]: renderText }, { frontmatter: "full" });

    expect(renderInto(full, delivery(), "", new Map()).frontmatter).toContain(
      "id: 'item-1'",
    );
    expect(
      renderInto(
        full,
        delivery({ arguments: { directory: "", frontmatter: "none" } }),
        "",
        new Map(),
      ).frontmatter,
    ).toBe("");
  });

  it("takes the destination's hashtags, the conversion and the trigger tags from the delivery", () => {
    const tagged = wiringOf({ [TEXT]: renderText }, { hashtags: true });
    const each = (args: Record<string, string | boolean>) =>
      delivery({
        arguments: { directory: "", ...args },
        tags: ["route/reading", "quote"],
      });

    expect(renderInto(tagged, each({}), "", new Map()).body).toBe(
      "a thought in the root\n\n#quote\n",
    );
    expect(
      renderInto(tagged, each({ triggerTags: true }), "", new Map()).body,
    ).toBe("a thought in the root\n\n#route/reading #quote\n");
    expect(
      renderInto(plain, each({ conversion: "task" }), "", new Map()).body,
    ).toBe("- [ ] a thought in the root\n");
  });
});

describe("a note as it is written", () => {
  const note = { frontmatter: "---\nid: 1\n---\n", body: "words\n" };

  it("is the frontmatter and the body for a create", () => {
    expect(whole(note)).toBe("---\nid: 1\n---\n\nwords\n");
  });

  it("is the same under the heading where an append brings it into being", () => {
    expect(fresh(note)).toBe(whole(note));
    expect(fresh(note, "Notes")).toBe("---\nid: 1\n---\n\n## Notes\n\nwords\n");
  });

  it("says what it dropped only where it dropped something", () => {
    expect(said(note)).toStrictEqual({});
    expect(said({ ...note, dropped: "the tags" })).toStrictEqual({
      dropped: "the tags",
    });
  });
});

describe("the folder a note is in", () => {
  it("is everything above its name, and empty for the root", () => {
    expect(folderOf("a/b/c.md")).toBe("a/b");
    expect(folderOf("c.md")).toBe("");
  });
});
