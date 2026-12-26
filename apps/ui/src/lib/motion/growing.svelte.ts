import { grow } from "./motion";

/**
 * A panel whose rows change at typing speed: each change turns it toward its
 * new height from wherever it stands, and never holds a key back. Called while
 * a component is being set up, whose lifetime its effects share.
 */
export function growsWith(
  panel: () => HTMLElement | null | undefined,
  rows: () => unknown,
): void {
  let tall: number | undefined;

  $effect.pre(() => {
    rows();
    tall = panel()?.getBoundingClientRect().height;
  });

  $effect(() => {
    rows();
    const node = panel();
    if (node != null && tall !== undefined) grow(node, tall);
  });
}
