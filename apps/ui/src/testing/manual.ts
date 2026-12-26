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
