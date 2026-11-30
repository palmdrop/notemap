import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";

import LinkRow from "./LinkRow.svelte";

test("a place in the line is kept to one row, cut in its folders and never in its name", () => {
  const place = `${"very-long-folder/".repeat(8)}todo.md in Vault`;
  render(LinkRow, { title: "Todo", line: place, path: true, href: "/" });

  const line = screen.getByTitle(place);
  expect(line.className).toContain("whitespace-pre");
  const [head, end] = [...line.children];
  expect(head?.textContent).toBe("very-long-folder/".repeat(8));
  expect(head?.className).toContain("truncate");
  expect(end?.textContent).toBe("todo.md in Vault");
  expect(end?.className).toContain("flex-none");
});

test("a line that is not a place wraps as words do", () => {
  render(LinkRow, { title: "Todo", line: "not reachable", href: "/" });

  expect(screen.getByText("not reachable").className).toContain("block");
});
