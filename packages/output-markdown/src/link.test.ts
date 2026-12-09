import { describe, expect, it } from "vitest";

import { leadingLink } from "./link";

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
