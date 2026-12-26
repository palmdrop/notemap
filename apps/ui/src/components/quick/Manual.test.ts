import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import type { RoutingRecord } from "@notemap/client";
import { anItem, json, routeOf } from "@notemap/client/testing";

import { viewport } from "$testing/dom";
import { client, pool } from "$testing/pool";
import { notices } from "$lib/status/notices.svelte";
import Quick from "./Quick.svelte";

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";

const RECORD = {
  id: "r1",
  item: "one",
  at: "2026-09-03T10:00:00.000Z",
  state: "delivered" as const,
};

function serving(words: Promise<void> = Promise.resolve()) {
  const sent: { route: string; body: unknown }[] = [];
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, anItem("one"));
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [
          { id: VAULT, name: "Vault", kind: "filesystem", settings: {} },
        ],
      });
    }
    if (route === "GET /v1/marks/words") {
      await words;
      return json(200, {
        truncated: false,
        places: [{ value: "obsidian", uses: 2, lastAt: RECORD.at }],
      });
    }
    if (
      route === "POST /v1/items/one/mark-processed" ||
      route === "POST /v1/routing/r1/amend"
    ) {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push({ route, body });
      return json(200, { ...RECORD, target: { kind: "user", ...body } });
    }
    return json(200, { values: [] });
  });
  return sent;
}

async function opened(record?: RoutingRecord, words?: Promise<void>) {
  const sent = serving(words);
  await client.destinations.load();
  const onclose = vi.fn();
  render(Quick, {
    item: "one",
    mode: { kind: "manual", ...(record === undefined ? {} : { record }) },
    onclose,
  });
  const line = await screen.findByLabelText("Where it went");
  return { sent, onclose, line };
}

const marked = async (sent: { body: unknown }[]) => {
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  return sent[0]?.body;
};

test("⏎ on an empty line is by hand, and ⏎ in the note marks it", async () => {
  const { sent, onclose, line } = await opened();

  await fireEvent.keyDown(line, { key: "Enter" });
  const note = screen.getByLabelText("Note");
  expect(document.activeElement).toBe(note);
  expect(screen.getByRole("button", { name: /by hand/ })).toBeDefined();
  await fireEvent.keyDown(note, { key: "Enter" });

  expect(await marked(sent)).toEqual({});
  await vi.waitFor(() => expect(onclose).toHaveBeenCalled());
  expect(notices.shown.at(-1)?.offer?.label).toBe("undo");
});

test("takes the destination typed, then the note", async () => {
  const { sent, line } = await opened();

  await fireEvent.input(line, { target: { value: "va" } });
  await fireEvent.keyDown(line, { key: "Tab" });
  const note = screen.getByLabelText("Note");
  await fireEvent.input(note, { target: { value: "margins of p.12" } });
  await fireEvent.keyDown(note, { key: "Enter" });

  expect(await marked(sent)).toEqual({
    place: { destination: VAULT },
    note: "margins of p.12",
  });
});

test("offers the words earlier marks used, and keeps words of the person's own", async () => {
  const { sent, line } = await opened();

  await fireEvent.input(line, { target: { value: "ob" } });
  expect(await screen.findByText("obsidian")).toBeDefined();
  await fireEvent.input(line, { target: { value: "Apple Notes" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await fireEvent.keyDown(screen.getByLabelText("Note"), { key: "Enter" });

  expect(await marked(sent)).toEqual({ place: { words: "Apple Notes" } });
});

test("Ctrl+⏎ marks from the line, taking what is marked there", async () => {
  const { sent, line } = await opened();

  await fireEvent.input(line, { target: { value: "obs" } });
  await screen.findByText("obsidian");
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(await marked(sent)).toEqual({ place: { words: "obsidian" } });
});

test("Ctrl+⏎ with nothing typed is today's mark, by hand", async () => {
  const { sent, line } = await opened();

  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(await marked(sent)).toEqual({});
});

test("given a record, says what it says now and saves it as an amend", async () => {
  const sent = serving();
  await client.destinations.load();
  render(Quick, {
    item: "one",
    mode: {
      kind: "manual",
      record: {
        ...RECORD,
        target: {
          kind: "user",
          place: { destination: VAULT },
          note: "margins",
        },
      },
    },
    onclose: vi.fn(),
  });

  const note = (await screen.findByLabelText("Note")) as HTMLInputElement;
  expect(note.value).toBe("margins");
  await fireEvent.click(
    await screen.findByRole("button", { name: /Change where it went: Vault/ }),
  );
  const line = screen.getByLabelText("Where it went");
  await fireEvent.input(line, { target: { value: "obsidian" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({
    route: "POST /v1/routing/r1/amend",
    body: { place: { words: "obsidian" }, note: "margins" },
  });
});

test("earlier words arriving late leave the walked mark where it was", async () => {
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  const { sent, line } = await opened(undefined, late);

  await fireEvent.input(line, { target: { value: "o" } });
  await fireEvent.keyDown(line, { key: "ArrowDown" });
  const walked = screen.getByRole("option", { selected: true }).textContent;
  answer();
  await screen.findByText("obsidian");
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    walked,
  );
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  expect(await marked(sent)).toEqual({ place: { words: "o" } });
});

test("opens with the caret on where it went", async () => {
  const { line } = await opened();

  await vi.waitFor(() => expect(document.activeElement).toBe(line));
});

test("on a phone, opens as tall as a sheet goes", async () => {
  viewport(390);
  try {
    await opened();

    const sheet = document.querySelector('[data-sheet="sheet"] section');
    expect(sheet?.classList.contains("h-[85%]")).toBe(true);
  } finally {
    viewport(1024);
  }
});
