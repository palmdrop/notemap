import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { pool } from "$testing/pool";
import { keyboard } from "$testing/dom";
import Queue from "./Queue.svelte";

keyboard();

/** A queue of one row, holding every control a row draws. */
function holdingOne() {
  pool((request) =>
    json(200, {
      values:
        routeOf(request) === "GET /v1/queue"
          ? [
              anItem("one", {
                payload: {
                  type: "text",
                  content: { text: "read https://example.com/a" },
                  metadata: {},
                  assets: [],
                },
                tags: [
                  {
                    name: "garden",
                    addedAt: "2026-09-04T10:00:00.000Z",
                    by: { kind: "person" },
                  },
                ],
              }),
            ]
          : [],
    }),
  );
}

const time = () => document.querySelector<HTMLElement>("[data-stamp]")!;

test.each([
  ["its time", time],
  [
    "a tag's ×",
    () => screen.getByRole("button", { name: /(remove|take off).*garden/i }),
  ],
  ["the +", () => screen.getByRole("button", { name: "Add a tag" })],
  ["a link in it", () => screen.getAllByRole("link")[0]!],
])(
  "e opens the row's edit with the caret in it while the focus is on %s",
  async (_, control) => {
    holdingOne();
    render(Queue);
    await screen.findByText(/^read/);
    await fireEvent.pointerDown(time());
    time().focus();
    await fireEvent.click(time());

    const focused = control();
    focused.focus();
    expect(document.activeElement).toBe(focused);
    await fireEvent.keyDown(focused, { key: "e" });

    const field = screen.getByLabelText("What it says");
    expect(document.activeElement).toBe(field);

    // A letter that is also a command's key is the field's, and unprevented.
    expect(await fireEvent.keyDown(field, { key: "t" })).toBe(true);
    expect(screen.queryByRole("combobox", { name: "Add a tag" })).toBeNull();
  },
);
