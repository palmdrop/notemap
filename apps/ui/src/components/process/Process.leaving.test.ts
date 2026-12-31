import { viewport } from "$testing/dom";
import { fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { anItem } from "@notemap/client/testing";
import { asked, client } from "$testing/pool";
import { markInSheet } from "$testing/manual";
import { heading } from "$lib/frame/heading.svelte";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { went, goneBack } from "./app.fixture";
import {
  left,
  addingTag,
  describes,
  APPEND,
  settled,
  serving,
  servingVault,
  aCapture,
  draw,
  choose,
  described,
  stayed,
  commit,
  routing,
  drawAbout,
  aTarget,
  onPhone,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

onPhone();

/**
 * `esc` leaves the surface with the row still selected, and the decision is
 * stepped back by `change` rather than by it. From a field, the first press
 * leaves the field.
 */
test("esc returns to the queue with the item selected, once the caret is out of a field", async () => {
  serving();
  draw();

  await choose(/Vault/);
  await described();

  const directory = screen.getByLabelText("directory");
  directory.focus();
  await fireEvent.keyDown(directory, { key: "Escape" });
  expect(left()).toBeUndefined();
  expect(document.activeElement).not.toBe(directory);

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
  expect(left()).toBe("/");
});

const RECORDED = {
  id: "r",
  item: "one",
  at: "2026-09-03T10:00:00.000Z",
  state: "delivered",
  target: aTarget,
};

/** Every way off the page, which the one guard asks about while a route is begun. */
const STEPPED = { state: { trail: { within: false, steps: 1 } } };
const REPLACED = { replaceState: true };

/**
 * Every way off the page, which asks while a route is begun, and where Leave
 * then goes: the same place, carrying what the way itself carried.
 */
const WAYS_OUT: readonly (readonly [
  string,
  () => Promise<unknown>,
  { to: string; with: unknown } | "back",
])[] = [
  [
    "esc",
    () => fireEvent.keyDown(window, { key: "Escape" }),
    { to: "/", with: REPLACED },
  ],
  ["×", async () => heading.current?.out?.run(), { to: "/", with: REPLACED }],
  [
    "[",
    () => fireEvent.keyDown(window, { key: "[" }),
    { to: "/items/zero/process", with: STEPPED },
  ],
  [
    "]",
    () => fireEvent.keyDown(window, { key: "]" }),
    { to: "/items/two/process", with: STEPPED },
  ],
  ["the menu", () => goto(resolve("/feed")), { to: "/feed", with: undefined }],
  ["the system's back", () => Promise.resolve(goneBack()), "back"],
];

async function begun() {
  routing(RECORDED, [anItem("zero"), aCapture(), anItem("two")]);
  await client.enter("queue");
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);
  went.to = [];
  went.with = [];
}

for (const [way, take, then] of WAYS_OUT) {
  test(`${way} asks before leaving a route begun and not sent`, async () => {
    await begun();

    await take();

    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(left()).toBeUndefined();
    await fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(left()).toBeUndefined();
  });

  test(`${way}, answered Leave, goes where it would have`, async () => {
    const back = vi.spyOn(history, "go").mockImplementation(() => {});
    try {
      await begun();
      await take();
      await fireEvent.click(
        await screen.findByRole("button", { name: "Leave" }),
      );

      await vi.waitFor(() => {
        if (then === "back") expect(back).toHaveBeenCalledWith(-1);
        else {
          expect(left()).toBe(then.to);
          expect(went.with.at(-1)).toEqual(then.with);
        }
      });
    } finally {
      back.mockRestore();
    }
  });
}

test("Next item after a route moves on without asking", async () => {
  routing(RECORDED, [aCapture(), anItem("two")]);
  await client.enter("queue");
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);
  await commit();
  await fireEvent.click(
    await screen.findByRole("button", { name: "Next item" }),
  );

  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a decision made on the page moves on without asking", async () => {
  routing(RECORDED, [aCapture(), anItem("two")]);
  await client.enter("queue");
  viewport(1024);
  draw();
  await fireEvent.click(await screen.findByRole("option", { name: /Vault/ }));

  await choose("Manual");
  await markInSheet();

  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

const esc = (target: Window | HTMLElement = window) =>
  fireEvent.keyDown(target, { key: "Escape" });

/** The words opened, by `e` or by the button, and the field they are in. */
async function wordsOpened(by: "e" | "Edit"): Promise<HTMLElement> {
  serving({ description: describes(APPEND) });
  draw();
  await screen.findByRole("button", { name: /Vault/ });
  if (by === "e") await fireEvent.keyDown(window, { key: "e" });
  else await choose("Edit");
  return screen.findByLabelText("words");
}

/**
 * Whether there is anything to lose by leaving, which is whether esc asks:
 * each way of getting there, ending on the press that leaves or asks.
 */
const ON_ESC: readonly (readonly [
  string,
  () => Promise<unknown>,
  "leaves" | "asks",
])[] = [
  [
    "esc leaves at once, asking nothing, where nothing was entered",
    async () => {
      serving();
      draw();
      await screen.findByRole("button", { name: /Vault/ });
      await esc();
    },
    "leaves",
  ],
  [
    "esc leaves at once where the words were opened and left as they were",
    async () => {
      await esc(await wordsOpened("e"));
      await esc();
      await esc();
    },
    "leaves",
  ],
  [
    "a rewrite of the words is a change",
    async () => {
      const words = await wordsOpened("e");
      await fireEvent.input(words, { target: { value: "something else" } });
      await esc(words);
      await esc();
      await esc();
    },
    "asks",
  ],
  [
    "words put back, by restore or by typing them again, are nothing to lose",
    async () => {
      await fireEvent.input(await wordsOpened("Edit"), {
        target: { value: "something else" },
      });
      await choose("Restore");
      await esc();
    },
    "leaves",
  ],
  [
    "words typed back to what the capture says are nothing to lose",
    async () => {
      const words = await wordsOpened("Edit");
      await fireEvent.input(words, { target: { value: "something else" } });
      await fireEvent.input(words, { target: { value: "a note" } });
      await esc(words);
      await esc();
      await esc();
    },
    "leaves",
  ],
  [
    "a destination given back is nothing to lose",
    async () => {
      servingVault([]);
      drawAbout({ text: "a thought" });
      await choose(/Vault/);
      await fireEvent.keyDown(
        await screen.findByRole("combobox", { name: "place" }),
        { key: "Backspace" },
      );
      await screen.findByRole("combobox", { name: "what became of it" });
      await esc();
      await esc();
    },
    "leaves",
  ],
  [
    "words a route carried are nothing to lose after it",
    async () => {
      serving();
      draw();
      await choose("Edit");
      await fireEvent.input(await screen.findByLabelText("words"), {
        target: { value: "a note, tidied" },
      });
      await choose("Use these words");
      await choose("Vault");
      await fireEvent.input(await described(), { target: { value: "inbox" } });
      await commit();
      await stayed();
      await esc();
      await esc();
    },
    "leaves",
  ],
  [
    "a tag added in the composer is not a draft",
    async () => {
      serving();
      viewport(1024);
      draw();
      await screen.findByRole("option", { name: /Vault/ });
      const line = await addingTag();
      await fireEvent.input(line, { target: { value: "research" } });
      await fireEvent.keyDown(line, { key: "Enter" });
      await vi.waitFor(() => {
        expect(asked()).toContain("POST /v1/items/one/tag");
      });
      await esc();
    },
    "leaves",
  ],
];

for (const [name, reached, then] of ON_ESC) {
  test(name, async () => {
    await reached();

    if (then === "leaves") {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(left()).toBe("/");
    } else {
      expect(screen.getByRole("dialog")).toBeDefined();
      expect(left()).toBeUndefined();
    }
  });
}

test("esc asks before leaving once a destination was chosen, and leave leaves", async () => {
  serving();
  draw();
  await choose(/Vault/);
  await described();

  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.getByRole("dialog")).toBeDefined();
  expect(left()).toBeUndefined();

  await fireEvent.click(screen.getByRole("button", { name: "Leave" }));
  expect(left()).toBe("/");
});

test("cancelling the question, with a second esc, returns to the composer intact", async () => {
  serving();
  draw();
  await choose(/Vault/);
  const directory = await described();
  await fireEvent.input(directory, { target: { value: "notes" } });

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  // The press is the dialog's: nothing behind it leaves, and the browser
  // answers it with `cancel`, which jsdom does not send.
  expect(screen.getByRole("dialog")).toBeDefined();
  expect(left()).toBeUndefined();
  await fireEvent(screen.getByRole("dialog"), new Event("cancel"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "notes",
  );

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
});

test("a press outside the question returns to the composer", async () => {
  serving();
  draw();
  await choose(/Vault/);
  await described();

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(
    screen.getByRole("dialog").querySelector<HTMLElement>(".bg-veil")!,
  );

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
});

/** What esc does to a half-typed place, which is never to leave the page. */
const ESC_IN_THE_PLACE: readonly (readonly [
  string,
  readonly KeyboardEventInit[],
  string,
])[] = [
  [
    "esc in the place line steps back a segment and does not leave",
    [{ key: "Escape" }],
    "research/",
  ],
  [
    "esc in the place line steps back where a row was walked to as well",
    [{ key: "ArrowDown" }, { key: "Escape" }],
    "research/",
  ],
  [
    "esc that ends a composition in the place line leaves the path alone",
    [{ key: "Escape", isComposing: true }],
    "research/new",
  ],
];

for (const [name, keys, then] of ESC_IN_THE_PLACE) {
  test(name, async () => {
    servingVault([]);
    drawAbout({ text: "a thought" });
    await choose(/Vault/);

    const line = (await screen.findByRole("combobox", {
      name: "place",
    })) as HTMLInputElement;
    await fireEvent.input(line, { target: { value: "research/new" } });
    for (const key of keys) await fireEvent.keyDown(line, key);

    expect(line.value).toBe(then);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(left()).toBeUndefined();
  });
}

/** One press does one thing: putting a field away is not leaving the surface. */
test("esc leaving the tag field leaves the surface where it was", async () => {
  serving();
  draw();

  await choose(/Vault/);
  await described();
  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "resea" } });

  await fireEvent.keyDown(line, { key: "Escape" });

  expect(left()).toBeUndefined();
  expect(within(settled()).getByText("Vault")).toBeDefined();
  // And what was half-typed is dropped rather than applied by the blur.
  expect(asked()).not.toContain("POST /v1/items/one/tag");
});

test("esc out of the words' field closes their box before it leaves the page", async () => {
  await esc(await wordsOpened("e"));
  await esc();
  expect(screen.queryByLabelText("words")).toBeNull();
  expect(left()).toBeUndefined();

  await esc();
  await vi.waitFor(() => expect(left()).toBe("/"));
});
