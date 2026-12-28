import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, onTestFinished, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { grow } from "$lib/motion/motion";
import ManualFields from "./ManualFields.svelte";

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";

async function fields(
  given: {
    inPlace?: boolean;
    direct?: boolean;
    answer?: string;
    unreachable?: boolean;
  } = {},
) {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [
          { id: VAULT, name: "Vault", kind: "filesystem", settings: {} },
        ],
      });
    }
    if (route === "GET /v1/marks/words") {
      return json(200, {
        truncated: false,
        places: [
          { value: "obsidian", uses: 2, lastAt: "2026-09-03T10:00:00.000Z" },
          { value: "paper", uses: 1, lastAt: "2026-09-03T10:00:00.000Z" },
        ],
      });
    }
    return json(200, { values: [] });
  });
  await client.destinations.load();
  if (given.unreachable === true) {
    transport.unreachable(true);
    await client.loadQueue().catch(() => undefined);
  }
  const onmark = vi.fn(() => Promise.resolve(given.answer));
  const onclose = vi.fn();
  const drawn = render(ManualFields, {
    id: "manual-one",
    inPlace: given.inPlace ?? true,
    ...(given.direct === undefined ? {} : { direct: given.direct }),
    onmark,
    onclose,
  });
  const line = await screen.findByLabelText("Where it went");
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(line);
  });
  return { ...drawn, onmark, onclose, line };
}

const typed = (line: HTMLElement, value: string) =>
  fireEvent.input(line, { target: { value } });

test("in place, ⇥ takes the destination typed and moves to the note, and ⏎ there marks it", async () => {
  const { onmark, line } = await fields();

  await typed(line, "vau");
  await fireEvent.keyDown(line, { key: "Tab" });
  const note = screen.getByLabelText("Note");
  expect(document.activeElement).toBe(note);
  await typed(note, "margins of p.12");
  await fireEvent.keyDown(note, { key: "Enter" });

  expect(onmark).toHaveBeenCalledWith({
    place: { destination: VAULT },
    note: "margins of p.12",
  });
});

test("in place, ⏎ on an empty line is by hand, folded to what its record line will say", async () => {
  const { onmark, line } = await fields();

  await fireEvent.keyDown(line, { key: "Enter" });
  expect(screen.getByRole("button", { name: /Manual$/ })).toBeDefined();
  await fireEvent.keyDown(screen.getByLabelText("Note"), { key: "Enter" });

  expect(onmark).toHaveBeenCalledWith({});
});

test("in place, Ctrl+⏎ marks from the line, taking what is marked there", async () => {
  const { onmark, line } = await fields();

  await typed(line, "obs");
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(onmark).toHaveBeenCalledWith({ place: { words: "obsidian" } });
});

test("in place, a taken place reads as its record line, and pressing it gives the line back", async () => {
  await fields().then(async ({ line }) => {
    await typed(line, "Vault");
    await fireEvent.keyDown(line, { key: "Enter" });
  });

  const folded = screen.getByRole("button", {
    name: "Change where it went: Vault",
  });
  expect(folded.textContent?.trim()).toBe("Vault");
  await fireEvent.click(folded);
  await tick();

  expect(document.activeElement).toBe(screen.getByLabelText("Where it went"));
});

test.each(["Where it went", "Note"])(
  "in place, esc in %s closes the fields, marks nothing, and goes no further",
  async (field) => {
    const { onmark, onclose } = await fields();
    const beyond = vi.fn();
    window.addEventListener("keydown", beyond);
    onTestFinished(() => window.removeEventListener("keydown", beyond));

    await fireEvent.keyDown(screen.getByLabelText(field), { key: "Escape" });

    expect(onclose).toHaveBeenCalledOnce();
    expect(onmark).not.toHaveBeenCalled();
    expect(beyond).not.toHaveBeenCalled();
  },
);

test("in the sheet, esc is left to the sheet", async () => {
  const { onclose, line } = await fields({ inPlace: false });
  const beyond = vi.fn();
  window.addEventListener("keydown", beyond);
  onTestFinished(() => window.removeEventListener("keydown", beyond));

  await fireEvent.keyDown(line, { key: "Escape" });

  expect(beyond).toHaveBeenCalledOnce();
  expect(onclose).not.toHaveBeenCalled();
});

test("in place, the caret leaving both fields closes them, and moving between them does not", async () => {
  const { onclose, onmark, line } = await fields();
  const outside = document.createElement("button");
  document.body.append(outside);
  onTestFinished(() => outside.remove());

  const note = screen.getByLabelText("Note");
  await fireEvent.keyDown(line, { key: "Tab" });
  await new Promise((done) => setTimeout(done));
  expect(document.activeElement).toBe(note);
  expect(onclose).not.toHaveBeenCalled();

  outside.focus();
  await vi.waitFor(() => {
    expect(onclose).toHaveBeenCalledOnce();
  });
  expect(onmark).not.toHaveBeenCalled();
});

test("in place, the offer hangs out of the row it is in, and hangs from the place line", async () => {
  await fields();

  const offer = (await screen.findByRole("listbox", { name: "Places to say" }))
    .parentElement?.parentElement as HTMLElement;
  expect(offer.hasAttribute("data-hangs")).toBe(true);
  expect(offer.style.getPropertyValue("position-anchor")).toBe(
    "--place-manual-one",
  );
  const place = screen.getByLabelText("Where it went").parentElement!;
  expect(place.style.getPropertyValue("anchor-name")).toBe(
    "--place-manual-one",
  );
});

test("in the sheet, the offer stands in the flow", async () => {
  await fields({ inPlace: false });

  const offer = await screen.findByRole("listbox", { name: "Places to say" });
  expect(offer.closest("[data-hangs]")).toBeNull();
});

test.each([true, false])(
  "each walk brings the walked row into view, past the end and back round, in place: %s",
  async (inPlace) => {
    const { line } = await fields({ inPlace });
    await screen.findByText("paper");
    const scrolled = vi.mocked(Element.prototype.scrollIntoView);

    for (const [key, landed] of [
      ["ArrowDown", "Vault"],
      ["ArrowDown", "obsidian"],
      ["ArrowDown", "paper"],
      ["ArrowDown", "Vault"],
      ["ArrowUp", "paper"],
    ] as const) {
      scrolled.mockClear();
      await fireEvent.keyDown(line, { key });
      await vi.waitFor(() => {
        const walked = screen.getByRole("option", { selected: true });
        expect(walked.textContent).toContain(landed);
        expect(scrolled.mock.contexts.at(-1)).toBe(walked);
      });
    }
  },
);

test("in place, what could not be marked is said under the fields, which keep what was typed", async () => {
  const { onclose, line } = await fields({ answer: "Vault was retired" });

  await typed(line, "paper");
  await fireEvent.keyDown(line, { key: "Enter" });
  const note = screen.getByLabelText("Note");
  await typed(note, "the long one");
  await fireEvent.keyDown(note, { key: "Enter" });

  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "Vault was retired",
  );
  expect(
    screen.getByRole("button", { name: "Change where it went: paper" }),
  ).toBeDefined();
  expect((note as HTMLInputElement).value).toBe("the long one");
  expect(onclose).not.toHaveBeenCalled();
});

test("in place, with the pool out of reach the fields say so under them and mark nothing", async () => {
  const { onmark, line } = await fields({ unreachable: true });

  expect(
    (await screen.findByRole("status")).textContent?.includes(
      "The pool is out of reach",
    ),
  ).toBe(true);
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(onmark).not.toHaveBeenCalled();
});

test("fields that send through the outbox mark with the pool out of reach, and say nothing of it", async () => {
  const { onmark, line } = await fields({
    inPlace: false,
    direct: false,
    unreachable: true,
  });
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/marks/words");
  });

  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(onmark).toHaveBeenCalledWith({});
  expect(screen.queryByRole("status")).toBeNull();
});

test("in place, pressing the folded place keeps the caret where it was until the line is given back", async () => {
  const { line } = await fields();
  await fireEvent.keyDown(line, { key: "Enter" });
  const folded = screen.getByRole("button", { name: /^Change where it went/ });

  expect(await fireEvent.mouseDown(folded)).toBe(false);
});

test("in place, the fields are brought into view as they open", async () => {
  const scrolled = vi.mocked(Element.prototype.scrollIntoView);
  scrolled.mockClear();
  const { line } = await fields();

  await vi.waitFor(() => {
    expect(scrolled.mock.contexts).toContain(
      line.closest("[data-fields]") as HTMLElement,
    );
  });
});

test("in place, the offer hangs only once what holds the fields has grown to hold them", async () => {
  let done!: () => void;
  const growing = {
    cancel: () => undefined,
    finished: new Promise<void>((resolve) => (done = resolve)),
  };
  Object.defineProperty(document.body, "animate", {
    configurable: true,
    value: () => growing,
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document.body, "animate");
  });
  const root = document.documentElement;
  root.style.setProperty("--duration-short", "150ms");
  grow(document.body, 0, 100);
  root.style.removeProperty("--duration-short");

  await fields();
  await new Promise((frame) => setTimeout(frame, 50));
  expect(screen.queryByRole("listbox", { name: "Places to say" })).toBeNull();

  done();
  expect(
    await screen.findByRole("listbox", { name: "Places to say" }),
  ).toBeDefined();
});

test("in place, the place's room narrows to what was taken and back, the note sliding along", async () => {
  const root = document.documentElement;
  root.style.setProperty("--duration-short", "150ms");
  // Whatever else moves under the token: the offer hanging and going.
  const animate = vi.fn(() => ({
    cancel: () => undefined,
    finished: Promise.resolve(),
  }));
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
    root.style.removeProperty("--duration-short");
  });
  const { line } = await fields();
  const room = line.parentElement as HTMLElement;
  Object.defineProperty(room, "offsetWidth", {
    get: () => (room.querySelector("input") === null ? 40 : 96),
  });
  const widths = () =>
    animate.mock.calls
      .filter((_, at) => animate.mock.contexts[at] === room)
      .map((call) =>
        (call as unknown as [{ width: string }[]])[0].map(
          (frame) => frame.width,
        ),
      );

  await fireEvent.input(line, { target: { value: "paper" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await vi.waitFor(() => {
    expect(widths()).toEqual([["96px", "40px"]]);
  });

  await fireEvent.click(
    screen.getByRole("button", { name: /^Change where it went/ }),
  );
  await vi.waitFor(() => {
    expect(widths()).toEqual([
      ["96px", "40px"],
      ["40px", "96px"],
    ]);
  });
});
