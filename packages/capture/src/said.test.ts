import { describe, expect, it } from "vitest";

import { described, excerpt } from "./said";

describe("what a notice says a capture with no words was", () => {
  it("is the note where there is one, whatever it carries", () => {
    expect(described("a note", ["/tmp/photo.png"])).toBe("a note");
  });

  it("is the file's name where it carries one", () => {
    expect(described("", ["/tmp/shots/photo.png"])).toBe("photo.png");
  });

  it("is how many where it carries several", () => {
    expect(described("", ["/tmp/a.png", "/tmp/b.pdf"])).toBe("2 attachments");
  });

  it("takes words that are only space as no words", () => {
    expect(described(" \n ", ["/tmp/photo.png"])).toBe("photo.png");
  });
});

describe("what a notice says was captured", () => {
  it("is the note itself where it is short enough to be", () => {
    expect(excerpt("a short note")).toBe("a short note");
  });

  it("is one line, since a notice has one", () => {
    expect(excerpt("two\nlines  and   spaces")).toBe("two lines and spaces");
  });

  it("stops at the limit rather than running past it", () => {
    const said = excerpt("a".repeat(80));

    expect(said).toHaveLength(60);
    expect(said.endsWith("…")).toBe(true);
  });
});

describe("what a notice says of bytes already in hand", () => {
  it("is their own name", () => {
    expect(described("", [new File(["x"], "clipboard.png")])).toBe(
      "clipboard.png",
    );
  });
});
