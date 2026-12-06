/**
 * Whether the page on screen holds its head and foot still and fills what is
 * between, where its route alone does not say: an item being edited on a
 * phone, whose field takes the room the words would scroll through.
 */
let framing = $state(false);

export const framed = {
  get current(): boolean {
    return framing;
  },
  set(on: boolean): void {
    framing = on;
  },
};
