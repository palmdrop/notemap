import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";

import LinkRow from "./LinkRow.svelte";

test("a place in the line is kept to one row, cut in its folders and never in its name", () => {
  const path = `${"very-long-folder/".repeat(8)}todo.md`;
  const line = `${path} in Notes/Work`;
  render(LinkRow, { title: "Todo", line, path, href: "/" });

  const drawn = screen.getByTitle(line);
  expect(drawn.className).toContain("whitespace-pre");
  const [head, end] = [...drawn.children];
  expect(head?.textContent).toBe("very-long-folder/".repeat(8));
  expect(head?.className).toContain("truncate");
  // A destination's name holding a slash is not taken for a folder.
  expect(end?.textContent).toBe("todo.md in Notes/Work");
  expect(end?.className).toContain("flex-none");
});

test("a line that is not a place wraps as words do", () => {
  render(LinkRow, { title: "Todo", line: "not reachable", href: "/" });

  expect(screen.getByText("not reachable").className).toContain("block");
});
