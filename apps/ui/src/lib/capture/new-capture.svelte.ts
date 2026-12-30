import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { page } from "$app/state";

let wanted = $state(false);

/** The queue's capture box, asked for from any page of a wide window. The queue takes the ask once its box is drawn. */
export const newCapture = {
  get wanted(): boolean {
    return wanted;
  },
  async ask(): Promise<void> {
    const queue = resolve("/");
    if (page.url.pathname !== queue) await goto(queue);
    // What would have been lost by leaving can keep a person where they were.
    if (page.url.pathname === queue) wanted = true;
  },
  taken(): void {
    wanted = false;
  },
};
