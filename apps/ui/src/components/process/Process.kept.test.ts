/** What stands of a decision in the form while something else in it is changed. */
import { fireEvent, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test, vi } from "vitest";

import {
  asks,
  locked,
  marked,
  marks,
  offers,
  opened,
  press,
  stands,
  type,
} from "./form/form.fixture";
import { sent, toThe, TREE, vault } from "./form/vault.fixture";
import {
  answered,
  aPaper,
  CARRIER,
  draw,
  RESEARCH,
  routed,
  serving,
  VAULT,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** A template that asks for the note and fixes the heading in it. */
async function underLog(args: Record<string, string> = {}) {
  const TODO = {
    ...RESEARCH,
    name: "todo",
    capability: "create-or-append",
    arguments: { ...args, heading: "Log" },
    asked: { path: { label: "note" } },
  };
  const transport = vault({
    templates: [TODO],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: TODO.arguments,
    },
  });
  draw();
  await toThe("todo");
  await asks("note");
  return { transport, TODO };
}

test.each([
  ["with one filled in", { path: "todo.md" }],
  ["with none", {}],
])(
  "answering the note a template asks for, %s, keeps the heading it fixed",
  async (_, args) => {
    const { transport, TODO } = await underLog(args);
    await type("projects/shell");
    await marks("projects/shell.md");
    await press("Enter");
    await stands("send");
    expect(locked()).toContain("under: Log");
    await press("Enter");
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    expect(await routed(transport)).toEqual({
      template: TODO.id,
      arguments: { path: "projects/shell.md" },
    });
  },
);

test("the heading a template fixed, opened before its note is answered, asks for the note", async () => {
  await underLog();
  await fireEvent.click(screen.getByRole("button", { name: /^under/ }));
  await asks("note");
  await offers("todo.md");
  await press("Escape");
  await press("j");
  expect(marked()).toBe("todo.md");
});

test("attachments only and back keeps a note at the top named from its words", async () => {
  serving({
    ...CARRIER,
    candidates: (wanted) => answered(TREE[wanted.get("scope") ?? ""] ?? []),
  });
  draw(aPaper());
  await toThe();
  await asks("place");
  await offers("projects/");
  await press("ArrowUp");
  await marks("a-note.md");
  await press("Enter");
  await stands("send");
  const place = locked().find((one) => one.startsWith("place"));

  for (const key of ["j", "k"]) {
    await fireEvent.click(screen.getByRole("button", { name: /^output/ }));
    await asks("output");
    await press(key);
    await press("Enter");
    await stands("send");
  }
  expect(opened()).toBeUndefined();
  expect(locked()).toContain(place);
});

test("the focus on the blank of an open line is the keys, and not half the line", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  document.querySelector<HTMLElement>("[data-open]")?.focus();
  await tick();
  await press("j");
  await marks("todo.md");
  expect(document.activeElement).not.toBeInstanceOf(HTMLInputElement);
  await press("l");
  await press("k");
  await marks("projects/");
});
