import { expect, test, vi } from "vitest";

import { links, rendered } from "./markdown";

const parsed = vi.hoisted(() => ({ texts: [] as string[] }));
vi.mock("micromark", async (actual) => {
  const { micromark } = await actual<typeof import("micromark")>();
  return {
    micromark: (...given: Parameters<typeof micromark>) => {
      parsed.texts.push(String(given[0]));
      return micromark(...given);
    },
  };
});

function drawn(text: string): HTMLElement {
  const holder = document.createElement("div");
  holder.innerHTML = rendered(text);
  return holder;
}

test("renders CommonMark: a heading, emphasis, a list", () => {
  const html = drawn("# a heading\n\nand *stars* kept\n\n- one\n- two");

  expect(html.querySelector("h1")?.textContent).toBe("a heading");
  expect(html.querySelector("em")?.textContent).toBe("stars");
  expect([...html.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
    "one",
    "two",
  ]);
});

test("escapes raw HTML rather than rendering it", () => {
  const html = drawn("<script>alert(1)</script> and <b>bold</b>");

  expect(html.querySelector("script")).toBeNull();
  expect(html.querySelector("b")).toBeNull();
  expect(html.textContent).toContain("<b>bold</b>");
});

test("follows only http and https", () => {
  const html = drawn(
    "[safe](https://example.org) [plain](http://example.org) [script](javascript:alert(1)) [mail](mailto:a@b.c) [here](/items/one)",
  );

  const hrefs = [...html.querySelectorAll("a")].map((a) => [
    a.textContent,
    a.getAttribute("href"),
  ]);
  expect(hrefs).toEqual([
    ["safe", "https://example.org"],
    ["plain", "http://example.org"],
    ["script", null],
    ["mail", null],
    ["here", null],
  ]);
  expect(html.querySelector("a[href]")?.getAttribute("rel")).toBe("noreferrer");
});

test("links a bare URL in prose", () => {
  const html = drawn("see https://example.org/page for more");

  const link = html.querySelector("a[href]");
  expect(link?.getAttribute("href")).toBe("https://example.org/page");
  expect(link?.textContent).toBe("https://example.org/page");
  expect(link?.getAttribute("rel")).toBe("noreferrer");
});

test("links a bare www address, with a scheme", () => {
  const html = drawn("see www.example.org today");

  expect(html.querySelector("a[href]")?.getAttribute("href")).toBe(
    "http://www.example.org",
  );
});

test("does not link a URL in a code span or a fenced block", () => {
  const html = drawn(
    "`https://example.org/span`\n\n```\nhttps://example.org/fence\n```",
  );

  expect(html.querySelector("a")).toBeNull();
  expect(html.textContent).toContain("https://example.org/span");
  expect(html.textContent).toContain("https://example.org/fence");
});

test("keeps trailing punctuation outside a bare link", () => {
  const html = drawn("go to https://example.org/page.");

  expect(html.querySelector("a[href]")?.getAttribute("href")).toBe(
    "https://example.org/page",
  );
  expect(html.textContent).toBe("go to https://example.org/page.");
});

test("leaves a written link as it was", () => {
  const html = drawn("[a page](https://example.org/page)");

  const links = html.querySelectorAll("a");
  expect(links).toHaveLength(1);
  expect(links[0]?.textContent).toBe("a page");
  expect(links[0]?.getAttribute("href")).toBe("https://example.org/page");
});

test("leaves a bare email address as text with nowhere to go", () => {
  const html = drawn("write to someone@example.org");

  expect(html.querySelector("a[href]")).toBeNull();
  expect(html.textContent).toBe("write to someone@example.org");
});

test("lists the links a reader could follow, each once", () => {
  expect(
    links(
      "see https://a.example/one and [again](https://a.example/one), then www.b.example, `https://c.example` and [no](javascript:alert(1))",
    ),
  ).toEqual(["https://a.example/one", "http://www.b.example"]);
});

test("parses a text once however often it is drawn, and its links with it", () => {
  const text = "once, see https://once.example";
  const drawn = rendered(text);
  const listed = links(text);

  expect(rendered(text)).toBe(drawn);
  expect(links(text)).toBe(listed);
  expect(parsed.texts.filter((one) => one === text)).toHaveLength(1);
});

test("lets go of the oldest text past what it keeps", () => {
  const first = "the first of many";
  rendered(first);
  for (let at = 0; at < 2000; at += 1) rendered(`text ${String(at)}`);

  rendered(first);
  expect(parsed.texts.filter((one) => one === first)).toHaveLength(2);
});

test("draws a task list item as a box, ticked where it is done", () => {
  const html = drawn("- [ ] call back\n- [x] paid");

  const boxes = [...html.querySelectorAll<HTMLInputElement>("input.task")];
  expect(boxes.map((box) => box.checked)).toEqual([false, true]);
  expect(html.textContent).not.toContain("[");
  expect(html.textContent).toContain("call back");
});

test("draws an image as a link to its address, with its alt text as the words", () => {
  const html = drawn("![a diagram](https://example.org/diagram.png)");

  expect(html.querySelector("img")).toBeNull();
  const link = html.querySelector("a");
  expect(link?.textContent).toBe("a diagram");
  expect(link?.getAttribute("href")).toBe("https://example.org/diagram.png");
  expect(link?.getAttribute("rel")).toBe("noreferrer");
});

test("draws an image with no alt text as its address", () => {
  const html = drawn("![](https://example.org/diagram.png)");

  expect(html.querySelector("img")).toBeNull();
  expect(html.querySelector("a")?.textContent).toBe(
    "https://example.org/diagram.png",
  );
});

test("draws an image at an address it would not follow with no href", () => {
  const html = drawn("![click](javascript:alert(1)) ![](/local.png)");

  expect(html.querySelector("img")).toBeNull();
  const links = [...html.querySelectorAll("a")];
  expect(links.map((a) => a.textContent)).toEqual(["click", "/local.png"]);
  expect(links.some((a) => a.hasAttribute("href"))).toBe(false);
});

test("leaves nothing where an image has neither alt text nor an address", () => {
  const html = drawn("before ![](javascript:alert(1)) after");

  expect(html.querySelector("img")).toBeNull();
  expect(html.querySelector("a")).toBeNull();
});

test("draws an image inside a link as its words, not a second link", () => {
  const html = drawn(
    "[![badge](https://example.org/b.svg)](https://example.org)",
  );

  expect(html.querySelector("img")).toBeNull();
  expect(html.querySelectorAll("a")).toHaveLength(1);
  expect(html.querySelector("a")?.textContent).toBe("badge");
});

test("leaves an image's address out of the links, which are previewed", () => {
  expect(
    links("![x](https://example.org/x.png) and https://example.org/page"),
  ).toEqual(["https://example.org/page"]);
});

test("draws an image with no alt text inside a link as the link's own address", () => {
  const html = drawn("[![](https://a.example/x.png)](https://b.example/)");

  expect(html.querySelector("img")).toBeNull();
  const link = html.querySelector("a");
  expect(link?.textContent).toBe("https://b.example/");
  expect(link?.getAttribute("href")).toBe("https://b.example/");
});

test("draws no link at all where an image with no alt text is all there was of it", () => {
  const html = drawn("[![](javascript:alert(1))]()");

  expect(html.querySelector("img")).toBeNull();
  expect(html.querySelector("a")).toBeNull();
});
