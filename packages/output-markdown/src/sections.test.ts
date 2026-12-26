import { describe, expect, it } from "vitest";

import { insertUnder } from "./sections";

const filed = (...args: Parameters<typeof insertUnder>): string =>
  insertUnder(...args).file;

describe("inserting under a heading", () => {
  it("appends at the end where no heading is named", () => {
    expect(filed("the first line\n", "a thought")).toBe(
      "the first line\n\na thought\n",
    );
  });

  it("is the fragment alone where the note holds nothing but whitespace", () => {
    expect(filed("", "a thought")).toBe("a thought\n");
    expect(filed("  \n\n", "a thought")).toBe("a thought\n");
  });

  it("finds the heading whatever case it was typed in", () => {
    expect(filed("## Next\n\n- a\n", "- b", "next")).toBe(
      "## Next\n\n- a\n- b\n",
    );
  });

  it("files under the first of two headings that differ only by case", () => {
    expect(filed("## Next\n\none\n\n## NEXT\n\ntwo\n", "three", "NEXT")).toBe(
      "## Next\n\none\n\nthree\n\n## NEXT\n\ntwo\n",
    );
  });

  it("writes the heading where the note does not have it", () => {
    expect(filed("# Monday\n", "a thought", "Captured")).toBe(
      "# Monday\n\n## Captured\n\na thought\n",
    );
  });

  it("writes the note itself where there is nothing there", () => {
    expect(filed("", "a thought", "Captured")).toBe(
      "## Captured\n\na thought\n",
    );
  });

  it("puts the fragment at the end of the section, not the end of the note", () => {
    const note = "## Captured\n\nthe first\n\n## Later\n\nsomething else\n";

    expect(filed(note, "the second", "Captured")).toBe(
      "## Captured\n\nthe first\n\nthe second\n\n## Later\n\nsomething else\n",
    );
  });

  /** A deeper heading is part of the section, so the fragment goes below it. */
  it("passes over a heading deeper than the one it was given", () => {
    const note =
      "## Captured\n\n### A morning\n\nthe first\n\n## Later\n\nlast\n";

    expect(filed(note, "the second", "Captured")).toBe(
      "## Captured\n\n### A morning\n\nthe first\n\nthe second\n\n## Later\n\nlast\n",
    );
  });

  /**
   * The reason this reads a parse rather than the lines. `# install deps` in a
   * shell block is not a heading, and a line-walker ended the section at it —
   * which put the fragment inside somebody's code fence.
   */
  it("does not mistake a comment in a code fence for a heading", () => {
    const note = [
      "## Captured",
      "",
      "```sh",
      "# install deps",
      "pnpm install",
      "```",
      "",
      "## Later",
      "",
      "last",
      "",
    ].join("\n");

    const written = filed(note, "the second", "Captured");

    expect(written).toBe(
      [
        "## Captured",
        "",
        "```sh",
        "# install deps",
        "pnpm install",
        "```",
        "",
        "the second",
        "",
        "## Later",
        "",
        "last",
        "",
      ].join("\n"),
    );
  });

  /** Nor for the heading itself: a fence is not where a section starts. */
  it("does not find its heading inside a code fence", () => {
    const note = ["```sh", "## Captured", "```", ""].join("\n");

    expect(filed(note, "a thought", "Captured")).toBe(
      [
        "```sh",
        "## Captured",
        "```",
        "",
        "## Captured",
        "",
        "a thought",
        "",
      ].join("\n"),
    );
  });

  /** Setext headings are headings, which a `#`-only regex never saw. */
  it("finds a heading written with underlining", () => {
    const note = "Captured\n========\n\nthe first\n";

    expect(filed(note, "the second", "Captured")).toBe(
      "Captured\n========\n\nthe first\n\nthe second\n",
    );
  });

  it("matches the heading a person typed, not what its emphasis parsed to", () => {
    const note = "## Read: *Borges*\n\nthe first\n";

    expect(filed(note, "the second", "Read: *Borges*")).toBe(
      "## Read: *Borges*\n\nthe first\n\nthe second\n",
    );
  });
});

describe("an item joining a list", () => {
  it("keeps a tight list tight", () => {
    expect(
      filed(
        "## Todo\n\n- [ ] one\n- [ ] two\n\n## Later\n\nprose\n",
        "- [ ] three\n",
        "Todo",
      ),
    ).toBe(
      "## Todo\n\n- [ ] one\n- [ ] two\n- [ ] three\n\n## Later\n\nprose\n",
    );
  });

  it("keeps a loose list loose", () => {
    expect(filed("## Todo\n\n- one\n\n- two\n", "- three\n", "Todo")).toBe(
      "## Todo\n\n- one\n\n- two\n\n- three\n",
    );
  });

  it("joins the list at the end of a note where no heading is named", () => {
    expect(filed("- one\n- two\n", "- three\n")).toBe(
      "- one\n- two\n- three\n",
    );
  });

  it("starts a list of its own after a section ending in prose", () => {
    expect(filed("## Todo\n\nsome words\n", "- one\n", "Todo")).toBe(
      "## Todo\n\nsome words\n\n- one\n",
    );
  });

  it("does not take a list inside a fence for a list", () => {
    expect(filed("## Todo\n\n```md\n- one\n```\n", "- two\n", "Todo")).toBe(
      "## Todo\n\n```md\n- one\n```\n\n- two\n",
    );
  });

  it("leaves a block after a list as it always was", () => {
    expect(filed("## Notes\n\n- one\n", "a thought\n", "Notes")).toBe(
      "## Notes\n\n- one\n\na thought\n",
    );
  });

  it("joins a list written with another bullet by taking its bullet", () => {
    expect(
      insertUnder("## Todo\n\n* one\n* two\n", "- [ ] three\n  more\n", "Todo"),
    ).toEqual({
      file: "## Todo\n\n* one\n* two\n* [ ] three\n  more\n",
      inserted: "* [ ] three\n  more\n",
    });
  });

  it("leaves the bullets of a list nested in the item alone", () => {
    expect(insertUnder("+ one\n", "- two\n  - under two\n").inserted).toBe(
      "+ two\n  - under two\n",
    );
  });

  it("starts a list of its own after a numbered one", () => {
    expect(
      insertUnder("## Todo\n\n1. one\n2. two\n", "- three\n", "Todo"),
    ).toEqual({
      file: "## Todo\n\n1. one\n2. two\n\n- three\n",
      inserted: "- three\n",
    });
  });

  it("says the fragment went in as it was, wherever no list is joined", () => {
    expect(
      insertUnder("## Notes\n\nwords\n", "- one\n", "Notes").inserted,
    ).toBe("- one\n");
    expect(insertUnder("", "- one\n", "Notes").inserted).toBe("- one\n");
  });

  it("joins a list that keeps going after a nested one", () => {
    expect(filed("## Todo\n\n- one\n  - under one\n", "- two\n", "Todo")).toBe(
      "## Todo\n\n- one\n  - under one\n- two\n",
    );
  });
});

const first = (existing: string, fragment: string, heading?: string): string =>
  insertUnder(existing, fragment, heading, "first").file;

describe("inserting first", () => {
  it("goes to the top of the note where no heading is named", () => {
    expect(first("the first line\n\nthe second\n", "a thought")).toBe(
      "a thought\n\nthe first line\n\nthe second\n",
    );
  });

  it("opens the list a note opens with where no heading is named", () => {
    expect(first("- one\n- two\n", "- zero\n")).toBe("- zero\n- one\n- two\n");
  });

  it("goes above the prose a note opens with where no heading is named, list or not", () => {
    expect(first("some words\n\n- one\n", "- zero\n")).toBe(
      "- zero\n\nsome words\n\n- one\n",
    );
  });

  it("goes straight under the heading, above the prose that opens it", () => {
    expect(
      first(
        "## Captured\n\nthe first\n\n## Later\n\nlast\n",
        "a thought",
        "Captured",
      ),
    ).toBe("## Captured\n\na thought\n\nthe first\n\n## Later\n\nlast\n");
  });

  it("opens the section's list, after the prose that opens the section", () => {
    expect(
      first(
        "## Todo\n\nfor this week\n\n- [ ] one\n- [ ] two\n\n## Later\n\nprose\n",
        "- [ ] zero\n",
        "Todo",
      ),
    ).toBe(
      "## Todo\n\nfor this week\n\n- [ ] zero\n- [ ] one\n- [ ] two\n\n## Later\n\nprose\n",
    );
  });

  it("keeps a loose list loose", () => {
    expect(first("## Todo\n\n- one\n\n- two\n", "- zero\n", "Todo")).toBe(
      "## Todo\n\n- zero\n\n- one\n\n- two\n",
    );
  });

  it("takes the bullet of the list it joins", () => {
    expect(
      insertUnder("## Todo\n\n* one\n", "- [ ] zero\n", "Todo", "first"),
    ).toEqual({
      file: "## Todo\n\n* [ ] zero\n* one\n",
      inserted: "* [ ] zero\n",
    });
  });

  it("passes over a list of the other sort for the first of its own", () => {
    expect(first("## Todo\n\n1. one\n\n- two\n", "- zero\n", "Todo")).toBe(
      "## Todo\n\n1. one\n\n- zero\n- two\n",
    );
  });

  it("keeps the spacing the note had above what it lands before", () => {
    expect(first("## A\n- x\n- y\n", "- new\n", "A")).toBe(
      "## A\n- new\n- x\n- y\n",
    );
    expect(first("## A\n\nIntro:\n- x\n", "- new\n", "A")).toBe(
      "## A\n\nIntro:\n- new\n- x\n",
    );
  });

  it("opens an indented list at its own indent", () => {
    expect(
      insertUnder(
        "## Todo\n\n  - one\n  - two\n",
        "- zero\n  more\n",
        "Todo",
        "first",
      ),
    ).toEqual({
      file: "## Todo\n\n  - zero\n    more\n  - one\n  - two\n",
      inserted: "  - zero\n    more\n",
    });
  });

  it("goes straight under the heading where its section has no list of its sort", () => {
    expect(first("## Todo\n\n1. one\n", "- zero\n", "Todo")).toBe(
      "## Todo\n\n- zero\n\n1. one\n",
    );
  });

  it("does not reach into a subheading for a list", () => {
    expect(
      first("## Todo\n\nwords\n\n### Monday\n\n- one\n", "- zero\n", "Todo"),
    ).toBe("## Todo\n\n- zero\n\nwords\n\n### Monday\n\n- one\n");
  });

  it("goes above a subheading that opens the section", () => {
    expect(
      first(
        "## Captured\n\n### Monday\n\nthe first\n",
        "a thought",
        "Captured",
      ),
    ).toBe("## Captured\n\na thought\n\n### Monday\n\nthe first\n");
  });

  it("puts something that is not a list straight under the heading, list or no", () => {
    expect(first("## Todo\n\n- one\n", "a thought\n", "Todo")).toBe(
      "## Todo\n\na thought\n\n- one\n",
    );
  });

  it("does not join a list with a fragment that only opens with one", () => {
    expect(first("## Todo\n\n- one\n", "- zero\n\nand words\n", "Todo")).toBe(
      "## Todo\n\n- zero\n\nand words\n\n- one\n",
    );
  });

  it("fills a heading with nothing under it", () => {
    expect(first("## Todo\n\n## Later\n", "- zero\n", "Todo")).toBe(
      "## Todo\n\n- zero\n\n## Later\n",
    );
    expect(first("# Monday\n\n## Todo\n", "- zero\n", "Todo")).toBe(
      "# Monday\n\n## Todo\n\n- zero\n",
    );
  });

  it("lands where last would for a heading the note does not have", () => {
    expect(first("# Monday\n\n- one\n", "- zero\n", "Todo")).toBe(
      filed("# Monday\n\n- one\n", "- zero\n", "Todo"),
    );
  });

  it("lands where last would in a note that is not there yet", () => {
    expect(first("", "a thought", "Captured")).toBe(
      "## Captured\n\na thought\n",
    );
    expect(first("", "a thought")).toBe("a thought\n");
  });

  it("leaves the rest of the note as it was written", () => {
    expect(
      first("## Todo\n\n- one\n\n\n## Later\n  \nlast", "- zero\n", "Todo"),
    ).toBe("## Todo\n\n- zero\n- one\n\n\n## Later\n  \nlast");
  });
});

describe("a note with frontmatter", () => {
  const front = '---\nid: "x"\n---\n';

  it("goes below the frontmatter where no heading is named", () => {
    expect(first(`${front}\nthe first\n`, "a thought")).toBe(
      `${front}\na thought\n\nthe first\n`,
    );
  });

  it("does not take the last line of the frontmatter for a heading", () => {
    expect(first(`${front}\n## Todo\n\n- one\n`, "- zero\n", 'id: "x"')).toBe(
      `${front}\n## Todo\n\n- one\n\n## id: "x"\n\n- zero\n`,
    );
  });

  it("files under a heading below the frontmatter, first and last", () => {
    const note = `${front}\n## Todo\n\n- one\n`;

    expect(first(note, "- zero\n", "Todo")).toBe(
      `${front}\n## Todo\n\n- zero\n- one\n`,
    );
    expect(filed(note, "- two\n", "Todo")).toBe(
      `${front}\n## Todo\n\n- one\n- two\n`,
    );
  });

  it("keeps the frontmatter where the note holds nothing else", () => {
    expect(first(front, "a thought")).toBe(`${front}\na thought\n`);
    expect(filed(front, "a thought", "Captured")).toBe(
      `${front}\n## Captured\n\na thought\n`,
    );
  });

  it("keeps the blank lines below the frontmatter as they were", () => {
    expect(first(`${front}\n\nthe first\n`, "a thought")).toBe(
      `${front}\n\na thought\n\nthe first\n`,
    );
  });

  it("keeps the blank line below a frontmatter written with CRLF", () => {
    expect(first('---\r\nid: "x"\r\n---\r\n\r\n- a\r\n', "b")).toBe(
      '---\r\nid: "x"\r\n---\r\n\r\nb\n\n- a\r\n',
    );
  });

  it("leaves no blank line where the note had none", () => {
    expect(first(`${front}the first\n`, "a thought")).toBe(
      `${front}a thought\n\nthe first\n`,
    );
  });

  it("reads a note opening with a rule and no closing fence as a note", () => {
    expect(first("---\n\nthe first\n", "a thought")).toBe(
      "a thought\n\n---\n\nthe first\n",
    );
  });
});
