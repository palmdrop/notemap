import { describe, expect, it } from "vitest";

import { keepableUrl, normalisedUrl } from "./url";

describe("a link as Karakeep compares one", () => {
  it("has no fragment and no trailing slash but the root's", () => {
    expect(normalisedUrl("https://a.test/x/#y")).toBe("https://a.test/x");
    expect(normalisedUrl("https://a.test")).toBe("https://a.test/");
    expect(normalisedUrl("https://A.test/x/?q=1")).toBe("https://a.test/x?q=1");
  });
});

/** Every one of these begins with its own normalised form, so `check-url` finds it. */
describe("the link this kind sends", () => {
  it.each([
    ["https://a.test/page", "https://a.test/page"],
    ["https://a.test/page/", "https://a.test/page/"],
    ["https://a.test/page#part", "https://a.test/page#part"],
    ["https://a.test", "https://a.test/"],
    ["https://EXAMPLE.test/Up", "https://example.test/Up"],
    ["https://例え.jp/パス", "https://xn--r8jz45g.jp/%E3%83%91%E3%82%B9"],
    ["https://a.test/x/?q=1", "https://a.test/x?q=1"],
    ["https://a.test/x/?q=1#y", "https://a.test/x?q=1#y"],
  ])("sends %s as %s", (raw, sent) => {
    expect(keepableUrl(raw)).toBe(sent);
    expect(keepableUrl(raw).startsWith(normalisedUrl(raw))).toBe(true);
  });
});
