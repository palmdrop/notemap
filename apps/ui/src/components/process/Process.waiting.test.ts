/** Route taken before anybody knows whether the folder it goes into is there. */
import { fireEvent, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import {
  asks,
  locked,
  marks,
  opened,
  press,
  stands,
  type,
} from "./form/form.fixture";
import { sent, toThe, TREE, vault } from "./form/vault.fixture";
import {
  answered,
  aPaper,
  describes,
  draw,
  PLACE_ASSETS,
  RESEARCH,
  routed,
  serving,
  VAULT,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

const TODO = {
  ...RESEARCH,
  name: "todo",
  capability: "create-or-append",
  asked: { path: { label: "note" } },
};

/** What a destination lists, held until the test lets it go. */
function listing() {
  let go = (): void => undefined;
  const gone = new Promise<void>((done) => (go = done));
  return {
    go: () => go(),
    candidates:
      (answer = (scope: string) => answered(TREE[scope] ?? [])) =>
      async (wanted: URLSearchParams) => {
        await gone;
        return answer(wanted.get("scope") ?? "");
      },
  };
}

/** A template that asks for the place, open on the one it filled in, nothing listed yet. */
async function onPlace(path: string, candidates: () => unknown) {
  const transport = vault({
    templates: [{ ...TODO, arguments: { path } }],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path },
    },
    candidates: candidates() as never,
  });
  draw();
  await toThe("todo");
  await asks("note");
  return transport;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const waits = () =>
  document.querySelector('[data-form] [data-asking="shown"]') !== null;

const ROUTES: readonly [string, () => Promise<unknown>][] = [
  ["⌘/ctrl+⏎", () => press("Enter", { mod: true })],
  [
    "Route",
    () => fireEvent.click(screen.getByRole("button", { name: "Route" })),
  ],
];

test.each(ROUTES)(
  "%s waits for the folders, and asks about one that is not there",
  async (_, route) => {
    const list = listing();
    await onPlace("inbox/", list.candidates);
    await route();
    await stands("send");
    await vi.waitFor(() => expect(waits()).toBe(true));
    expect(sent()).toHaveLength(0);

    list.go();
    await asks("new folder");
    expect(waits()).toBe(false);
    expect(sent()).toHaveLength(0);
  },
);

test("with the folder there it goes on and routes, once, as the template", async () => {
  const list = listing();
  const transport = await onPlace("projects/", list.candidates);
  await press("Enter", { mod: true });
  await press("Enter", { mod: true });
  await settle();
  expect(sent()).toHaveLength(0);

  list.go();
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({ template: TODO.id });
  await settle();
  expect(sent()).toHaveLength(1);
});

test("with no list to be had it routes, asking nothing", async () => {
  const list = listing();
  await onPlace("inbox/", () =>
    list.candidates(() => ({ kind: "unavailable", detail: "asleep" }) as never),
  );
  await press("Enter", { mod: true });
  await settle();
  expect(sent()).toHaveLength(0);

  list.go();
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(locked().join()).not.toContain("new folder");
});

test.each([
  ["gone elsewhere by key", () => press("k")],
  [
    "gone elsewhere by pointer",
    async () =>
      document.querySelector<HTMLElement>('[data-stop="tags"]')?.focus(),
  ],
  ["with a question over the form", () => press("Escape")],
])("%s meanwhile, it does not route after all", async (_, leave) => {
  const list = listing();
  await onPlace("projects/", list.candidates);
  await press("Enter", { mod: true });
  await stands("send");
  await leave();
  list.go();
  await settle();
  await settle();
  expect(sent()).toHaveLength(0);
});

test.each([
  ["there", "projects", false],
  ["not there", "porjects", true],
])(
  "a folder typed by hand that is %s is looked for before it routes",
  async (_, folder, asksOf) => {
    const list = listing();
    serving({
      description: describes(PLACE_ASSETS),
      candidates: list.candidates(),
    });
    draw(aPaper());
    await toThe();
    await asks("folder");
    await type(folder);
    await marks(`${folder}/`);
    await press("Enter", { mod: true });
    await stands("send");
    expect(sent()).toHaveLength(0);

    list.go();
    if (asksOf) await asks("new folder");
    else await vi.waitFor(() => expect(sent()).toHaveLength(1));
  },
);

test("a note typed by hand is no answer until its folder is listed", async () => {
  const list = listing();
  vault({ candidates: list.candidates() });
  draw();
  await toThe();
  await asks("place");
  await type("porjects/list");
  await press("Enter", { mod: true });
  expect(opened()).toBe("place");
  list.go();
  await marks("porjects/list.md");
  await settle();
  expect(sent()).toHaveLength(0);
  await press("Enter", { mod: true });
  await asks("new folder");
});
