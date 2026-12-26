import { fireEvent, render, screen } from "@testing-library/svelte";

import Framed from "$components/quick/Quick.fixture.svelte";

/**
 * Takes the Manual sheet as the frame draws it once Manual has opened it:
 * by hand, or to the words typed.
 */
export async function markInSheet(words?: string): Promise<void> {
  render(Framed);
  if (words !== undefined) {
    const line = await screen.findByLabelText("Where it went");
    await fireEvent.input(line, { target: { value: words } });
    await fireEvent.keyDown(line, { key: "Enter" });
  }
  await fireEvent.click(await screen.findByRole("button", { name: "Mark" }));
}

/**
 * Marks through Manual's fields where they are open in place: to the words
 * typed, or by hand, then with the note given.
 */
export async function markInPlace(
  words?: string,
  note?: string,
): Promise<void> {
  const line = await screen.findByLabelText("Where it went");
  if (words !== undefined) {
    await fireEvent.input(line, { target: { value: words } });
  }
  await fireEvent.keyDown(line, { key: "Enter" });
  const noting = screen.getByLabelText("Note");
  if (note !== undefined) {
    await fireEvent.input(noting, { target: { value: note } });
  }
  await fireEvent.keyDown(noting, { key: "Enter" });
}
