import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";

import Pieces from "$components/primitives/blocks/Pieces.fixture.svelte";

test.each([
  ["a sheet", "Open the sheet", "Close"],
  ["a dialog", "Ask", "Keep editing"],
])(
  "%s its parent takes away gives the field its focus and its caret back",
  async (_, opens, closes) => {
    const field = document.body.appendChild(document.createElement("input"));
    render(Pieces);
    field.value = "half a thought";
    field.focus();
    field.setSelectionRange(5, 6);

    await fireEvent.click(screen.getByRole("button", { name: opens }));
    expect(document.activeElement).not.toBe(field);
    await fireEvent.click(screen.getByRole("button", { name: closes }));

    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([5, 6]);
    field.remove();
  },
);
