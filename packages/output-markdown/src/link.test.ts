import { describe, expect, it } from "vitest";

import { leadingLink, linkLines } from "./link";

describe("a capture that opens with a link", () => {
  it("is a bare URL", () => {
    expect(leadingLink("https://example.com/a")).toEqual({
      url: "https://example.com/a",
      rest: "",
    });
  });

  it("keeps the words under it, trimmed", () => {
    expect(
      leadingLink("  https://example.com/a  \n\nwhy it matters\n"),
    ).toEqual({
      url: "https://example.com/a",
      rest: "why it matters",
    });
  });

  it("is plain http as well", () => {
    expect(leadingLink("http://example.com/a")?.url).toBe(
      "http://example.com/a",
    );
  });

  it("looks past blank lines above it", () => {
    expect(leadingLink("\n\nhttps://example.com/a\nwhy")).toEqual({
      url: "https://example.com/a",
      rest: "why",
    });
  });

  it("is not one where the URL shares its line with anything else", () => {
    expect(leadingLink("see https://example.com/a for more")).toBeUndefined();
    expect(leadingLink("https://example.com/a for more")).toBeUndefined();
  });

  it("is not one where the first line is not a URL", () => {
    expect(leadingLink("a thought\n\nhttps://example.com/a")).toBeUndefined();
    expect(leadingLink("example.com/a")).toBeUndefined();
  });

  it("is not one where the scheme is not one a browser follows", () => {
    expect(leadingLink("file:///etc/passwd")).toBeUndefined();
    expect(leadingLink("mailto:a@example.com")).toBeUndefined();
  });

  it("is not one where there is nothing", () => {
    expect(leadingLink("")).toBeUndefined();
    expect(leadingLink("  \n ")).toBeUndefined();
  });
});

describe("the link lines of a capture", () => {
  it("are every line that is one URL, each with the words under it", () => {
    expect(
      linkLines(
        "intro\n\nhttps://a.test/1\nwhy one\n\n  https://a.test/2  \nsee https://a.test/3 inline",
      ),
    ).toEqual({
      lead: "intro",
      links: [
        { url: "https://a.test/1", words: "why one" },
        { url: "https://a.test/2", words: "see https://a.test/3 inline" },
      ],
    });
  });

  it("leave a link with nothing under it wordless", () => {
    expect(linkLines("https://a.test/1\nhttps://a.test/2")).toEqual({
      lead: "",
      links: [
        { url: "https://a.test/1", words: "" },
        { url: "https://a.test/2", words: "" },
      ],
    });
  });

  it("are none where every URL shares its line, and the words are all lead", () => {
    expect(linkLines("  see https://a.test/1\n\nand more  ")).toEqual({
      lead: "see https://a.test/1\n\nand more",
      links: [],
    });
  });

  it("are not a scheme a browser does not follow", () => {
    expect(linkLines("mailto:a@example.com").links).toEqual([]);
  });
});

describe("what counts as a link line", () => {
  it("is CRLF as well as LF, and leaves no carriage return in the words", () => {
    expect(linkLines("lead\r\nhttps://a.test/1\r\nunder\r\nmore")).toEqual({
      lead: "lead",
      links: [{ url: "https://a.test/1", words: "under\nmore" }],
    });
    expect(leadingLink("https://a.test/1\r\nwhy\r\nmore")).toEqual({
      url: "https://a.test/1",
      rest: "why\nmore",
    });
  });

  it("is a URL in angle brackets", () => {
    expect(linkLines("<https://a.test/1>").links).toEqual([
      { url: "https://a.test/1", words: "" },
    ]);
  });

  it("is a markdown link, its text leading the words", () => {
    expect(linkLines("[The paper](https://a.test/1)\nwhy").links).toEqual([
      { url: "https://a.test/1", words: "The paper\nwhy" },
    ]);
    expect(leadingLink("[The paper](https://a.test/1)\n\nwhy")).toEqual({
      url: "https://a.test/1",
      rest: "The paper\n\nwhy",
    });
    expect(linkLines("[](https://a.test/1)").links).toEqual([
      { url: "https://a.test/1", words: "" },
    ]);
  });

  it("is not a bracketed form of something that is not a web address", () => {
    expect(linkLines("[x](mailto:a@b.test)").links).toEqual([]);
    expect(linkLines("<ftp://a.test/1>").links).toEqual([]);
  });

  it("leaves the punctuation a sentence put after it", () => {
    expect(linkLines("https://a.test/c.").links[0]?.url).toBe(
      "https://a.test/c",
    );
    expect(linkLines("https://a.test/c!?,").links[0]?.url).toBe(
      "https://a.test/c",
    );
  });

  it("keeps a closing bracket the URL opened, and drops one it did not", () => {
    expect(linkLines("https://a.test/wiki/A_(b)").links[0]?.url).toBe(
      "https://a.test/wiki/A_(b)",
    );
    expect(linkLines("https://a.test/c).").links[0]?.url).toBe(
      "https://a.test/c",
    );
  });

  it("is not a scheme without its slashes", () => {
    expect(linkLines("http:foo").links).toEqual([]);
    expect(leadingLink("https:/a.test")).toBeUndefined();
  });

  it("is an upper-case scheme", () => {
    expect(linkLines("HTTPS://a.test/1").links[0]?.url).toBe(
      "HTTPS://a.test/1",
    );
  });
});

describe("what is not quite a link line", () => {
  it("is a scheme that only ends in http", () => {
    expect(linkLines("foohttps://a.test/1").links).toEqual([]);
  });

  it("is a URL with nothing after its slashes", () => {
    expect(linkLines("https://").links).toEqual([]);
  });

  it("keeps a markdown link's text without the space around it", () => {
    expect(linkLines("[ The paper ](https://a.test/1)").links).toEqual([
      { url: "https://a.test/1", words: "The paper" },
    ]);
  });
});
