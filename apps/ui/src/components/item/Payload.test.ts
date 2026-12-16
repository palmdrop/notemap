import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";

import { anItem, json } from "@notemap/client/testing";

import { pool } from "$testing/pool";
import Payload from "./Payload.svelte";

function carrying(...files: readonly [name: string, mime: string][]) {
  return anItem("one", {
    payload: {
      type: "note",
      content: {},
      metadata: {},
      assets: files.map((_, at) => ({
        slot: String(at).padStart(3, "0"),
        asset: `asset-${String(at)}`,
      })),
    },
    assets: files.map(([filename, mime], at) => ({
      id: `asset-${String(at)}`,
      filename,
      mime,
      blob: "b",
      bytes: 517190,
    })),
  });
}

test("draws a PDF as a line to download, not as a payload type nobody draws", () => {
  pool(() => json(200, {}));

  render(Payload, {
    item: carrying(["incandescent-alphabets.pdf", "application/pdf"]),
  });

  const link = screen.getByRole("link", {
    name: "incandescent-alphabets.pdf",
  });
  expect(link.getAttribute("href")).toContain("/v1/assets/asset-0/content");
  expect(link.getAttribute("download")).toBe("incandescent-alphabets.pdf");
  expect(link.querySelector("strong")?.textContent).toBe(
    "incandescent-alphabets.pdf",
  );
  expect(screen.getByText("517 KB")).toBeDefined();
  expect(screen.queryByText("application/pdf")).toBeNull();
  expect(screen.queryByText("note")).toBeNull();
});

test("sets the lines off under the words with a short rule, and draws none with no words above", () => {
  pool(() => json(200, {}));
  const paper = carrying(["paper.pdf", "application/pdf"]);

  const bare = render(Payload, { item: paper });
  expect(bare.container.querySelector("[data-rule]")).toBeNull();
  bare.unmount();

  const { container } = render(Payload, {
    item: anItem("one", {
      ...paper,
      payload: { ...paper.payload, content: { text: "the words" } },
    }),
  });

  const words = screen.getByText("the words");
  const rule = container.querySelector("[data-rule]");
  const line = screen.getByRole("link", { name: "paper.pdf" });
  expect(rule).not.toBeNull();
  expect(
    words.compareDocumentPosition(rule!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    rule!.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("draws the first two pictures, and every attachment after them as a line", () => {
  pool(() => json(200, {}));

  const { container } = render(Payload, {
    item: carrying(
      ["one.png", "image/png"],
      ["paper.pdf", "application/pdf"],
      ["two.png", "image/png"],
      ["three.png", "image/png"],
    ),
  });

  const pictures = [...container.querySelectorAll("img")].map((image) =>
    image.getAttribute("src"),
  );
  expect(pictures).toHaveLength(2);
  expect(pictures[0]).toContain("asset-0");
  expect(pictures[1]).toContain("asset-2");
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "paper.pdf",
    "three.png",
  ]);
});

test("cuts a long name in the middle, keeping its end, and says it whole on hover", () => {
  pool(() => json(200, {}));
  const long = "annie-g.-rogers-incandescent-alphabets-karnac-books-2016-.pdf";

  render(Payload, { item: carrying([long, "application/pdf"]) });

  const link = screen.getByRole("link", { name: long });
  expect(link.getAttribute("title")).toBe(long);
  const name = link.querySelector("strong");
  expect(name).not.toBeNull();
  const [head, end] = [...(name?.children ?? [])];
  expect(head?.classList.contains("truncate")).toBe(true);
  expect(end?.textContent).toBe("ks-2016-.pdf");
  expect(end?.classList.contains("shrink-0")).toBe(true);
});

test("keeps a measured picture's room before it arrives, and leaves an unmeasured one to its own", () => {
  pool(() => json(200, {}));
  const item = carrying(["wide.png", "image/png"], ["other.png", "image/png"]);
  const [wide, other] = item.assets ?? [];

  const { container } = render(Payload, {
    item: anItem("one", {
      ...item,
      assets: [{ ...wide!, dimensions: { width: 1600, height: 900 } }, other!],
    }),
  });

  const [measured, unmeasured] = container.querySelectorAll("img");
  expect(measured?.getAttribute("width")).toBe("1600");
  expect(measured?.getAttribute("height")).toBe("900");
  expect(measured?.classList.contains("h-auto")).toBe(true);
  expect(unmeasured?.hasAttribute("width")).toBe(false);
});

test("gives a picture's room back when it cannot be had", async () => {
  pool(() => json(200, {}));
  const item = carrying(["gone.png", "image/png"]);
  const [gone] = item.assets ?? [];

  const { container } = render(Payload, {
    item: anItem("one", {
      ...item,
      assets: [{ ...gone!, dimensions: { width: 1600, height: 900 } }],
    }),
  });

  const picture = container.querySelector("img")!;
  await fireEvent.error(picture);
  expect(picture.hasAttribute("data-failed")).toBe(true);
  expect(picture.classList.contains("data-failed:hidden")).toBe(true);
});

test("totals the attachments where an item carries more than one, and not where it carries one", () => {
  pool(() => json(200, {}));

  const alone = render(Payload, {
    item: carrying(["paper.pdf", "application/pdf"]),
  });
  expect(alone.container.querySelector("[data-total]")).toBeNull();
  alone.unmount();

  render(Payload, {
    item: carrying(
      ["paper.pdf", "application/pdf"],
      ["recording.m4a", "audio/mp4"],
    ),
  });

  // 517 KB each, summed over everything the item carries.
  expect(screen.getByText(/2 attachments, 1\.0 MB/)).toBeDefined();
});

test("says no total where an attachment cannot say its size", () => {
  pool(() => json(200, {}));

  const item = carrying(
    ["paper.pdf", "application/pdf"],
    ["recording.m4a", "audio/mp4"],
  );

  const { container } = render(Payload, {
    item: {
      ...item,
      // The pool has not answered for the second yet, so a figure over the
      // rest would be a total of two attachments that counted one.
      assets: [item.assets![0]!],
    },
  });

  expect(container.querySelector("[data-total]")).toBeNull();
});

test("counts a picture nobody listed into the total", () => {
  pool(() => json(200, {}));

  render(Payload, {
    item: carrying(
      ["whiteboard.png", "image/png"],
      ["paper.pdf", "application/pdf"],
    ),
  });

  // The picture is drawn above as a picture and says no size of its own.
  expect(screen.getByText(/2 attachments, 1\.0 MB/)).toBeDefined();
});
