import { describe, expect, it } from "vitest";

import { pastedFiles } from "./pasted";

const HELD = new Set([
  "/home/me/a.png",
  "/home/me/my shot.png",
  "/tmp/b c.pdf",
]);
const exists = (path: string) => HELD.has(path);
const pasted = (text: string) => pastedFiles(text, "/home/me", exists);

describe("a paste", () => {
  it("names a file by its path", () => {
    expect(pasted("/home/me/a.png")).toEqual(["/home/me/a.png"]);
  });

  it("names files by file:// URIs, one a line, as a drop from a file manager does", () => {
    expect(pasted("file:///home/me/a.png\r\nfile:///tmp/b%20c.pdf\n")).toEqual([
      "/home/me/a.png",
      "/tmp/b c.pdf",
    ]);
  });

  it("names files quoted or escaped, several to a line, as a terminal drops them", () => {
    expect(pasted("'/home/me/my shot.png' /tmp/b\\ c.pdf")).toEqual([
      "/home/me/my shot.png",
      "/tmp/b c.pdf",
    ]);
  });

  it("names a file whose path has spaces, pasted as it is", () => {
    expect(pasted("/home/me/my shot.png")).toEqual(["/home/me/my shot.png"]);
    expect(pasted("/tmp/b c.pdf\n/home/me/a.png")).toEqual([
      "/tmp/b c.pdf",
      "/home/me/a.png",
    ]);
  });

  it("reads ~/ as home", () => {
    expect(pasted("~/a.png")).toEqual(["/home/me/a.png"]);
  });

  it.each([
    ["words", "buy milk"],
    ["a path among words", "see /home/me/a.png"],
    ["a file that is not there", "/home/me/gone.png"],
    ["a relative path", "a.png"],
    ["nothing", "   "],
    ["an unclosed quote", "'/home/me/a.png"],
  ])("is text where it is %s", (_, text) => {
    expect(pasted(text)).toBeUndefined();
  });
});
